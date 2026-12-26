from datetime import date as date_type, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..deps import get_current_user, require_role
from ..models import Fee, Match, MatchStatus, Rating, Role, User
from ..schemas import AttendanceIn, MatchOut, RatingIn, RatingOut
from ..services import to_shift_out

router = APIRouter(prefix="/matches", tags=["matches"])
settings = get_settings()

ACTIVE = [MatchStatus.matched, MatchStatus.confirmed]


def _get_match(db: Session, match_id: str) -> Match:
    match = db.get(Match, match_id)
    if match is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Match not found")
    return match


def _to_out(db: Session, match: Match) -> MatchOut:
    return MatchOut(
        id=match.id, shift_id=match.shift_id, worker_id=match.worker_id,
        employer_id=match.employer_id, status=match.status, score=match.score,
        super_like=match.super_like, standby_position=match.standby_position,
        shift=to_shift_out(db, match.shift), created_at=match.created_at,
    )


def _promote_standby(db: Session, shift_id: str) -> None:
    """Ek slot khaali hua to standby list ke pehle worker ko matched karo."""
    nxt = db.scalar(
        select(Match).where(Match.shift_id == shift_id, Match.status == MatchStatus.standby)
        .order_by(Match.standby_position.asc())
    )
    if nxt is not None:
        nxt.status = MatchStatus.matched
        nxt.standby_position = None
        db.flush()
        for other in db.scalars(select(Match).where(
            Match.shift_id == shift_id, Match.status == MatchStatus.standby
        ).order_by(Match.standby_position.asc())):
            other.standby_position = (other.standby_position or 1) - 1


@router.get("/mine", response_model=list[MatchOut])
def my_matches(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    column = Match.worker_id if user.role == Role.worker else Match.employer_id
    matches = db.scalars(select(Match).where(column == user.id).order_by(Match.created_at.desc())).all()
    return [_to_out(db, m) for m in matches]


@router.post("/{match_id}/accept", response_model=MatchOut)
def accept(match_id: str, employer: User = Depends(require_role(Role.employer)),
           db: Session = Depends(get_db)):
    match = _get_match(db, match_id)
    if match.employer_id != employer.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
    if match.status != MatchStatus.pending_employer:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Cannot accept a match in state {match.status.value}")
    filled = db.scalar(select(func.count(Match.id)).where(
        Match.shift_id == match.shift_id, Match.status.in_(ACTIVE))) or 0
    if filled < match.shift.slots:
        match.status = MatchStatus.matched
    else:
        waiting = db.scalar(select(func.count(Match.id)).where(
            Match.shift_id == match.shift_id, Match.status == MatchStatus.standby)) or 0
        match.status = MatchStatus.standby
        match.standby_position = waiting + 1
    db.commit()
    db.refresh(match)
    return _to_out(db, match)


@router.post("/{match_id}/reject", response_model=MatchOut)
def reject(match_id: str, employer: User = Depends(require_role(Role.employer)),
           db: Session = Depends(get_db)):
    match = _get_match(db, match_id)
    if match.employer_id != employer.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
    if match.status not in (MatchStatus.pending_employer, MatchStatus.standby):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Cannot reject a match in state {match.status.value}")
    match.status = MatchStatus.rejected
    match.standby_position = None
    db.commit()
    db.refresh(match)
    return _to_out(db, match)


@router.post("/{match_id}/reconfirm", response_model=MatchOut)
def reconfirm(match_id: str, worker: User = Depends(require_role(Role.worker)),
              db: Session = Depends(get_db)):
    """Worker shift se pehle 'main aa raha hoon' confirm karta hai. Window: shift se 3 din pehle se shift wale din tak."""
    match = _get_match(db, match_id)
    if match.worker_id != worker.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
    if match.status != MatchStatus.matched:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Cannot reconfirm a match in state {match.status.value}")
    days_left = (match.shift.date - date_type.today()).days
    if days_left > 3:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Reconfirmation opens 3 days before the shift")
    if days_left < 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Shift date has passed")
    match.status = MatchStatus.confirmed
    match.reconfirmed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(match)
    return _to_out(db, match)


@router.post("/{match_id}/cancel", response_model=MatchOut)
def cancel(match_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    match = _get_match(db, match_id)
    if user.id not in (match.worker_id, match.employer_id):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
    if match.status not in (MatchStatus.pending_employer, MatchStatus.matched,
                             MatchStatus.confirmed, MatchStatus.standby):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Cannot cancel a match in state {match.status.value}")
    was_active = match.status in ACTIVE
    match.status = MatchStatus.cancelled
    match.standby_position = None
    db.flush()
    if was_active:
        _promote_standby(db, match.shift_id)
    db.commit()
    db.refresh(match)
    return _to_out(db, match)


@router.post("/{match_id}/attendance", response_model=MatchOut)
def attendance(match_id: str, body: AttendanceIn,
               employer: User = Depends(require_role(Role.employer)), db: Session = Depends(get_db)):
    """Employer shift wale din ya uske baad batata hai worker aaya ya nahi.
    Aaya to employer ki fee ledger me jud jaati hai (default Rs 199)."""
    match = _get_match(db, match_id)
    if match.employer_id != employer.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
    if match.status not in ACTIVE:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Cannot mark attendance in state {match.status.value}")
    if match.shift.date > date_type.today():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Attendance can be marked on or after the shift date")
    match.attendance_at = datetime.now(timezone.utc)
    if body.attended:
        match.status = MatchStatus.attended
        if db.scalar(select(Fee).where(Fee.match_id == match.id)) is None:
            db.add(Fee(
                match_id=match.id, shift_id=match.shift_id, employer_id=match.employer_id,
                worker_id=match.worker_id, amount_inr=settings.fee_per_filled_shift_inr,
            ))
    else:
        match.status = MatchStatus.no_show
    db.commit()
    db.refresh(match)
    return _to_out(db, match)


@router.post("/{match_id}/rating", response_model=RatingOut, status_code=status.HTTP_201_CREATED)
def rate(match_id: str, body: RatingIn, user: User = Depends(get_current_user),
         db: Session = Depends(get_db)):
    match = _get_match(db, match_id)
    if user.id not in (match.worker_id, match.employer_id):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
    if match.status != MatchStatus.attended:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Rating is allowed only after an attended shift")
    if db.scalar(select(Rating).where(Rating.match_id == match.id, Rating.rater_id == user.id)):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You already rated this shift")
    ratee_id = match.employer_id if user.id == match.worker_id else match.worker_id
    rating = Rating(match_id=match.id, rater_id=user.id, ratee_id=ratee_id,
                    stars=body.stars, comment=body.comment)
    db.add(rating)
    db.commit()
    db.refresh(rating)
    return rating
