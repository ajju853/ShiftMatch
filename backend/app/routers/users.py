"""Profile, availability, photo upload, account deletion (Play Store requirement)."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..deps import (get_current_user, get_current_user_allow_suspended,
                    require_role)
from ..models import (CancellationReason, DeviceToken, Dispute, Fee, Invoice,
                      Match, MatchStatus, Message, Notification,
                      NotificationPreference, OtpCode, Rating, RefreshToken,
                      Role, User, UserBlock, UserReport, WorkerAvailability)
from ..notify import create_notification
from ..services import promote_standby, record_cancellation, renumber_standby
from ..errors import PROVIDER_UNAVAILABLE, VALIDATION_ERROR, ApiException
from ..locking import booking_serialized
from ..ratelimit import check_rate_limit
from ..schemas import (AvailabilityIn, AvailabilityWindow, ProfilePatch,
                       SimpleMessageOut, UserOut)
from ..services import to_user_out
from ..storage import ALLOWED_TYPES, get_storage, strip_image_metadata

router = APIRouter(tags=["users"])
settings = get_settings()


@router.get("/me", response_model=UserOut)
def get_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return to_user_out(db, user)


WORKER_FIELDS = {"skills", "languages", "expected_day_rate_inr"}
BUSINESS_FIELDS = {"business_name", "business_type", "gstin"}


@router.patch("/me", response_model=UserOut)
def patch_me(body: ProfilePatch, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Role-scoped patch (G8): cross-role fields are rejected 422, not ignored.
    photo_url is not patchable at all (unknown field -> 422); use POST /me/photo."""
    updates = body.model_dump(exclude_unset=True)
    forbidden = set()
    if user.role != Role.worker:
        forbidden |= WORKER_FIELDS & updates.keys()
    if user.role != Role.employer:
        forbidden |= BUSINESS_FIELDS & updates.keys()
    if forbidden:
        raise ApiException(
            422, VALIDATION_ERROR,
            f"Fields not allowed for {user.role.value} profile: "
            + ", ".join(sorted(forbidden)),
            details={"fields": sorted(forbidden)})
    for field, value in updates.items():
        setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return to_user_out(db, user)


@router.get("/me/availability", response_model=list[AvailabilityWindow])
def get_availability(worker: User = Depends(require_role(Role.worker)),
                     db: Session = Depends(get_db)):
    rows = db.scalars(select(WorkerAvailability).where(
        WorkerAvailability.worker_id == worker.id)
        .order_by(WorkerAvailability.weekday, WorkerAvailability.date,
                          WorkerAvailability.start_time, WorkerAvailability.id)).all()
    return [AvailabilityWindow(weekday=r.weekday, date=r.date,
                               start_time=r.start_time, end_time=r.end_time) for r in rows]


@router.put("/me/availability", response_model=list[AvailabilityWindow])
def put_availability(body: AvailabilityIn, worker: User = Depends(require_role(Role.worker)),
                     db: Session = Depends(get_db)):
    """Poori availability replace karo (purani windows hat jaati hain)."""
    # BH-18: duplicate/overlapping windows and past specific dates.
    from ..timeutil import today_ist as _today
    seen = []
    for w in body.windows:
        if w.date is not None and w.date < _today():
            raise HTTPException(status.HTTP_400_BAD_REQUEST,
                                "Availability date cannot be in the past")
        for other in seen:
            same_day = (w.weekday is not None and w.weekday == other.weekday) or \
                (w.date is not None and w.date == other.date)
            if same_day and w.start_time < other.end_time and \
                    other.start_time < w.end_time:
                raise HTTPException(status.HTTP_400_BAD_REQUEST,
                                    "Availability windows overlap on the same day")
        seen.append(w)
    for w in body.windows:
        if w.end_time <= w.start_time:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "end_time must be after start_time")
        if w.weekday is None and w.date is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST,
                                "Each window needs a weekday (0-6) or a specific date")
        if w.weekday is not None and w.date is not None:
            # Ambiguous window (Phase 11 fuzz): exactly one, never both.
            raise HTTPException(status.HTTP_400_BAD_REQUEST,
                                "Each window needs exactly one of weekday (0-6) or a specific date, not both")
    db.execute(delete(WorkerAvailability).where(WorkerAvailability.worker_id == worker.id))
    for w in body.windows:
        db.add(WorkerAvailability(worker_id=worker.id, weekday=w.weekday, date=w.date,
                                  start_time=w.start_time, end_time=w.end_time))
    db.commit()
    return get_availability(worker=worker, db=db)


@router.post("/me/photo", response_model=UserOut)
async def upload_photo(file: UploadFile = File(...),
                       user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Profile photo: jpg/png/webp, max 2MB. Dev me local disk + /uploads route."""
    check_rate_limit("photo_upload", user.id)
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Photo must be jpg, png or webp")
    data = await file.read(settings.max_photo_bytes + 1)  # bounded (SEC-11)
    if len(data) > settings.max_photo_bytes:
        raise HTTPException(413, "Photo must be 2MB or smaller")
    if not data:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Empty file")
    try:
        # EXIF/XMP/text metadata strip + magic-byte validation (Phase 9)
        data = strip_image_metadata(file.content_type, data)
    except ValueError:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            "Photo content does not match its file type")
    old_photo = user.photo_url
    try:
        user.photo_url = get_storage().save(user.id, file.content_type, data)
    except Exception:
        raise ApiException(status.HTTP_502_BAD_GATEWAY, PROVIDER_UNAVAILABLE,
                           "Photo storage is unavailable; please retry")
    db.commit()
    _delete_local_photo(old_photo)
    db.refresh(user)
    return to_user_out(db, user)


def _delete_local_photo(photo_url: str | None) -> None:
    """Best-effort removal of a replaced/deleted local photo (SEC-14).
    Basename only -- a stored URL can never traverse out of upload_dir.
    S3 objects: lifecycle rule / manual purge (documented in audit)."""
    if not photo_url or not photo_url.startswith("/uploads/"):
        return
    from pathlib import Path
    name = Path(photo_url).name
    try:
        (Path(settings.upload_dir) / name).unlink(missing_ok=True)
    except OSError:
        pass


@router.get("/me/export")
def export_me(user: User = Depends(get_current_user_allow_suspended),
              db: Session = Depends(get_db)):
    """DPDP access/export (SEC-14): everything held about the caller,
    minus secrets (no token/OTP hashes, no device tokens, no counterpart
    phone beyond what the match DTO already reveals post-accept)."""
    check_rate_limit("data_export", user.id)
    matches = db.scalars(select(Match).where(
        (Match.worker_id == user.id) | (Match.employer_id == user.id))).all()
    match_ids = [m.id for m in matches]
    def rows(stmt):
        return db.scalars(stmt).all()
    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "consent": {"version": user.consent_version,
                    "at": user.consent_at.isoformat() if user.consent_at else None},
        "profile": to_user_out(db, user).model_dump(mode="json"),
        "availability": [
            {"weekday": r.weekday, "date": str(r.date) if r.date else None,
             "start_time": str(r.start_time), "end_time": str(r.end_time)}
            for r in rows(select(WorkerAvailability).where(
                WorkerAvailability.worker_id == user.id))],
        "matches": [
            {"id": m.id, "shift_id": m.shift_id, "status": m.status.value,
             "role_in_match": "worker" if m.worker_id == user.id else "employer",
             "checked_in_at": m.checked_in_at.isoformat() if m.checked_in_at else None,
             "created_at": m.created_at.isoformat()} for m in matches],
        "messages": [
            {"id": m.id, "match_id": m.match_id, "sender_id": m.sender_id,
             "body": m.body, "created_at": m.created_at.isoformat()}
            for m in (rows(select(Message).where(Message.match_id.in_(match_ids))
                           .order_by(Message.created_at, Message.id)) if match_ids else [])],
        "notifications": [
            {"type": n.type, "title": n.title, "body": n.body,
             "created_at": n.created_at.isoformat()}
            for n in rows(select(Notification).where(
                Notification.user_id == user.id))],
        "disputes_filed": [
            {"id": d.id, "subject": d.subject, "description": d.description,
             "status": d.status.value, "resolution": d.resolution}
            for d in rows(select(Dispute).where(Dispute.reporter_id == user.id))],
        "reports_filed": [
            {"id": r.id, "reason": r.reason.value, "description": r.description,
             "status": r.status.value}
            for r in rows(select(UserReport).where(UserReport.reporter_id == user.id))],
        "ratings_given": [
            {"match_id": r.match_id, "stars": r.stars, "comment": r.comment}
            for r in rows(select(Rating).where(Rating.rater_id == user.id))],
        # BH-30: DPDP export omitted data held ABOUT the user.
        "ratings_received": [
            {"match_id": r.match_id, "stars": r.stars, "comment": r.comment}
            for r in rows(select(Rating).where(Rating.ratee_id == user.id))],
        "reports_against_me": [
            {"id": r.id, "reason": r.reason.value, "status": r.status.value}
            for r in rows(select(UserReport).where(
                UserReport.reported_id == user.id))],
        "blocks": [
            {"blocked_user_id": b.blocked_id}
            for b in rows(select(UserBlock).where(
                UserBlock.blocker_id == user.id))],
        "fees": [
            {"id": f.id, "match_id": f.match_id, "amount_inr": f.amount_inr,
             "status": f.status.value}
            for f in rows(select(Fee).where(Fee.employer_id == user.id))],
        "invoices": [
            {"id": i.id, "amount_inr": i.amount_inr, "status": i.status.value,
             "gstin": i.gstin}
            for i in rows(select(Invoice).where(Invoice.employer_id == user.id))],
        "devices": [
            {"platform": d.platform, "token_last4": d.token[-4:]}
            for d in rows(select(DeviceToken).where(DeviceToken.user_id == user.id))],
        "retention_note": ("Fee/invoice/audit records and counterpart chat "
                           "history are retained after deletion for tax, "
                           "fraud and dispute purposes; identity fields are "
                           "anonymised. See docs/security/SECURITY_AUDIT_REPORT.md."),
    }


@router.delete("/me", response_model=SimpleMessageOut)
@booking_serialized
def delete_me(user: User = Depends(get_current_user_allow_suspended), db: Session = Depends(get_db)):
    """Account deletion: PII anonymize, future matches cancel, saare tokens revoke.

    Row rehti hai (fee/rating history ka hisaab na toote) par pehchan mit jaati hai.
    """
    old_phone = user.phone
    _delete_local_photo(user.photo_url)
    user.name = None
    user.photo_url = None
    user.city = None
    user.area = None
    user.skills = []
    user.languages = []
    user.expected_day_rate_inr = None
    user.business_name = None
    user.business_type = None
    user.gstin = None
    # Phone bhi PII hai: id-based anonymous marker (unique, 15 char ke andar)
    user.phone = "d" + user.id.replace("-", "")[:14]
    user.deleted_at = datetime.now(timezone.utc)
    column = Match.worker_id if user.role == Role.worker else Match.employer_id
    promote_shifts = []
    for match in db.scalars(select(Match).where(
        column == user.id,
        Match.status.in_([MatchStatus.pending_employer, MatchStatus.matched,
                           MatchStatus.confirmed, MatchStatus.standby]),
    )).all():
        was_active = match.status in (MatchStatus.matched, MatchStatus.confirmed)
        was_standby = match.status == MatchStatus.standby
        record_cancellation(db, match, user, CancellationReason.other,
                            "account_deleted", count_reliability=False)
        match.status = MatchStatus.cancelled
        match.standby_position = None
        db.flush()
        # Counterpart ko hamesha khabar (GAP-005), chahe account delete ho
        counterpart_id = (match.employer_id if user.id == match.worker_id
                          else match.worker_id)
        create_notification(
            db, counterpart_id, "match_cancelled", "Booking cancel ho gayi",
            f"'{match.shift.title}' ({match.shift.date}) ki booking cancel ho "
            "gayi kyunki doosri party ne account delete kar diya.",
            {"match_id": match.id, "shift_id": match.shift_id,
             "reason": "other", "note": "account_deleted",
             "cancelled_by": user.role.value}, force=True)
        if was_standby:
            renumber_standby(db, match.shift_id)
        if was_active and user.role == Role.worker:
            promote_shifts.append(match.shift_id)
    for shift_id in promote_shifts:
        promote_standby(db, shift_id)
    # BH-02: a deleted employer's open/paused shifts stayed in the worker
    # feed and remained swipeable. Cancel them (matches already cancelled
    # + notified above).
    if user.role == Role.employer:
        from ..models import Shift, ShiftStatus
        for shift in db.scalars(select(Shift).where(
                Shift.employer_id == user.id,
                Shift.status.in_([ShiftStatus.open, ShiftStatus.paused]))):
            shift.status = ShiftStatus.cancelled
            shift.cancelled_by_id = user.id
            shift.cancellation_reason = CancellationReason.other
            shift.cancellation_note = "account_deleted"
            shift.cancelled_at = datetime.now(timezone.utc)
    db.execute(update(RefreshToken).where(RefreshToken.user_id == user.id).values(revoked=True))
    db.execute(delete(WorkerAvailability).where(WorkerAvailability.worker_id == user.id))
    db.execute(delete(DeviceToken).where(DeviceToken.user_id == user.id))
    # SEC-14 erasure scrub: notifications/prefs/OTP rows/blocks go;
    # check-in coordinates and authored rating comments are cleared.
    # Chat messages, disputes/reports, fees/invoices and audit logs are
    # retained as counterpart/tax/fraud evidence (documented retention).
    db.execute(delete(Notification).where(Notification.user_id == user.id))
    db.execute(delete(NotificationPreference).where(
        NotificationPreference.user_id == user.id))
    db.execute(delete(OtpCode).where(OtpCode.phone == old_phone))
    db.execute(delete(UserBlock).where(
        (UserBlock.blocker_id == user.id) | (UserBlock.blocked_id == user.id)))
    db.execute(update(Rating).where(Rating.rater_id == user.id)
               .values(comment=None))
    db.execute(update(Match).where(Match.worker_id == user.id).values(
        checkin_lat=None, checkin_lng=None, checkin_location_consent=False))
    db.execute(update(Match).where(Match.cancelled_by_id == user.id)
               .values(cancellation_note=None))
    user.token_version = (user.token_version or 0) + 1
    user.consent_version = None
    user.consent_at = None
    db.commit()
    return {"message": "Account deleted"}
