from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from ..database import get_db
from ..deps import get_current_user, require_role
from ..errors import (CANCELLATION_REASON_REQUIRED, PAY_DECREASE_NOT_ALLOWED,
                      SHIFT_IN_PAST, SHIFT_NOT_EDITABLE, SHIFT_NOT_OPEN,
                      SHIFT_PAUSED, SHIFT_SCHEDULE_LOCKED, SLOTS_BELOW_FILLED,
                      USER_BLOCKED, VALIDATION_ERROR, ApiException)
from ..geo import distance_to_area_km
from ..locking import booking_serialized
from ..safety import blocked_counterpart_ids, is_blocked_pair
from ..models import (CancellationReason, Match, MatchStatus, Notification,
                      Role, Shift, ShiftCategory, ShiftStatus, Swipe,
                      SwipeAction, User, WorkerAvailability)
from ..schemas import (CancelIn, CandidateOut, ShiftCreate, ShiftOut, ShiftPatch,
                       SwipeIn, SwipeOut)
from ..notify import create_notification
from ..ratelimit import check_rate_limit
from ..services import (compatibility_score, is_late_cancellation,
                        record_cancellation, renumber_standby, score_breakdown,
                        slots_filled, slots_filled_map, to_shift_out,
                        to_shift_outs, to_worker_public_out, user_stats,
                        user_stats_map)
from ..timeutil import (is_shift_over, now_ist, now_utc, shift_end_ist,
                        shift_start_ist, today_ist)

ACTIVE_MATCH = [MatchStatus.pending_employer, MatchStatus.matched,
                MatchStatus.confirmed, MatchStatus.standby]

router = APIRouter(prefix="/shifts", tags=["shifts"])


def _get_shift(db: Session, shift_id: str) -> Shift:
    shift = db.get(Shift, shift_id)
    if shift is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Shift not found")
    return shift


@router.post("", response_model=ShiftOut, status_code=status.HTTP_201_CREATED)
def create_shift(body: ShiftCreate, employer: User = Depends(require_role(Role.employer)),
                 db: Session = Depends(get_db)):
    check_rate_limit("shift_create", employer.id)
    # Date IST calendar se (GAP-001): server UTC ho tab bhi "aaj" Pune ka aaj hai
    if body.date < today_ist():
        raise ApiException(status.HTTP_400_BAD_REQUEST, SHIFT_IN_PAST,
                           "Shift date cannot be in the past (Asia/Kolkata)")
    # BH-07: a today-shift that already ended (IST) would be born invisible;
    # absurd far-future dates pollute the feed forever. Cap at 365 days.
    from datetime import timedelta as _td
    if body.date > today_ist() + _td(days=365):
        raise ApiException(status.HTTP_400_BAD_REQUEST, VALIDATION_ERROR,
                           "Shift date cannot be more than 365 days ahead")
    if shift_end_ist(body.date, body.end_time) <= now_ist():
        raise ApiException(status.HTTP_400_BAD_REQUEST, SHIFT_IN_PAST,
                           "Shift has already ended today (Asia/Kolkata)")
    if body.end_time <= body.start_time:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "end_time must be after start_time")
    shift = Shift(employer_id=employer.id, **body.model_dump())
    db.add(shift)
    db.commit()
    db.refresh(shift)
    return to_shift_out(db, shift, exact_location=True)


@router.get("", response_model=list[ShiftOut])
def worker_feed(
    response: Response,
    category: ShiftCategory | None = None,
    area: str | None = None,
    lat: float | None = Query(default=None, ge=-90, le=90),
    lng: float | None = Query(default=None, ge=-180, le=180),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0, le=1_000_000),
    worker: User = Depends(require_role(Role.worker)),
    db: Session = Depends(get_db),
):
    """Worker feed: sirf open, aaj/aage ki, worker ke sheher ki shifts, score
    ke hisaab se ranked. Blocked employers excluded (Phase 9). lat/lng diye
    jaayein to distance_km area-centroid se aata hai; exact venue coords
    pre-match kabhi nahi (lat/lng null)."""
    if (lat is None) != (lng is None):
        raise ApiException(422, VALIDATION_ERROR,
                           "lat and lng must be provided together")
    stmt = (select(Shift).options(joinedload(Shift.employer))
            .where(Shift.status == ShiftStatus.open, Shift.date >= today_ist()))
    # BH-06: already-swiped (passed or applied) shifts must not reappear in
    # the deck on refresh — passing was not sticky and applied cards looped.
    swiped_ids = select(Swipe.shift_id).where(Swipe.worker_id == worker.id)
    stmt = stmt.where(Shift.id.not_in(swiped_ids))
    blocked = blocked_counterpart_ids(db, worker.id)
    if blocked:
        stmt = stmt.where(Shift.employer_id.not_in(blocked))
    if worker.city:
        escaped_city = (worker.city.replace("\\", "\\\\")
                        .replace("%", "\\%").replace("_", "\\_"))
        stmt = stmt.where(Shift.city.ilike(escaped_city, escape="\\"))
    if category:
        stmt = stmt.where(Shift.category == category)
    if area:
        escaped = area.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        stmt = stmt.where(Shift.area.ilike(f"%{escaped}%", escape="\\"))
    # Aaj ki jo shift IST me khatm ho chuki, woh feed me nahi (GAP-001)
    shifts = [sh for sh in db.scalars(stmt).all() if not is_shift_over(sh)]
    rate = user_stats(db, worker)["show_up_rate"]  # once, not per shift (G11)
    # BH-40: availability windows ek baar load (per-shift query nahi).
    windows = db.scalars(select(WorkerAvailability).where(
        WorkerAvailability.worker_id == worker.id)).all()
    scored = []
    for s in shifts:
        score, breakdown = score_breakdown(
            db, worker, s, lat, lng, show_up_rate=rate, _stats_known=True,
            availability_windows=windows)
        scored.append((score, breakdown, s))
    # BH-39/44: offset pagination tabhi sahi hai jab order total/stable ho.
    # Score tie par pehle jaldi wali shift, phir created_at, phir id.
    scored.sort(key=lambda t: (-t[0], t[2].date, t[2].start_time,
                               t[2].created_at, t[2].id))
    response.headers["X-Total-Count"] = str(len(scored))
    page = scored[offset:offset + limit]
    filled = slots_filled_map(db, [s.id for _, _, s in page])
    return [to_shift_out(db, s, score=score, score_breakdown=breakdown,
                         filled=filled[s.id],
                         distance_km=distance_to_area_km(lat, lng, s.area))
            for score, breakdown, s in page]


@router.get("/mine", response_model=list[ShiftOut])
def my_shifts(response: Response,
              limit: int = Query(default=100, ge=1, le=500),
              offset: int = Query(default=0, ge=0, le=1_000_000),
              employer: User = Depends(require_role(Role.employer)),
              db: Session = Depends(get_db)):
    total = db.scalar(select(func.count(Shift.id))
                      .where(Shift.employer_id == employer.id)) or 0
    shifts = db.scalars(
        select(Shift).options(joinedload(Shift.employer))
        .where(Shift.employer_id == employer.id)
        .order_by(Shift.date.desc(), Shift.created_at.desc(), Shift.id.desc())
        .limit(limit).offset(offset)
    ).all()
    response.headers["X-Total-Count"] = str(total)
    return to_shift_outs(db, shifts, exact_location=True)


@router.get("/{shift_id}", response_model=ShiftOut)
def get_shift(shift_id: str, user: User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    """Auth required (G2). Hidden/cancelled shifts are 404 to everyone except
    the owning employer and admin (existence is not leaked)."""
    shift = db.scalar(select(Shift).options(joinedload(Shift.employer))
                      .where(Shift.id == shift_id))
    if shift is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Shift not found")
    if shift.status in (ShiftStatus.hidden, ShiftStatus.cancelled) \
            and user.id != shift.employer_id and user.role != Role.admin:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Shift not found")
    # Exact coords sirf owner/admin ko; worker ko area-level (Phase 9).
    # Accepted worker ko exact location MatchOut.shift se milta hai.
    # Worker ko score + explanation bhi (core audit: detail screen yahi
    # endpoint padhti hai; pehle score hamesha null aata tha).
    score = breakdown = None
    if user.role == Role.worker:
        score, breakdown = score_breakdown(db, user, shift)
    return to_shift_out(db, shift, score=score, score_breakdown=breakdown,
                        exact_location=user.id == shift.employer_id
                        or user.role == Role.admin)


# Material fields: badle to affected workers ko notification (GAP-002)
_MATERIAL = {"title", "category", "date", "start_time", "end_time", "city",
             "area", "lat", "lng", "pay_inr", "slots"}
_SCHEDULE_FIELDS = {"date", "start_time", "end_time", "city", "area", "lat", "lng"}
_NON_NULLABLE = {"title", "category", "date", "start_time", "end_time",
                 "city", "area", "pay_inr", "slots", "required_skills"}


@router.patch("/{shift_id}", response_model=ShiftOut)
@booking_serialized
def patch_shift(shift_id: str, body: ShiftPatch,
                employer: User = Depends(require_role(Role.employer)), db: Session = Depends(get_db)):
    """Guarded shift edit (GAP-002). Rules (docs/API_CONTRACT.md me bhi):

    - Cancelled/hidden ya khatm ho chuki (past) shift immutable -> 409.
    - Merged result create-rules se revalidate: end > start, date past nahi;
      date/time badle to naya start IST me future me hona chahiye.
    - Applications (pending/matched/confirmed/standby) ke baad pay GHAT nahi
      sakta (badh sakta hai). Confirmed booking ho to date/time/city/area
      locked hain — worker ne usi schedule par haan kaha tha.
    - Slots filled (matched+confirmed+attended) se neeche nahi ja sakte.
    - Material change par har affected worker ko shift_updated notification.
    """
    shift = _get_shift(db, shift_id)
    if shift.employer_id != employer.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your shift")
    updates = body.model_dump(exclude_unset=True)
    null_fields = sorted(f for f, v in updates.items()
                         if v is None and f in _NON_NULLABLE)
    if null_fields:
        raise ApiException(422, VALIDATION_ERROR,
                           f"Fields cannot be null: {', '.join(null_fields)}",
                           details={"fields": null_fields})
    if shift.status not in (ShiftStatus.open, ShiftStatus.paused):
        raise ApiException(status.HTTP_409_CONFLICT, SHIFT_NOT_EDITABLE,
                           f"A {shift.status.value} shift cannot be edited")
    if shift.date < today_ist() or is_shift_over(shift):
        raise ApiException(status.HTTP_409_CONFLICT, SHIFT_NOT_EDITABLE,
                           "A past shift cannot be edited")

    merged = {f: updates.get(f, getattr(shift, f)) for f in
              ("date", "start_time", "end_time", "city", "area", "pay_inr", "slots")}
    if merged["end_time"] <= merged["start_time"]:
        raise ApiException(status.HTTP_400_BAD_REQUEST, VALIDATION_ERROR,
                           "end_time must be after start_time")
    if merged["date"] < today_ist():
        raise ApiException(status.HTTP_400_BAD_REQUEST, SHIFT_IN_PAST,
                           "Shift date cannot be in the past (Asia/Kolkata)")
    from datetime import timedelta as _td
    if merged["date"] > today_ist() + _td(days=365):
        raise ApiException(status.HTTP_400_BAD_REQUEST, VALIDATION_ERROR,
                           "Shift date cannot be more than 365 days ahead")
    schedule_changed = any(f in updates and updates[f] != getattr(shift, f)
                           for f in ("date", "start_time", "end_time"))
    if schedule_changed and shift_start_ist(merged["date"], merged["start_time"]) <= now_ist():
        raise ApiException(status.HTTP_400_BAD_REQUEST, SHIFT_IN_PAST,
                           "Shift cannot be moved to a start time that has "
                           "already passed (Asia/Kolkata)")

    affected = db.scalars(select(Match).where(
        Match.shift_id == shift.id, Match.status.in_(ACTIVE_MATCH))).all()
    if affected and "pay_inr" in updates and updates["pay_inr"] < shift.pay_inr:
        raise ApiException(
            status.HTTP_409_CONFLICT, PAY_DECREASE_NOT_ALLOWED,
            "Pay cannot be reduced after workers have applied "
            f"(current Rs {shift.pay_inr})",
            details={"current_pay_inr": shift.pay_inr,
                     "requested_pay_inr": updates["pay_inr"]})
    confirmed = [m for m in affected if m.status == MatchStatus.confirmed]
    locked_changed = sorted(f for f in _SCHEDULE_FIELDS
                            if f in updates and updates[f] != getattr(shift, f))
    if confirmed and locked_changed:
        raise ApiException(
            status.HTTP_409_CONFLICT, SHIFT_SCHEDULE_LOCKED,
            "Date/time/venue cannot change after a worker has confirmed "
            f"the booking (fields: {', '.join(locked_changed)}). "
            "Cancel and repost instead.",
            details={"fields": locked_changed,
                     "confirmed_bookings": len(confirmed)})
    if affected and "category" in updates and updates["category"] != shift.category:
        raise ApiException(status.HTTP_409_CONFLICT, SHIFT_SCHEDULE_LOCKED,
                           "Category cannot change after workers have applied",
                           details={"fields": ["category"]})
    filled = slots_filled(db, shift.id)
    if "slots" in updates and updates["slots"] < filled:
        raise ApiException(
            status.HTTP_409_CONFLICT, SLOTS_BELOW_FILLED,
            f"Slots cannot go below the {filled} already filled",
            details={"slots_filled": filled, "requested_slots": updates["slots"]})

    changed = {f: (getattr(shift, f), v) for f, v in updates.items()
               if getattr(shift, f) != v}
    for field, value in updates.items():
        setattr(shift, field, value)
    material = sorted(set(changed) & _MATERIAL)
    if material and affected:
        summary = ", ".join(
            f"{f}: {changed[f][0]} -> {changed[f][1]}" for f in material)
        for match in affected:
            create_notification(
                db, match.worker_id, "shift_updated",
                "Shift me badlaav hua",
                f"'{shift.title}' update hui hai — {summary}. "
                "Nayi details dekh kar decide karo.",
                {"match_id": match.id, "shift_id": shift.id,
                 "changed_fields": material,
                 "changes": {f: {"from": str(changed[f][0]),
                                 "to": str(changed[f][1])} for f in material}},
                force=True)
    # Slots badhe to standby se promotion ka mauka (GAP-003 guards ke saath)
    db.flush()
    if "slots" in changed and changed["slots"][1] > changed["slots"][0]:
        from ..services import promote_standby
        while promote_standby(db, shift.id) is not None:
            pass
    db.commit()
    db.refresh(shift)
    return to_shift_out(db, shift, exact_location=True)


@router.post("/{shift_id}/pause", response_model=ShiftOut)
@booking_serialized
def pause_shift(shift_id: str, employer: User = Depends(require_role(Role.employer)),
                db: Session = Depends(get_db)):
    """Shift pause (Phase 9): feed/swipe/accept band, existing applications
    aur bookings rehte hain. Resume se wapas open."""
    shift = _get_shift(db, shift_id)
    if shift.employer_id != employer.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your shift")
    if shift.status != ShiftStatus.open:
        raise ApiException(status.HTTP_409_CONFLICT, SHIFT_NOT_OPEN,
                           f"Cannot pause a shift in state {shift.status.value}")
    if shift.date < today_ist() or is_shift_over(shift):
        raise ApiException(status.HTTP_409_CONFLICT, SHIFT_IN_PAST,
                           "A past shift cannot be paused")
    shift.status = ShiftStatus.paused
    for match in db.scalars(select(Match).where(
            Match.shift_id == shift.id, Match.status.in_(ACTIVE_MATCH))).all():
        create_notification(
            db, match.worker_id, "shift_paused", "Shift pause ho gayi",
            f"Employer ne '{shift.title}' ({shift.date}) filhaal pause kar di "
            "hai. Tumhari application/booking bani hui hai.",
            {"match_id": match.id, "shift_id": shift.id})
    db.commit()
    db.refresh(shift)
    return to_shift_out(db, shift, exact_location=True)


@router.post("/{shift_id}/resume", response_model=ShiftOut)
@booking_serialized
def resume_shift(shift_id: str, employer: User = Depends(require_role(Role.employer)),
                 db: Session = Depends(get_db)):
    shift = _get_shift(db, shift_id)
    if shift.employer_id != employer.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your shift")
    if shift.status != ShiftStatus.paused:
        raise ApiException(status.HTTP_409_CONFLICT, SHIFT_PAUSED,
                           f"Cannot resume a shift in state {shift.status.value}")
    if shift.date < today_ist() or is_shift_over(shift):
        raise ApiException(status.HTTP_409_CONFLICT, SHIFT_IN_PAST,
                           "Shift date has passed; it cannot be resumed")
    shift.status = ShiftStatus.open
    for match in db.scalars(select(Match).where(
            Match.shift_id == shift.id, Match.status.in_(ACTIVE_MATCH))).all():
        create_notification(
            db, match.worker_id, "shift_resumed", "Shift wapas open hai",
            f"'{shift.title}' ({shift.date}) resume ho gayi hai.",
            {"match_id": match.id, "shift_id": shift.id})
    db.commit()
    db.refresh(shift)
    return to_shift_out(db, shift, exact_location=True)


@router.post("/{shift_id}/cancel", response_model=ShiftOut)
@booking_serialized
def cancel_shift(shift_id: str, body: CancelIn,
                 employer: User = Depends(require_role(Role.employer)),
                 db: Session = Depends(get_db)):
    """Shift cancel (GAP-005): reason code zaroori, har affected worker ko
    notification HAMESHA jaati hai, late-cancel reliability par record hota hai."""
    shift = _get_shift(db, shift_id)
    if shift.employer_id != employer.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your shift")
    if body.reason == CancellationReason.other and not (body.note or "").strip():
        raise ApiException(422, CANCELLATION_REASON_REQUIRED,
                           "A note is required when reason is 'other'")
    if shift.status not in (ShiftStatus.open, ShiftStatus.paused):
        raise ApiException(status.HTTP_409_CONFLICT, SHIFT_NOT_OPEN,
                           f"Cannot cancel a shift in state {shift.status.value}")
    attended = db.scalar(select(func.count(Match.id)).where(
        Match.shift_id == shift.id,
        Match.status.in_([MatchStatus.attended, MatchStatus.no_show]))) or 0
    if attended:
        raise ApiException(status.HTTP_409_CONFLICT, SHIFT_NOT_OPEN,
                           "Attendance already marked; shift cannot be cancelled")
    affected = db.scalars(select(Match).where(
        Match.shift_id == shift.id, Match.status.in_(ACTIVE_MATCH))).all()
    booked = [m for m in affected
              if m.status in (MatchStatus.matched, MatchStatus.confirmed)]
    late = is_late_cancellation(shift, bool(booked))
    shift.status = ShiftStatus.cancelled
    shift.cancelled_by_id = employer.id
    shift.cancellation_reason = body.reason
    shift.cancellation_note = body.note
    shift.cancelled_at = now_utc()
    shift.late_cancellation = late
    if booked:
        employer.cancellation_count = (employer.cancellation_count or 0) + 1
        if late:
            employer.late_cancellation_count = \
                (employer.late_cancellation_count or 0) + 1
    for match in affected:
        # Per-match record; employer counter upar ek hi baar badha hai
        record_cancellation(db, match, employer, body.reason, body.note,
                            count_reliability=False)
        match.status = MatchStatus.cancelled
        match.standby_position = None
        create_notification(
            db, match.worker_id, "shift_cancelled",
            "Shift cancel ho gayi",
            f"Employer ne '{shift.title}' ({shift.date}) cancel kar di. "
            f"Reason: {body.reason.value}."
            + (" Ye late cancellation record hui hai." if late else ""),
            {"match_id": match.id, "shift_id": shift.id,
             "reason": body.reason.value, "note": body.note,
             "late_cancellation": late, "cancelled_by": "employer"},
            force=True)
    db.commit()
    db.refresh(shift)
    return to_shift_out(db, shift, exact_location=True)


@router.post("/{shift_id}/swipe", response_model=SwipeOut)
@booking_serialized
def swipe(shift_id: str, body: SwipeIn, worker: User = Depends(require_role(Role.worker)),
          db: Session = Depends(get_db)):
    check_rate_limit("swipe", worker.id)
    shift = _get_shift(db, shift_id)
    if is_blocked_pair(db, worker.id, shift.employer_id):
        raise ApiException(status.HTTP_403_FORBIDDEN, USER_BLOCKED,
                           "You cannot apply to this employer's shifts")
    if shift.status == ShiftStatus.paused:
        raise ApiException(status.HTTP_409_CONFLICT, SHIFT_PAUSED,
                           "Shift is paused by the employer")
    if shift.status != ShiftStatus.open or shift.date < today_ist() \
            or is_shift_over(shift):
        raise ApiException(status.HTTP_400_BAD_REQUEST, SHIFT_NOT_OPEN,
                           "Shift is not open for swiping")

    existing = db.scalar(select(Swipe).where(Swipe.worker_id == worker.id, Swipe.shift_id == shift.id))
    if existing is None:
        existing = Swipe(worker_id=worker.id, shift_id=shift.id, action=body.action)
        db.add(existing)
    else:
        existing.action = body.action

    match = db.scalar(select(Match).where(Match.worker_id == worker.id, Match.shift_id == shift.id))
    is_new_candidate = False
    if body.action in (SwipeAction.like, SwipeAction.super_like):
        if match is None:
            is_new_candidate = True
            match = Match(
                shift_id=shift.id, worker_id=worker.id, employer_id=shift.employer_id,
                score=compatibility_score(db, worker, shift),
                super_like=body.action == SwipeAction.super_like,
            )
            db.add(match)
        elif match.status in (MatchStatus.withdrawn, MatchStatus.rejected,
                              MatchStatus.expired, MatchStatus.cancelled):
            # Dobara like = nayi application (cancelled dead match nahi, GAP-003)
            is_new_candidate = True
            match.status = MatchStatus.pending_employer
            match.super_like = body.action == SwipeAction.super_like
            match.score = compatibility_score(db, worker, shift)
            match.standby_position = None
            match.cancelled_by_id = None
            match.cancellation_reason = None
            match.cancellation_note = None
            match.cancelled_at = None
            match.late_cancellation = False
    else:  # pass: pending/standby application wapas (GAP-003)
        # BH-21: passing a matched/confirmed booking silently no-opped while
        # returning action=pass — worker believed they had withdrawn.
        if match is not None and match.status in (
                MatchStatus.matched, MatchStatus.confirmed,
                MatchStatus.attended, MatchStatus.no_show):
            raise ApiException(status.HTTP_409_CONFLICT, SHIFT_NOT_OPEN,
                               "Booking already accepted; cancel the match "
                               "instead of passing")
        if match is not None and match.status in (
                MatchStatus.pending_employer, MatchStatus.standby):
            was_standby = match.status == MatchStatus.standby
            match.status = MatchStatus.withdrawn
            match.standby_position = None
            db.flush()
            if was_standby:
                renumber_standby(db, shift.id)
    if is_new_candidate and match is not None:
        db.flush()
        # BH-42: reject/withdraw -> re-like cycle employer ko har baar
        # notify karta tha (spam). 24h me ek hi new_candidate notification
        # per match; application phir bhi reopen hoti hai aur candidates
        # list me dikhti hai.
        from datetime import timedelta as _td
        recent = db.scalar(select(Notification.id).where(
            Notification.user_id == shift.employer_id,
            Notification.type == "new_candidate",
            Notification.data["match_id"].as_string() == match.id,
            Notification.created_at >= now_utc() - _td(hours=24)))
        if recent is None:
            create_notification(
                db, shift.employer_id, "new_candidate",
                "Naya candidate mila",
                f"{worker.name or 'Ek worker'} ne '{shift.title}' ke liye apply kiya.",
                {"match_id": match.id, "shift_id": shift.id,
                 "worker_id": worker.id},
            )
    db.commit()
    if match is not None:
        db.refresh(match)
    return SwipeOut(
        shift_id=shift.id, action=body.action,
        match_id=match.id if match else None,
        match_status=match.status if match else None,
    )


@router.get("/{shift_id}/candidates", response_model=list[CandidateOut])
def candidates(shift_id: str, response: Response,
               limit: int = Query(default=100, ge=1, le=500),
               offset: int = Query(default=0, ge=0, le=1_000_000),
               employer: User = Depends(require_role(Role.employer)),
               db: Session = Depends(get_db)):
    """Candidates with pre-match public worker profile only: no phone, no
    expected rate (G1). Phone is revealed in MatchOut after acceptance."""
    shift = _get_shift(db, shift_id)
    if shift.employer_id != employer.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your shift")
    matches = db.scalars(select(Match).options(selectinload(Match.worker)).where(
        Match.shift_id == shift.id,
        Match.status.in_([MatchStatus.pending_employer, MatchStatus.matched,
                           MatchStatus.confirmed, MatchStatus.standby, MatchStatus.attended]),
    )).all()
    blocked = blocked_counterpart_ids(db, employer.id)
    if blocked:
        matches = [m for m in matches if m.worker_id not in blocked]
    # Ranking: super_like pehle, phir score; tie par pehle apply karne
    # wala pehle, phir id (BH-44: pagination stable rahe).
    matches.sort(key=lambda m: (not m.super_like, -m.score,
                                m.created_at, m.id))
    response.headers["X-Total-Count"] = str(len(matches))
    page = matches[offset:offset + limit]
    stats = user_stats_map(db, [m.worker_id for m in page])
    return [
        CandidateOut(match_id=m.id,
                     worker=to_worker_public_out(db, m.worker, stats=stats[m.worker_id]),
                     worker_name=m.worker.name, worker_photo_url=m.worker.photo_url,
                     status=m.status,
                     score=m.score, super_like=m.super_like, standby_position=m.standby_position)
        for m in page
    ]
