"""Business logic: compatibility scoring, SMS, user stats, serializers."""
import logging
import math

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import get_settings
from .models import (AuditLog, Fee, FeeStatus, Invoice, InvoiceStatus, Match,
                     MatchStatus, Message, Rating, Shift, ShiftStatus, User)
from .schemas import MatchOut, ShiftOut, UserOut, WorkerPublicOut
from .timeutil import (as_utc, hours_until_start, is_shift_over, now_ist,
                       now_utc, shift_start_of, today_ist)

# Re-exported for callers/tests: the ONLY clock shift logic may use (GAP-001).
__all__ = ["now_ist", "today_ist"]

logger = logging.getLogger("shiftmatch")
settings = get_settings()


# ---------------------------------------------------------------- SMS
def send_otp_sms(phone: str, code: str) -> bool:
    """OTP SMS via provider abstraction (Phase 9): dev adapter logs,
    MSG91 adapter sends only when env-configured. See app.sms."""
    from .sms import get_sms_provider
    try:
        return get_sms_provider().send_otp(phone, code)
    except Exception:
        import logging
        logging.getLogger("shiftmatch.sms").exception(
            "SMS provider crashed for phone ending %s", phone[-4:])
        return False


# ---------------------------------------------------------------- Stats
_EMPTY_STATS = {"rating_avg": None, "rating_count": 0,
                "show_up_rate": None, "shifts_completed": 0}


def user_stats_map(db: Session, user_ids) -> dict[str, dict]:
    """Bulk stats for many users in 2 aggregate queries (G11, no per-user N+1)."""
    ids = list(dict.fromkeys(user_ids))
    out = {uid: dict(_EMPTY_STATS) for uid in ids}
    if not ids:
        return out
    for uid, avg, count in db.execute(
        select(Rating.ratee_id, func.avg(Rating.stars), func.count(Rating.id))
        .where(Rating.ratee_id.in_(ids)).group_by(Rating.ratee_id)
    ):
        out[uid]["rating_avg"] = round(float(avg), 2) if avg is not None else None
        out[uid]["rating_count"] = int(count or 0)
    for uid, status, count in db.execute(
        select(Match.worker_id, Match.status, func.count(Match.id))
        .where(Match.worker_id.in_(ids),
               Match.status.in_([MatchStatus.attended, MatchStatus.no_show]))
        .group_by(Match.worker_id, Match.status)
    ):
        if status == MatchStatus.attended:
            out[uid]["shifts_completed"] = int(count)
            out[uid]["_attended"] = int(count)
        else:
            out[uid]["_no_show"] = int(count)
    for stats in out.values():
        attended = stats.pop("_attended", 0)
        total = attended + stats.pop("_no_show", 0)
        stats["show_up_rate"] = round(attended / total, 3) if total else None
    return out


def user_stats(db: Session, user: User) -> dict:
    return user_stats_map(db, [user.id])[user.id]


def to_user_out(db: Session, user: User, stats: dict | None = None) -> UserOut:
    """Full profile DTO. Only for the user themselves or admin (contains phone)."""
    return UserOut(
        id=user.id, phone=user.phone, role=user.role, name=user.name, city=user.city,
        area=user.area, photo_url=user.photo_url, skills=user.skills or [],
        languages=user.languages or [], expected_day_rate_inr=user.expected_day_rate_inr,
        business_name=user.business_name, business_type=user.business_type,
        gstin=user.gstin,
        is_suspended=user.is_suspended, is_verified=user.is_verified,
        cancellation_count=user.cancellation_count or 0,
        late_cancellation_count=user.late_cancellation_count or 0,
        **(stats if stats is not None else user_stats(db, user)),
    )


def to_worker_public_out(db: Session, user: User, stats: dict | None = None) -> WorkerPublicOut:
    """Pre-match public worker profile: no phone, no expected rate (G1)."""
    return WorkerPublicOut(
        id=user.id, name=user.name, photo_url=user.photo_url,
        skills=user.skills or [], languages=user.languages or [], area=user.area,
        **(stats if stats is not None else user_stats(db, user)),
    )


_FILLED = [MatchStatus.matched, MatchStatus.confirmed, MatchStatus.attended]


def slots_filled_map(db: Session, shift_ids) -> dict[str, int]:
    """Bulk slots_filled for many shifts in 1 aggregate query (G11)."""
    ids = list(dict.fromkeys(shift_ids))
    out = {sid: 0 for sid in ids}
    if not ids:
        return out
    for sid, count in db.execute(
        select(Match.shift_id, func.count(Match.id))
        .where(Match.shift_id.in_(ids), Match.status.in_(_FILLED))
        .group_by(Match.shift_id)
    ):
        out[sid] = int(count)
    return out


def slots_filled(db: Session, shift_id: str) -> int:
    return slots_filled_map(db, [shift_id])[shift_id]


def to_shift_out(db: Session, shift: Shift, score: float | None = None,
                 filled: int | None = None, exact_location: bool = False,
                 distance_km: float | None = None) -> ShiftOut:
    """Shift DTO. Exact lat/lng sirf exact_location=True par (owner/admin/
    accepted worker); pre-match worker ko area/city + area-centroid
    distance_km milta hai, venue coords nahi (Phase 9 privacy)."""
    employer = shift.employer  # callers eager-load this in list endpoints
    return ShiftOut(
        id=shift.id, employer_id=shift.employer_id,
        employer_business_name=employer.business_name if employer else None,
        employer_name=employer.name if employer else None,
        employer_photo_url=employer.photo_url if employer else None,
        employer_is_verified=bool(employer and employer.is_verified),
        title=shift.title, category=shift.category, description=shift.description,
        date=shift.date, start_time=shift.start_time, end_time=shift.end_time,
        city=shift.city, area=shift.area,
        lat=shift.lat if exact_location else None,
        lng=shift.lng if exact_location else None,
        pay_inr=shift.pay_inr, slots=shift.slots,
        slots_filled=filled if filled is not None else slots_filled(db, shift.id),
        required_skills=shift.required_skills or [], language=shift.language,
        status=shift.status, cancellation_reason=shift.cancellation_reason,
        late_cancellation=bool(shift.late_cancellation),
        score=score, distance_km=distance_km, created_at=shift.created_at,
    )


def to_shift_outs(db: Session, shifts, scores: dict | None = None,
                  exact_location: bool = False) -> list[ShiftOut]:
    filled = slots_filled_map(db, [s.id for s in shifts])
    return [to_shift_out(db, s, score=(scores or {}).get(s.id), filled=filled[s.id],
                         exact_location=exact_location)
            for s in shifts]


# ---------------------------------------------------------------- Scoring
def _norm(values) -> set[str]:
    return {str(v).strip().lower() for v in (values or []) if str(v).strip()}


def _distance_km(lat1, lng1, lat2, lng2) -> float:
    from .geo import haversine_km
    return haversine_km(lat1, lng1, lat2, lng2)


def compatibility_score(db: Session, worker: User, shift: Shift, worker_lat=None, worker_lng=None,
                        show_up_rate: float | None = None, _stats_known: bool = False) -> float:
    """0-100 score. Formula:
    - Skills overlap: 35 pts (required skills me se kitni worker ke paas hain;
      koi required skill nahi to neutral 25)
    - Area/distance: 25 pts (same area = 25; lat/lng hai to distance par;
      alag area bina coords ke = 8)
    - Pay: 20 pts (pay >= worker ki expected rate = 20, kam hai to usi ratio me;
      expected rate set nahi to neutral 12)
    - Language: 10 pts (shift ki language worker ko aati hai = 10;
      shift me language nahi di to 6; mismatch = 0)
    - Reliability: 10 pts (show-up rate x 10; naya worker, history nahi = 7)
    """
    score = 0.0

    required = _norm(shift.required_skills)
    if required:
        score += 35 * len(required & _norm(worker.skills)) / len(required)
    else:
        score += 25

    if worker.area and shift.area and worker.area.strip().lower() == shift.area.strip().lower():
        score += 25
    elif None not in (worker_lat, worker_lng, shift.lat, shift.lng):
        d = _distance_km(worker_lat, worker_lng, shift.lat, shift.lng)
        score += 25 if d <= 2 else 20 if d <= 5 else 12 if d <= 10 else 6 if d <= 20 else 0
    else:
        score += 8

    if worker.expected_day_rate_inr:
        score += 20 if shift.pay_inr >= worker.expected_day_rate_inr else 20 * shift.pay_inr / worker.expected_day_rate_inr
    else:
        score += 12

    if shift.language:
        score += 10 if shift.language.strip().lower() in _norm(worker.languages) else 0
    else:
        score += 6

    rate = show_up_rate if _stats_known else user_stats(db, worker)["show_up_rate"]
    score += 10 * rate if rate is not None else 7

    return round(min(score, 100.0), 1)


# ---------------------------------------------------------------- Phase 2
def write_audit(db: Session, admin: User, action: str, target_type: str,
                target_id: str, details: dict | None = None) -> AuditLog:
    """Har admin action ki audit row (caller commit karega)."""
    row = AuditLog(admin_id=admin.id, action=action, target_type=target_type,
                   target_id=target_id, details=details or {})
    db.add(row)
    db.flush()
    return row


def unread_count_for_match(db: Session, match_id: str, user_id: str) -> int:
    return db.scalar(select(func.count(Message.id)).where(
        Message.match_id == match_id, Message.sender_id != user_id,
        Message.read_at.is_(None))) or 0


# Phone reveal: only once the employer has accepted into a slot (or beyond).
PHONE_REVEAL_STATUSES = {MatchStatus.matched, MatchStatus.confirmed,
                         MatchStatus.attended, MatchStatus.no_show}


def attendance_contest_deadline(match: Match, db: Session | None = None):
    """GAP-006: attendance mark hone ke config hours baad tak contest khula
    hai. Hours platform-config se (Phase 9), default env setting."""
    from datetime import timedelta
    if match.status not in (MatchStatus.attended, MatchStatus.no_show) \
            or match.attendance_at is None:
        return None
    hours = settings.attendance_contest_hours
    if db is not None:
        from .platform_config import attendance_contest_hours
        hours = attendance_contest_hours(db)
    return as_utc(match.attendance_at) + timedelta(hours=hours)


def to_match_out(db: Session, match: Match, viewer: User | None = None,
                 filled: int | None = None, unread: int | None = None) -> MatchOut:
    """Match + counterpart name/photo; phone only after acceptance (G1)."""
    counterpart = None
    if viewer is not None:
        counterpart = match.employer if viewer.id == match.worker_id else match.worker
    reveal = counterpart is not None and match.status in PHONE_REVEAL_STATUSES
    return MatchOut(
        id=match.id, shift_id=match.shift_id, worker_id=match.worker_id,
        employer_id=match.employer_id, status=match.status, score=match.score,
        super_like=match.super_like, standby_position=match.standby_position,
        shift=to_shift_out(db, match.shift, filled=filled,
                           exact_location=match.status in PHONE_REVEAL_STATUSES),
        counterpart_name=counterpart.name if counterpart else None,
        counterpart_photo_url=counterpart.photo_url if counterpart else None,
        counterpart_business_name=counterpart.business_name if counterpart else None,
        counterpart_phone=counterpart.phone if reveal else None,
        cancellation_reason=match.cancellation_reason,
        cancelled_by_id=match.cancelled_by_id,
        late_cancellation=bool(match.late_cancellation),
        attendance_contest_deadline=attendance_contest_deadline(match, db),
        checked_in_at=match.checked_in_at, checked_out_at=match.checked_out_at,
        checkin_lat=match.checkin_lat if match.checkin_location_consent else None,
        checkin_lng=match.checkin_lng if match.checkin_location_consent else None,
        unread_count=(unread if unread is not None
                      else unread_count_for_match(db, match.id, viewer.id) if viewer else 0),
        created_at=match.created_at,
    )


def unread_counts_map(db: Session, match_ids, user_id: str) -> dict[str, int]:
    """Bulk unread counts per match in 1 aggregate query (G11)."""
    ids = list(dict.fromkeys(match_ids))
    out = {mid: 0 for mid in ids}
    if not ids:
        return out
    for mid, count in db.execute(
        select(Message.match_id, func.count(Message.id))
        .where(Message.match_id.in_(ids), Message.sender_id != user_id,
               Message.read_at.is_(None))
        .group_by(Message.match_id)
    ):
        out[mid] = int(count)
    return out


def worker_conflict(db: Session, worker_id: str, shift: Shift,
                    exclude_match_id: str | None = None) -> Match | None:
    """Worker pehle se kisi overlapping shift par matched/confirmed hai to woh match return karo.

    Overlap = same date aur time ranges takrate hain. Accept par ye BLOCK karta hai
    (warn nahi) taaki worker ek hi time par do jagah confirm na ho jaye.
    """
    stmt = (
        select(Match).join(Shift, Match.shift_id == Shift.id).where(
            Match.worker_id == worker_id,
            Match.status.in_([MatchStatus.matched, MatchStatus.confirmed]),
            Shift.date == shift.date,
            Shift.start_time < shift.end_time,
            Shift.end_time > shift.start_time,
        )
    )
    if exclude_match_id:
        stmt = stmt.where(Match.id != exclude_match_id)
    return db.scalar(stmt)


def expire_stale_matches(db: Session, now=None, expiry_hours: int | None = None) -> int:
    """Pending matches expire karo: config hours se purane, ya shift start ho chuki.

    Shift start IST wall-clock hai (GAP-001): 10:00 IST shift 04:30 UTC par
    start hoti hai, 10:00 UTC par nahi. Scheduler: `python -m app.jobs`.
    Idempotent hai — dobara run par 0. Return: kitne expire hue.
    """
    from datetime import timedelta

    now = as_utc(now) if now is not None else now_utc()
    hours = expiry_hours if expiry_hours is not None else settings.match_expiry_hours
    cutoff = now - timedelta(hours=hours)
    expired = 0
    # BH-14: standby matches never expired — workers stayed "standby" for
    # shifts long past. Pending on cancelled/hidden shifts also expire.
    pending = db.scalars(select(Match).where(
        Match.status.in_([MatchStatus.pending_employer,
                          MatchStatus.standby]))).all()
    for match in pending:
        shift_dead = match.shift.status in (ShiftStatus.cancelled,
                                            ShiftStatus.hidden)
        if shift_dead or shift_start_of(match.shift) <= now or (
                match.status == MatchStatus.pending_employer
                and as_utc(match.created_at) <= cutoff):
            match.status = MatchStatus.expired
            match.standby_position = None
            expired += 1
    if expired:
        db.commit()
    return expired


def send_reconfirm_reminders(db: Session, within_days: int = 1, now=None) -> int:
    """Matched (reconfirm baki) workers ko reminder notification bhejo.

    "Aaj/kal" IST calendar se (GAP-001). Scheduler ise roz/periodically call
    kare (`python -m app.jobs`). Ek match par ek hi reminder (dedupe).
    """
    from datetime import timedelta

    from .models import Notification
    from .notify import create_notification

    today = (now.astimezone(now_ist().tzinfo).date() if now is not None
             else today_ist())
    sent = 0
    matches = db.scalars(
        select(Match).join(Shift, Match.shift_id == Shift.id).where(
            Match.status == MatchStatus.matched,
            Shift.status == ShiftStatus.open,
            Shift.date >= today, Shift.date <= today + timedelta(days=within_days),
        )
    ).all()
    for match in matches:
        # BH-14: no reminder once the shift has ended (same-day late run).
        if is_shift_over(match.shift):
            continue
        already = db.scalar(select(func.count(Notification.id)).where(
            Notification.user_id == match.worker_id,
            Notification.type == "reconfirm_reminder",
            Notification.data["match_id"].as_string() == match.id,
        )) or 0
        if already:
            continue
        notif = create_notification(
            db, match.worker_id, "reconfirm_reminder",
            "Shift confirm karo",
            f"'{match.shift.title}' {match.shift.date} ko hai — reconfirm karke seat pakki karo.",
            {"match_id": match.id, "shift_id": match.shift_id},
        )
        if notif is not None:  # BH-14: pref-off skip is not "sent"
            sent += 1
    if sent:
        db.commit()
    return sent


# ---------------------------------------------------------------- standby (GAP-003)
def renumber_standby(db: Session, shift_id: str) -> list[Match]:
    """Standby positions hamesha dense 1..n, purane order me (position, phir
    created_at). Reject/cancel/promote ke baad har baar call karo — decrement
    wala purana tareeka gaps/duplicates chhodta tha."""
    rows = db.scalars(select(Match).where(
        Match.shift_id == shift_id, Match.status == MatchStatus.standby)
        .order_by(Match.standby_position.asc().nulls_last(),
                  Match.created_at.asc())).all()
    for i, row in enumerate(rows, start=1):
        row.standby_position = i
    db.flush()
    return rows


def promote_standby(db: Session, shift_id: str) -> Match | None:
    """Ek slot khaali hua: pehle ELIGIBLE standby worker ko matched karo.

    Accept wale hi guards (GAP-003): shift open + khatm nahi hui, worker
    suspended/deleted nahi, overlapping matched/confirmed shift nahi.
    Conflicted/ineligible worker SKIP hota hai — standby me apni position par
    rehta hai, use notification jaati hai, agla eligible promote hota hai.
    Caller commit karega.
    """
    from .notify import create_notification

    shift = db.get(Shift, shift_id)
    if shift is None:
        return None
    if shift.status != ShiftStatus.open or is_shift_over(shift):
        renumber_standby(db, shift_id)
        return None
    filled = db.scalar(select(func.count(Match.id)).where(
        Match.shift_id == shift_id,
        Match.status.in_([MatchStatus.matched, MatchStatus.confirmed,
                          MatchStatus.attended]))) or 0  # BH-04
    if filled >= shift.slots:
        renumber_standby(db, shift_id)
        return None
    promoted = None
    for cand in renumber_standby(db, shift_id):
        worker = cand.worker
        reason = None
        if worker is None or worker.deleted_at is not None:
            reason = "account_deleted"
        elif worker.is_suspended:
            reason = "account_suspended"
        elif worker_conflict(db, cand.worker_id, shift, exclude_match_id=cand.id):
            reason = "overlapping_shift"
        else:
            from .safety import is_blocked_pair
            if is_blocked_pair(db, cand.worker_id, cand.employer_id):
                reason = "blocked"
        if reason is not None:
            # BH-27: don't re-notify the same skip on every promotion attempt.
            from .models import Notification as _Notif
            already = db.scalar(select(func.count(_Notif.id)).where(
                _Notif.user_id == cand.worker_id,
                _Notif.type == "standby_skipped",
                _Notif.data["match_id"].as_string() == cand.id)) or 0
            if already:
                continue
            create_notification(
                db, cand.worker_id, "standby_skipped",
                "Standby par hi ho",
                f"'{shift.title}' ke liye seat khaali hui par tumhari doosri "
                "confirmed shift se takraav hai, isliye agle worker ko di gayi. "
                "Tum standby list me bane hue ho.",
                {"match_id": cand.id, "shift_id": shift_id, "reason": reason},
            )
            continue
        cand.status = MatchStatus.matched
        cand.standby_position = None
        db.flush()
        create_notification(
            db, cand.worker_id, "standby_promoted",
            "Seat mil gayi!",
            f"Standby se confirm hue: '{shift.title}' ({shift.date}).",
            {"match_id": cand.id, "shift_id": shift_id},
        )
        promoted = cand
        break
    renumber_standby(db, shift_id)
    return promoted


# ---------------------------------------------------------------- cancellation (GAP-005)
def is_late_cancellation(shift, was_booked: bool, now=None) -> bool:
    """Late = matched/confirmed booking shift start se config hours ke andar
    (ya start ke baad, khatm hone se pehle) cancel hui. Pending/standby
    cancel late nahi maana jaata — booking bani hi nahi thi."""
    if not was_booked:
        return False
    return hours_until_start(shift, now) < settings.late_cancel_hours


def record_cancellation(db: Session, match: Match, cancelled_by: User,
                        reason, note: str | None, *, count_reliability: bool = True) -> bool:
    """Match par cancellation record + canceller ke reliability counters.
    Return: late tha ya nahi. Caller status set + notify + commit karega."""
    was_booked = match.status in (MatchStatus.matched, MatchStatus.confirmed)
    late = is_late_cancellation(match.shift, was_booked)
    match.cancelled_by_id = cancelled_by.id
    match.cancellation_reason = reason
    match.cancellation_note = note
    match.cancelled_at = now_utc()
    match.late_cancellation = late
    if count_reliability and was_booked:
        cancelled_by.cancellation_count = (cancelled_by.cancellation_count or 0) + 1
        if late:
            cancelled_by.late_cancellation_count = \
                (cancelled_by.late_cancellation_count or 0) + 1
    return late


# ---------------------------------------------------------------- invoices/fees (GAP-004/006)
GST_RATE_PERCENT = 18


def recompute_invoice_amounts(db: Session, invoice: Invoice) -> None:
    """Invoice amount + GST breakup dobara gino (Phase 9).

    amount_inr = owed fees ka total (taxable platform fee). Employer ka
    GSTIN hai to 18% GST (round to nearest rupee) judta hai aur
    total_amount_inr payable banta hai. GSTIN snapshot invoice par rehta
    hai. NOTE: GST treatment CA review ke bina final nahi — docs dekho.
    Payment-initiated (frozen) invoice par call mat karo.
    """
    invoice.amount_inr = int(db.scalar(select(
        func.coalesce(func.sum(Fee.amount_inr), 0)).where(
        Fee.invoice_id == invoice.id, Fee.status == FeeStatus.owed)) or 0)
    employer = db.get(User, invoice.employer_id)
    invoice.gstin = employer.gstin if employer else None
    if invoice.gstin:
        invoice.gst_rate_percent = GST_RATE_PERCENT
        # BH-09: commercial half-up rounding. Python round() is banker's:
        # 225*18% = 40.5 -> 40 (1 rupee GST short). Decimal quantize instead.
        from decimal import ROUND_HALF_UP, Decimal
        invoice.gst_amount_inr = int(
            (Decimal(invoice.amount_inr * GST_RATE_PERCENT) / Decimal(100))
            .quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    else:
        invoice.gst_rate_percent = 0
        invoice.gst_amount_inr = 0
    invoice.total_amount_inr = invoice.amount_inr + invoice.gst_amount_inr
    db.flush()


def invoice_payable_inr(invoice: Invoice) -> int:
    """Payable total; purani rows (total 0) par fee amount hi payable hai."""
    return invoice.total_amount_inr or invoice.amount_inr


def group_loose_fees_into_invoice(db: Session, employer_id: str) -> Invoice | None:
    """Owed, bina-invoice fees ko invoice me group karo (caller commit karega).

    Amount-freeze rule (GAP-004): sirf UNPAID (payment initiate nahi hua)
    invoice me nayi fees jud sakti hain. Pending/failed invoice ka amount
    frozen hai — nayi fees NAYE unpaid invoice me jaati hain. Held/waived/
    paid fees kabhi invoice me nahi jaati (GAP-006).
    """
    loose = db.scalars(select(Fee).where(
        Fee.employer_id == employer_id, Fee.status == FeeStatus.owed,
        Fee.invoice_id.is_(None))).all()
    invoice = db.scalar(select(Invoice).where(
        Invoice.employer_id == employer_id,
        Invoice.status == InvoiceStatus.unpaid,
        Invoice.payment_initiated_at.is_(None))
        .order_by(Invoice.created_at.desc()))
    if not loose:
        if invoice is not None:
            # GSTIN baad me add hua ho to unpaid invoice ka breakup refresh
            recompute_invoice_amounts(db, invoice)
        return invoice
    if invoice is None:
        invoice = Invoice(employer_id=employer_id, amount_inr=0, currency="INR")
        db.add(invoice)
        db.flush()
    for fee in loose:
        fee.invoice_id = invoice.id
    db.flush()
    recompute_invoice_amounts(db, invoice)
    return invoice


def detach_fee_from_invoice(db: Session, fee: Fee) -> None:
    """Fee hold/waive par use invoice se alag karo bina frozen amount tode:

    - unpaid invoice: fee hat ti hai, amount dobara gina jaata hai; khaali
      invoice delete ho jaata hai (payment kabhi initiate nahi hua tha).
    - pending/failed invoice: amount frozen hai, isliye poora invoice VOID
      ho jaata hai aur baaki owed fees loose ho jaati hain (naye invoice me
      group hongi). Purane order par webhook aaye to void invoice par
      terminal-guard lagega.
    - paid/refund invoice: paisa aa chuka hai; fee invoice se judi rehti hai
      (hold/waive ka matlab refund-owed, audit me record hota hai).
    Caller commit karega.
    """
    if fee.invoice_id is None:
        return
    invoice = db.get(Invoice, fee.invoice_id)
    if invoice is None:
        fee.invoice_id = None
        return
    if invoice.status == InvoiceStatus.unpaid:
        fee.invoice_id = None
        db.flush()
        remaining = db.scalars(select(Fee).where(
            Fee.invoice_id == invoice.id)).all()
        if not remaining:
            db.delete(invoice)
        else:
            recompute_invoice_amounts(db, invoice)
        db.flush()
    elif invoice.status in (InvoiceStatus.pending, InvoiceStatus.failed):
        for other in db.scalars(select(Fee).where(Fee.invoice_id == invoice.id)):
            other.invoice_id = None
        invoice.status = InvoiceStatus.void
        db.flush()
    # paid/refund states: kuch nahi — paisa settle ho chuka hai


def hold_fee(db: Session, fee: Fee) -> None:
    """Attendance contest par fee hold (GAP-006): collectible nahi rahegi.
    Paid fee bhi held hoti hai (refund-owed ka signal), par invoice se judi
    rehti hai taaki release par wapas paid ho, dobara charge na ho."""
    if fee.status in (FeeStatus.owed, FeeStatus.paid):
        detach_fee_from_invoice(db, fee)
        fee.status = FeeStatus.held
        db.flush()


def release_fee(db: Session, fee: Fee) -> None:
    """Contest employer ke haq me resolve hua: fee wapas owed + invoice group."""
    if fee.status == FeeStatus.held:
        invoice = db.get(Invoice, fee.invoice_id) if fee.invoice_id else None
        if invoice is not None and invoice.status in (
                InvoiceStatus.paid, InvoiceStatus.refund_requested,
                InvoiceStatus.refund_approved):
            fee.status = FeeStatus.paid  # paisa pehle hi aa chuka tha
            db.flush()
            return
        fee.status = FeeStatus.owed
        fee.invoice_id = None
        db.flush()
        group_loose_fees_into_invoice(db, fee.employer_id)
