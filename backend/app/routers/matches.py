from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from ..config import get_settings
from ..database import get_db
from ..deps import get_current_user, require_role
from ..errors import (BOOKING_INVALID_STATE, CANCELLATION_REASON_REQUIRED,
                      CHECKIN_INVALID_STATE, CONTEST_WINDOW_CLOSED,
                      SHIFT_CAPACITY_FULL, SHIFT_IN_PAST, SHIFT_NOT_OPEN,
                      SHIFT_PAUSED, USER_BLOCKED, VALIDATION_ERROR,
                      WORKER_UNAVAILABLE, ApiException)
from ..geo import coarse_coord
from ..locking import booking_lock, booking_serialized
from ..platform_config import attendance_contest_hours as config_contest_hours
from ..platform_config import fee_per_filled_shift as config_fee
from ..safety import is_blocked_pair
from ..models import (CancellationReason, Dispute, DisputeStatus, Fee, Match, MatchStatus,
                      Rating, Role, Shift, ShiftStatus, User)
from ..schemas import (AttendanceContestIn, AttendanceIn, BulkAcceptIn,
                       BulkAcceptOut, CancelIn, CheckInIn, DisputeOut, MatchOut,
                       RatingIn, RatingOut)
from ..notify import create_notification
from ..services import (attendance_contest_deadline,
                        group_loose_fees_into_invoice, hold_fee, promote_standby,
                        record_cancellation, renumber_standby, slots_filled_map,
                        to_match_out, unread_counts_map, worker_conflict)
from ..timeutil import is_shift_over, now_utc, today_ist

router = APIRouter(prefix="/matches", tags=["matches"])
bulk_router = APIRouter(prefix="/shifts", tags=["matches"])
settings = get_settings()

ACTIVE = [MatchStatus.matched, MatchStatus.confirmed]


def _get_match(db: Session, match_id: str) -> Match:
    match = db.get(Match, match_id)
    if match is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Match not found")
    return match


def _to_out(db: Session, match: Match, viewer: User | None = None) -> MatchOut:
    return to_match_out(db, match, viewer)


# Booking lifecycle critical section: app.locking.booking_lock (single
# process) + Postgres SELECT ... FOR UPDATE on the shift row in
# accept/bulk-accept. Phase 11: cancel/attendance/check-in/etc. share it.
_accept_lock = booking_lock


# Promotion logic services.promote_standby me hai (GAP-003 guards ke saath);
# purana naam compatibility ke liye rakha hai.
_promote_standby = promote_standby


@router.get("/mine", response_model=list[MatchOut])
def my_matches(response: Response,
               limit: int = Query(default=100, ge=1, le=500),
               offset: int = Query(default=0, ge=0, le=1_000_000),
               user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    column = Match.worker_id if user.role == Role.worker else Match.employer_id
    total = db.scalar(select(func.count(Match.id)).where(column == user.id)) or 0
    matches = db.scalars(
        select(Match)
        .options(joinedload(Match.shift).joinedload(Shift.employer),
                 joinedload(Match.worker), joinedload(Match.employer))
        .where(column == user.id).order_by(Match.created_at.desc(), Match.id.desc())
        .limit(limit).offset(offset)).all()
    response.headers["X-Total-Count"] = str(total)
    filled = slots_filled_map(db, [m.shift_id for m in matches])
    unread = unread_counts_map(db, [m.id for m in matches], user.id)
    return [to_match_out(db, m, user, filled=filled[m.shift_id], unread=unread[m.id])
            for m in matches]


@router.post("/{match_id}/accept", response_model=MatchOut)
@booking_serialized
def accept(match_id: str, employer: User = Depends(require_role(Role.employer)),
           db: Session = Depends(get_db)):
    """Accept karo. Slots full -> standby. Worker ka overlapping confirmed
    shift hai to BLOCK (409) — ek time par do jagah confirm nahi hoga."""
    with _accept_lock:
        match = _get_match(db, match_id)
        if match.employer_id != employer.id:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
        if match.status != MatchStatus.pending_employer:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Cannot accept a match in state {match.status.value}")
        # GAP-003 guards: shift ab bhi open/future hai? worker available hai?
        shift = match.shift
        if is_blocked_pair(db, match.worker_id, match.employer_id):
            raise ApiException(status.HTTP_403_FORBIDDEN, USER_BLOCKED,
                               "Cannot accept: this user is blocked")
        if shift.status == ShiftStatus.paused:
            raise ApiException(status.HTTP_409_CONFLICT, SHIFT_PAUSED,
                               "Cannot accept: shift is paused")
        if shift.status != ShiftStatus.open:
            raise ApiException(status.HTTP_409_CONFLICT, SHIFT_NOT_OPEN,
                               f"Cannot accept: shift is {shift.status.value}")
        if shift.date < today_ist() or is_shift_over(shift):
            raise ApiException(status.HTTP_409_CONFLICT, SHIFT_IN_PAST,
                               "Cannot accept: shift has already ended (Asia/Kolkata)")
        worker = match.worker
        if worker is None or worker.deleted_at is not None or worker.is_suspended:
            raise ApiException(status.HTTP_409_CONFLICT, WORKER_UNAVAILABLE,
                               "Cannot accept: worker account is suspended or deleted")
        # Postgres par row lock; SQLite par upar wala process lock kaam karta hai.
        db.scalar(select(Shift).where(Shift.id == match.shift_id).with_for_update())
        conflict = worker_conflict(db, match.worker_id, match.shift, exclude_match_id=match.id)
        if conflict is not None:
            # Generic message: the other booking's title/schedule is the
            # worker's private data, not this employer's (SEC-08).
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "Worker already confirmed on an overlapping shift",
            )
        # BH-04: attended workers consumed a slot; excluding them let a
        # second accept overshoot capacity after early attendance marking.
        filled = db.scalar(select(func.count(Match.id)).where(
            Match.shift_id == match.shift_id,
            Match.status.in_(ACTIVE + [MatchStatus.attended]))) or 0
        if filled < match.shift.slots:
            match.status = MatchStatus.matched
            create_notification(
                db, match.worker_id, "match_accepted",
                "Match ho gaya!",
                f"'{match.shift.title}' ({match.shift.date}) ke liye employer ne accept kiya. "
                "Shift se pehle reconfirm karo.",
                {"match_id": match.id, "shift_id": match.shift_id},
            )
        else:
            waiting = len(renumber_standby(db, match.shift_id))
            match.status = MatchStatus.standby
            match.standby_position = waiting + 1
        db.commit()
        db.refresh(match)
        return _to_out(db, match, employer)


@router.post("/{match_id}/reject", response_model=MatchOut)
@booking_serialized
def reject(match_id: str, employer: User = Depends(require_role(Role.employer)),
           db: Session = Depends(get_db)):
    match = _get_match(db, match_id)
    if match.employer_id != employer.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
    if match.status not in (MatchStatus.pending_employer, MatchStatus.standby):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Cannot reject a match in state {match.status.value}")
    was_standby = match.status == MatchStatus.standby
    match.status = MatchStatus.rejected
    match.standby_position = None
    db.flush()
    if was_standby:
        renumber_standby(db, match.shift_id)
    create_notification(
        db, match.worker_id, "match_rejected",
        "Application update",
        f"'{match.shift.title}' ke liye employer ne is baar kisi aur ko chuna.",
        {"match_id": match.id, "shift_id": match.shift_id})
    db.commit()
    db.refresh(match)
    return _to_out(db, match, employer)


@router.post("/{match_id}/reconfirm", response_model=MatchOut)
@booking_serialized
def reconfirm(match_id: str, worker: User = Depends(require_role(Role.worker)),
              db: Session = Depends(get_db)):
    """Worker shift se pehle 'main aa raha hoon' confirm karta hai. Window: shift se 3 din pehle se shift wale din tak."""
    match = _get_match(db, match_id)
    if match.worker_id != worker.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
    if match.status != MatchStatus.matched:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Cannot reconfirm a match in state {match.status.value}")
    days_left = (match.shift.date - today_ist()).days  # IST calendar (GAP-001)
    if days_left > 3:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Reconfirmation opens 3 days before the shift")
    if days_left < 0 or is_shift_over(match.shift):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Shift date has passed")
    match.status = MatchStatus.confirmed
    match.reconfirmed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(match)
    return _to_out(db, match, worker)


@router.post("/{match_id}/cancel", response_model=MatchOut)
@booking_serialized
def cancel(match_id: str, body: CancelIn, user: User = Depends(get_current_user),
           db: Session = Depends(get_db)):
    """Match cancel (GAP-005 policy):

    - Sirf worker ya employer (party) cancel kar sakta hai; reason code
      zaroori hai ('other' par note bhi).
    - Pending/standby kabhi bhi cancel ho sakta hai (booking bani nahi).
    - Matched/confirmed shift khatm hone se pehle cancel ho sakta hai;
      start se config hours (default 12) ke andar cancel = LATE, canceller
      ke reliability counters par record hota hai (auto-ban nahi, admin
      review ke liye). Attendance mark hone ke baad cancel nahi.
    - Counterpart ko HAMESHA notification jaati hai (preference off ho tab bhi).
    - Active slot khaali ho to standby promotion (GAP-003 guards) chalta hai.
    """
    match = _get_match(db, match_id)
    if user.id not in (match.worker_id, match.employer_id):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
    if body.reason == CancellationReason.other and not (body.note or "").strip():
        raise ApiException(422, CANCELLATION_REASON_REQUIRED,
                           "A note is required when reason is 'other'")
    if match.status not in (MatchStatus.pending_employer, MatchStatus.matched,
                             MatchStatus.confirmed, MatchStatus.standby):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Cannot cancel a match in state {match.status.value}")
    was_active = match.status in ACTIVE
    was_standby = match.status == MatchStatus.standby
    if was_active and is_shift_over(match.shift):
        raise ApiException(status.HTTP_409_CONFLICT, BOOKING_INVALID_STATE,
                           "Shift has ended; attendance must be marked instead "
                           "of cancelling")
    late = record_cancellation(db, match, user, body.reason, body.note)
    match.status = MatchStatus.cancelled
    match.standby_position = None
    db.flush()
    counterpart_id = match.employer_id if user.id == match.worker_id else match.worker_id
    by_role = "worker" if user.id == match.worker_id else "employer"
    create_notification(
        db, counterpart_id, "match_cancelled",
        "Booking cancel ho gayi",
        f"{by_role.capitalize()} ne '{match.shift.title}' ({match.shift.date}) "
        f"cancel kar di. Reason: {body.reason.value}."
        + (" Ye late cancellation record hui hai." if late else ""),
        {"match_id": match.id, "shift_id": match.shift_id,
         "reason": body.reason.value, "note": body.note,
         "late_cancellation": late, "cancelled_by": by_role},
        force=True)
    if was_standby:
        renumber_standby(db, match.shift_id)
    if was_active:
        _promote_standby(db, match.shift_id)
    db.commit()
    db.refresh(match)
    return _to_out(db, match, user)


@router.post("/{match_id}/attendance", response_model=MatchOut)
@booking_serialized
def attendance(match_id: str, body: AttendanceIn,
               employer: User = Depends(require_role(Role.employer)), db: Session = Depends(get_db)):
    """Employer shift wale din ya uske baad batata hai worker aaya ya nahi.
    Aaya to employer ki fee ledger me jud jaati hai (default Rs 199)."""
    match = _get_match(db, match_id)
    if match.employer_id != employer.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
    if match.status not in ACTIVE:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Cannot mark attendance in state {match.status.value}")
    if match.shift.date > today_ist():  # IST calendar (GAP-001)
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Attendance can be marked on or after the shift date (Asia/Kolkata)")
    # BH-05: same-day attendance before start created a fee for work not yet
    # done (and freed the slot). Attendance opens at shift start (IST).
    from ..timeutil import now_ist, shift_start_of
    if shift_start_of(match.shift) > now_ist():
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            "Attendance can be marked only after the shift starts (Asia/Kolkata)")
    match.attendance_at = datetime.now(timezone.utc)
    # BH-41: freeze the contest deadline now; config changes later must
    # not move it for already-marked attendance.
    from datetime import timedelta as _td
    match.contest_deadline_at = match.attendance_at + _td(
        hours=config_contest_hours(db))
    if body.attended:
        match.status = MatchStatus.attended
        if db.scalar(select(Fee).where(Fee.match_id == match.id)) is None:
            # Fee turant owed banti hai par contestable hai (GAP-006 design):
            # worker window me contest kare to fee hold ho jaati hai.
            fee_amount = config_fee(db)
            db.add(Fee(
                match_id=match.id, shift_id=match.shift_id, employer_id=match.employer_id,
                worker_id=match.worker_id, amount_inr=fee_amount,
            ))
            db.flush()
            # Invoice grouping fee-creation par (GAP-004): GET kabhi mutate nahi karta
            group_loose_fees_into_invoice(db, match.employer_id)
            create_notification(
                db, match.employer_id, "fee_created",
                "Fee bani hai",
                f"'{match.shift.title}' filled shift ki fee Rs {fee_amount} "
                "ledger me jud gayi. Invoices me dekh sakte ho.",
                {"match_id": match.id, "shift_id": match.shift_id,
                 "amount_inr": fee_amount},
            )
    else:
        match.status = MatchStatus.no_show
    deadline = attendance_contest_deadline(match, db)
    create_notification(
        db, match.worker_id, "attendance_marked",
        "Attendance mark hui",
        f"'{match.shift.title}': {'present' if body.attended else 'no-show'} mark hua. "
        f"Galat lage to {config_contest_hours(db)} ghante ke andar contest kar sakte ho.",
        {"match_id": match.id, "shift_id": match.shift_id, "attended": body.attended,
         "contest_deadline": deadline.isoformat() if deadline else None},
        force=True,
    )
    db.commit()
    db.refresh(match)
    return _to_out(db, match, employer)


@router.post("/{match_id}/attendance/contest", response_model=DisputeOut,
             status_code=status.HTTP_201_CREATED)
@booking_serialized
def contest_attendance(match_id: str, body: AttendanceContestIn,
                       worker: User = Depends(require_role(Role.worker)),
                       db: Session = Depends(get_db)):
    """Attendance/no-show contest (GAP-006): attendance mark hone ke
    config hours (default 48) ke andar worker dispute khol sakta hai.
    Fee (agar bani hai) turant HOLD ho jaati hai — invoice se hat ti hai,
    collectible nahi rehti — jab tak admin dispute resolve na kare."""
    from .disputes import to_dispute_out

    match = _get_match(db, match_id)
    if match.worker_id != worker.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
    if match.status not in (MatchStatus.attended, MatchStatus.no_show):
        raise ApiException(status.HTTP_409_CONFLICT, BOOKING_INVALID_STATE,
                           "Attendance has not been marked yet; nothing to contest")
    deadline = attendance_contest_deadline(match, db)
    if deadline is None or now_utc() > deadline:
        raise ApiException(
            status.HTTP_409_CONFLICT, CONTEST_WINDOW_CLOSED,
            f"Contest window ({config_contest_hours(db)}h after "
            "attendance) has closed",
            details={"contest_deadline": deadline.isoformat() if deadline else None})
    # BH-13: one contest per match, ever. Re-contesting after an admin
    # decision re-held the fee in an endless loop.
    prior_contest = db.scalar(select(Dispute).where(
        Dispute.match_id == match.id, Dispute.type == "attendance_contest"))
    if prior_contest is not None:
        raise ApiException(status.HTTP_409_CONFLICT, BOOKING_INVALID_STATE,
                           "Attendance for this match was already contested",
                           details={"dispute_id": prior_contest.id})
    fee = db.scalar(select(Fee).where(Fee.match_id == match.id))
    dispute = Dispute(
        reporter_id=worker.id, type="attendance_contest",
        fee_id=fee.id if fee else None,
        match_id=match.id, shift_id=match.shift_id,
        subject=f"Attendance contest: {match.status.value} marked",
        description=body.description or "")
    db.add(dispute)
    try:
        db.flush()
    except IntegrityError:
        # Partial unique index: one open attendance contest per match.
        db.rollback()
        raise ApiException(status.HTTP_409_CONFLICT, BOOKING_INVALID_STATE,
                           "An attendance contest is already open for this match")
    if fee is not None:
        hold_fee(db, fee)
        # Pending invoice void hua ho to baaki owed fees naye invoice me
        group_loose_fees_into_invoice(db, match.employer_id)
    create_notification(
        db, match.employer_id, "attendance_contested",
        "Attendance contest hua",
        f"Worker ne '{match.shift.title}' ki attendance ({match.status.value}) "
        "contest ki hai. Fee admin ke faisle tak hold par hai.",
        {"match_id": match.id, "shift_id": match.shift_id,
         "dispute_id": dispute.id, "fee_id": fee.id if fee else None},
        force=True)
    db.commit()
    db.refresh(dispute)
    return to_dispute_out(dispute)


@router.post("/{match_id}/rating", response_model=RatingOut, status_code=status.HTTP_201_CREATED)
@booking_serialized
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
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            "You already rated this shift")
    db.refresh(rating)
    return RatingOut(id=rating.id, match_id=rating.match_id, rater_id=rating.rater_id,
                     ratee_id=rating.ratee_id, stars=rating.stars,
                     comment=rating.comment, created_at=rating.created_at)


# ---------------------------------------------------------------- Phase 9
@router.post("/{match_id}/check-in", response_model=MatchOut)
@booking_serialized
def check_in(match_id: str, body: CheckInIn,
             worker: User = Depends(require_role(Role.worker)),
             db: Session = Depends(get_db)):
    """Worker check-in (Phase 9): shift wale din (IST), matched/confirmed
    booking par. Coarse location (~111m) sirf location_consent=True par
    store hoti hai; bina consent location bhejna 422 hai."""
    match = _get_match(db, match_id)
    if match.worker_id != worker.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
    if (body.lat is None) != (body.lng is None):
        raise ApiException(422, VALIDATION_ERROR,
                           "lat and lng must be provided together")
    if body.lat is not None and not body.location_consent:
        raise ApiException(422, VALIDATION_ERROR,
                           "location_consent=true is required to share location")
    if match.status not in ACTIVE:
        raise ApiException(status.HTTP_409_CONFLICT, CHECKIN_INVALID_STATE,
                           f"Cannot check in a match in state {match.status.value}")
    if match.checked_in_at is not None:
        raise ApiException(status.HTTP_409_CONFLICT, CHECKIN_INVALID_STATE,
                           "Already checked in")
    if match.shift.date != today_ist():
        raise ApiException(status.HTTP_409_CONFLICT, CHECKIN_INVALID_STATE,
                           "Check-in is only available on the shift date (Asia/Kolkata)")
    if is_shift_over(match.shift):
        raise ApiException(status.HTTP_409_CONFLICT, CHECKIN_INVALID_STATE,
                           "Shift has already ended")
    # BH-26: check-in at 00:01 for an 18:00 shift is not presence. Window:
    # 2h before start (IST) until end.
    from datetime import timedelta as _td
    from ..timeutil import now_ist, shift_start_of
    if now_ist() < shift_start_of(match.shift) - _td(hours=2):
        raise ApiException(status.HTTP_409_CONFLICT, CHECKIN_INVALID_STATE,
                           "Check-in opens 2 hours before the shift starts")
    match.checked_in_at = datetime.now(timezone.utc)
    match.checkin_location_consent = bool(body.location_consent and body.lat is not None)
    if match.checkin_location_consent:
        match.checkin_lat = coarse_coord(body.lat)
        match.checkin_lng = coarse_coord(body.lng)
    create_notification(
        db, match.employer_id, "worker_checked_in", "Worker check-in ho gaya",
        f"{worker.name or 'Worker'} ne '{match.shift.title}' ke liye check-in kiya.",
        {"match_id": match.id, "shift_id": match.shift_id,
         "checked_in_at": match.checked_in_at.isoformat()})
    db.commit()
    db.refresh(match)
    return _to_out(db, match, worker)


@router.post("/{match_id}/check-out", response_model=MatchOut)
@booking_serialized
def check_out(match_id: str, worker: User = Depends(require_role(Role.worker)),
              db: Session = Depends(get_db)):
    match = _get_match(db, match_id)
    if match.worker_id != worker.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
    if match.checked_in_at is None:
        raise ApiException(status.HTTP_409_CONFLICT, CHECKIN_INVALID_STATE,
                           "Check in before checking out")
    if match.checked_out_at is not None:
        raise ApiException(status.HTTP_409_CONFLICT, CHECKIN_INVALID_STATE,
                           "Already checked out")
    if match.status not in (*ACTIVE, MatchStatus.attended):
        raise ApiException(status.HTTP_409_CONFLICT, CHECKIN_INVALID_STATE,
                           f"Cannot check out a match in state {match.status.value}")
    match.checked_out_at = datetime.now(timezone.utc)
    create_notification(
        db, match.employer_id, "worker_checked_out", "Worker check-out ho gaya",
        f"{worker.name or 'Worker'} ne '{match.shift.title}' se check-out kiya.",
        {"match_id": match.id, "shift_id": match.shift_id,
         "checked_out_at": match.checked_out_at.isoformat()})
    db.commit()
    db.refresh(match)
    return _to_out(db, match, worker)


@bulk_router.post("/{shift_id}/bulk-accept", response_model=BulkAcceptOut)
@booking_serialized
def bulk_accept(shift_id: str, body: BulkAcceptIn,
                employer: User = Depends(require_role(Role.employer)),
                db: Session = Depends(get_db)):
    """Bulk accept (Phase 9): atomic — sab validate pehle, phir sab matched.
    Capacity se zyada ho to 409 SHIFT_CAPACITY_FULL aur KOI accept nahi
    hota (single accept jaisa standby yahan nahi; employer khud chunta hai).
    Blocked/conflicted/suspended worker ho to poora batch ruk jaata hai."""
    if len(set(body.match_ids)) != len(body.match_ids):
        raise ApiException(422, VALIDATION_ERROR, "match_ids must be unique")
    with _accept_lock:
        shift = db.get(Shift, shift_id)
        if shift is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Shift not found")
        if shift.employer_id != employer.id:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your shift")
        if shift.status == ShiftStatus.paused:
            raise ApiException(status.HTTP_409_CONFLICT, SHIFT_PAUSED,
                               "Cannot accept: shift is paused")
        if shift.status != ShiftStatus.open:
            raise ApiException(status.HTTP_409_CONFLICT, SHIFT_NOT_OPEN,
                               f"Cannot accept: shift is {shift.status.value}")
        if shift.date < today_ist() or is_shift_over(shift):
            raise ApiException(status.HTTP_409_CONFLICT, SHIFT_IN_PAST,
                               "Cannot accept: shift has already ended (Asia/Kolkata)")
        db.scalar(select(Shift).where(Shift.id == shift.id).with_for_update())
        matches = []
        for match_id in body.match_ids:
            match = db.get(Match, match_id)
            if match is None or match.shift_id != shift.id:
                raise ApiException(status.HTTP_404_NOT_FOUND, "RESOURCE_NOT_FOUND",
                                   f"Match {match_id} not found on this shift",
                                   details={"match_id": match_id})
            if match.status != MatchStatus.pending_employer:
                raise ApiException(
                    status.HTTP_409_CONFLICT, BOOKING_INVALID_STATE,
                    f"Match {match_id} is in state {match.status.value}, not pending",
                    details={"match_id": match_id, "status": match.status.value})
            worker = match.worker
            if worker is None or worker.deleted_at is not None or worker.is_suspended:
                raise ApiException(status.HTTP_409_CONFLICT, WORKER_UNAVAILABLE,
                                   "A selected worker is suspended or deleted",
                                   details={"match_id": match_id})
            if is_blocked_pair(db, match.worker_id, employer.id):
                raise ApiException(status.HTTP_403_FORBIDDEN, USER_BLOCKED,
                                   "A selected worker is blocked",
                                   details={"match_id": match_id})
            if worker_conflict(db, match.worker_id, shift, exclude_match_id=match.id):
                raise ApiException(
                    status.HTTP_409_CONFLICT, "AVAILABILITY_CONFLICT",
                    "A selected worker is confirmed on an overlapping shift",
                    details={"match_id": match_id})
            matches.append(match)
        filled = db.scalar(select(func.count(Match.id)).where(
            Match.shift_id == shift.id,
            Match.status.in_(ACTIVE + [MatchStatus.attended]))) or 0  # BH-04
        if filled + len(matches) > shift.slots:
            raise ApiException(
                status.HTTP_409_CONFLICT, SHIFT_CAPACITY_FULL,
                f"Only {shift.slots - filled} slot(s) left; "
                f"{len(matches)} selected. Nothing was accepted.",
                details={"slots": shift.slots, "slots_filled": filled,
                         "requested": len(matches)})
        for match in matches:
            match.status = MatchStatus.matched
            match.standby_position = None
            create_notification(
                db, match.worker_id, "match_accepted", "Match ho gaya!",
                f"'{shift.title}' ({shift.date}) ke liye employer ne accept kiya. "
                "Shift se pehle reconfirm karo.",
                {"match_id": match.id, "shift_id": shift.id})
        db.commit()
        for match in matches:
            db.refresh(match)
        return BulkAcceptOut(
            shift_id=shift.id, accepted_count=len(matches),
            accepted=[_to_out(db, m, employer) for m in matches])
