from datetime import date as date_type

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import require_role
from ..models import Match, MatchStatus, Role, Shift, ShiftCategory, ShiftStatus, Swipe, SwipeAction, User
from ..schemas import CandidateOut, ShiftCreate, ShiftOut, ShiftPatch, SwipeIn, SwipeOut
from ..services import compatibility_score, to_shift_out, to_user_out

router = APIRouter(prefix="/shifts", tags=["shifts"])


def _get_shift(db: Session, shift_id: str) -> Shift:
    shift = db.get(Shift, shift_id)
    if shift is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Shift not found")
    return shift


@router.post("", response_model=ShiftOut, status_code=status.HTTP_201_CREATED)
def create_shift(body: ShiftCreate, employer: User = Depends(require_role(Role.employer)),
                 db: Session = Depends(get_db)):
    if body.date < date_type.today():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Shift date cannot be in the past")
    if body.end_time <= body.start_time:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "end_time must be after start_time")
    shift = Shift(employer_id=employer.id, **body.model_dump())
    db.add(shift)
    db.commit()
    db.refresh(shift)
    return to_shift_out(db, shift)


@router.get("", response_model=list[ShiftOut])
def worker_feed(
    category: ShiftCategory | None = None,
    area: str | None = None,
    lat: float | None = None,
    lng: float | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    worker: User = Depends(require_role(Role.worker)),
    db: Session = Depends(get_db),
):
    """Worker feed: sirf open, aaj/aage ki, worker ke sheher ki shifts, score ke hisaab se ranked."""
    stmt = select(Shift).where(Shift.status == ShiftStatus.open, Shift.date >= date_type.today())
    if worker.city:
        stmt = stmt.where(Shift.city.ilike(worker.city))
    if category:
        stmt = stmt.where(Shift.category == category)
    if area:
        stmt = stmt.where(Shift.area.ilike(f"%{area}%"))
    shifts = db.scalars(stmt).all()
    scored = [(compatibility_score(db, worker, s, lat, lng), s) for s in shifts]
    scored.sort(key=lambda pair: pair[0], reverse=True)
    return [to_shift_out(db, s, score=score) for score, s in scored[offset:offset + limit]]


@router.get("/mine", response_model=list[ShiftOut])
def my_shifts(employer: User = Depends(require_role(Role.employer)), db: Session = Depends(get_db)):
    shifts = db.scalars(
        select(Shift).where(Shift.employer_id == employer.id).order_by(Shift.date.desc())
    ).all()
    return [to_shift_out(db, s) for s in shifts]


@router.get("/{shift_id}", response_model=ShiftOut)
def get_shift(shift_id: str, db: Session = Depends(get_db)):
    return to_shift_out(db, _get_shift(db, shift_id))


@router.patch("/{shift_id}", response_model=ShiftOut)
def patch_shift(shift_id: str, body: ShiftPatch,
                employer: User = Depends(require_role(Role.employer)), db: Session = Depends(get_db)):
    shift = _get_shift(db, shift_id)
    if shift.employer_id != employer.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your shift")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(shift, field, value)
    db.commit()
    db.refresh(shift)
    return to_shift_out(db, shift)


@router.post("/{shift_id}/cancel", response_model=ShiftOut)
def cancel_shift(shift_id: str, employer: User = Depends(require_role(Role.employer)),
                 db: Session = Depends(get_db)):
    shift = _get_shift(db, shift_id)
    if shift.employer_id != employer.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your shift")
    shift.status = ShiftStatus.cancelled
    for match in db.scalars(select(Match).where(
        Match.shift_id == shift.id,
        Match.status.in_([MatchStatus.pending_employer, MatchStatus.matched,
                           MatchStatus.confirmed, MatchStatus.standby]),
    )):
        match.status = MatchStatus.cancelled
        match.standby_position = None
    db.commit()
    db.refresh(shift)
    return to_shift_out(db, shift)


@router.post("/{shift_id}/swipe", response_model=SwipeOut)
def swipe(shift_id: str, body: SwipeIn, worker: User = Depends(require_role(Role.worker)),
          db: Session = Depends(get_db)):
    shift = _get_shift(db, shift_id)
    if shift.status != ShiftStatus.open or shift.date < date_type.today():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Shift is not open for swiping")

    existing = db.scalar(select(Swipe).where(Swipe.worker_id == worker.id, Swipe.shift_id == shift.id))
    if existing is None:
        existing = Swipe(worker_id=worker.id, shift_id=shift.id, action=body.action)
        db.add(existing)
    else:
        existing.action = body.action

    match = db.scalar(select(Match).where(Match.worker_id == worker.id, Match.shift_id == shift.id))
    if body.action in (SwipeAction.like, SwipeAction.super_like):
        if match is None:
            match = Match(
                shift_id=shift.id, worker_id=worker.id, employer_id=shift.employer_id,
                score=compatibility_score(db, worker, shift),
                super_like=body.action == SwipeAction.super_like,
            )
            db.add(match)
        elif match.status in (MatchStatus.withdrawn, MatchStatus.rejected):
            match.status = MatchStatus.pending_employer
            match.super_like = body.action == SwipeAction.super_like
            match.score = compatibility_score(db, worker, shift)
    else:  # pass
        if match is not None and match.status == MatchStatus.pending_employer:
            match.status = MatchStatus.withdrawn
    db.commit()
    if match is not None:
        db.refresh(match)
    return SwipeOut(
        shift_id=shift.id, action=body.action,
        match_id=match.id if match else None,
        match_status=match.status if match else None,
    )


@router.get("/{shift_id}/candidates", response_model=list[CandidateOut])
def candidates(shift_id: str, employer: User = Depends(require_role(Role.employer)),
               db: Session = Depends(get_db)):
    shift = _get_shift(db, shift_id)
    if shift.employer_id != employer.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your shift")
    matches = db.scalars(select(Match).where(
        Match.shift_id == shift.id,
        Match.status.in_([MatchStatus.pending_employer, MatchStatus.matched,
                           MatchStatus.confirmed, MatchStatus.standby, MatchStatus.attended]),
    )).all()
    # Ranking: super_like pehle, phir score zyada wala pehle
    matches.sort(key=lambda m: (m.super_like, m.score), reverse=True)
    return [
        CandidateOut(match_id=m.id, worker=to_user_out(db, m.worker), status=m.status,
                     score=m.score, super_like=m.super_like, standby_position=m.standby_position)
        for m in matches
    ]
