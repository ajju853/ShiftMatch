"""Admin APIs. Har action audit log me likhta hai. Sirf role=admin."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..deps import require_admin
from ..config import get_settings
from ..errors import (CANCELLATION_REASON_REQUIRED, FEE_NOT_WAIVABLE,
                      PROVIDER_UNAVAILABLE,
                      VALIDATION_ERROR, ApiException)
from sqlalchemy import update as sa_update

from ..models import (AuditLog, CancellationReason, DeviceToken,
                      DeviceTokenHistory, Dispute,
                      DisputeStatus, Fee, FeeStatus, Invoice, InvoiceStatus,
                      Match, MatchStatus, OtpCode, PlatformConfig, ReportStatus,
                      RefreshToken, Role, Shift, ShiftStatus, Swipe, SwipeAction, User,
                      UserReport)
from ..platform_config import all_config, fee_per_filled_shift, validate_config_value
from ..locking import booking_serialized
from ..notify import create_notification
from ..schemas import (AdminMetricsOut, AdminUserOut, AuditLogOut, DisputeOut,
                       DisputeResolveIn, FeeOut, FeeWaiveIn, FraudRiskOut,
                       FraudSignalOut, InvoiceOut, ModerateShiftIn,
                       PlatformConfigIn, PlatformConfigOut, ReportOut,
                       ReportResolveIn, ShiftOut)
from ..services import (detach_fee_from_invoice,
                        group_loose_fees_into_invoice, is_late_cancellation,
                        record_cancellation, release_fee, to_shift_out,
                        to_shift_outs, to_user_out, user_stats_map, write_audit)
from ..timeutil import now_utc

settings = get_settings()
from .disputes import to_dispute_out

router = APIRouter(prefix="/admin", tags=["admin"])


def _count(db: Session, stmt) -> int:
    return int(db.scalar(stmt) or 0)


def _rate(num: int, den: int) -> float:
    return round(num / den, 4) if den else 0.0


@router.get("/metrics", response_model=AdminMetricsOut)
def metrics(include_seed: bool = False,
            admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Sab numbers DB se live count hote hain, koi hardcoded nahi.

    Seed data default me EXCLUDED hai (GAP-024): fictional seed users/shifts
    asli metrics pollute nahi karte. Demo dekhna ho to ?include_seed=true.
    """
    seed_users = select(User.id).where(User.is_seed.is_(True))
    seed_shifts = select(Shift.id).where(
        (Shift.seed_key.is_not(None)) | (Shift.employer_id.in_(seed_users)))

    def user_ok(col):
        return [] if include_seed else [col.not_in(seed_users)]

    def shift_ok(col):
        return [] if include_seed else [col.not_in(seed_shifts)]

    total_users = _count(db, select(func.count(User.id)).where(
        User.deleted_at.is_(None), *user_ok(User.id)))
    workers = _count(db, select(func.count(User.id)).where(
        User.role == Role.worker, User.deleted_at.is_(None), *user_ok(User.id)))
    employers = _count(db, select(func.count(User.id)).where(
        User.role == Role.employer, User.deleted_at.is_(None), *user_ok(User.id)))
    # Active = kam se kam ek swipe (worker) / ek shift (employer)
    active_workers = _count(db, select(func.count(func.distinct(Swipe.worker_id)))
                            .where(*user_ok(Swipe.worker_id),
                                   *shift_ok(Swipe.shift_id)))
    active_employers = _count(db, select(func.count(func.distinct(Shift.employer_id)))
                              .where(*user_ok(Shift.employer_id),
                                     *shift_ok(Shift.id)))
    published_shifts = _count(db, select(func.count(Shift.id)).where(
        Shift.status == ShiftStatus.open, *shift_ok(Shift.id),
        *user_ok(Shift.employer_id)))
    total_shifts = _count(db, select(func.count(Shift.id)).where(
        *shift_ok(Shift.id), *user_ok(Shift.employer_id)))
    applications = _count(db, select(func.count(Swipe.id)).where(
        Swipe.action.in_([SwipeAction.like, SwipeAction.super_like]),
        *user_ok(Swipe.worker_id), *shift_ok(Swipe.shift_id)))

    def match_count(*statuses):
        stmt = select(func.count(Match.id)).where(
            *user_ok(Match.worker_id), *user_ok(Match.employer_id),
            *shift_ok(Match.shift_id))
        if statuses:
            stmt = stmt.where(Match.status.in_(list(statuses)))
        return _count(db, stmt)

    total_matches = match_count()
    accepted = match_count(MatchStatus.matched, MatchStatus.confirmed,
                           MatchStatus.attended, MatchStatus.no_show,
                           MatchStatus.standby)
    booked = match_count(MatchStatus.confirmed, MatchStatus.attended,
                         MatchStatus.no_show)
    cancelled = match_count(MatchStatus.cancelled)
    attended = match_count(MatchStatus.attended)
    no_show = match_count(MatchStatus.no_show)

    def fee_sum(*statuses):
        stmt = select(func.coalesce(func.sum(Fee.amount_inr), 0)).where(
            *user_ok(Fee.employer_id), *user_ok(Fee.worker_id),
            *shift_ok(Fee.shift_id))
        if statuses:
            stmt = stmt.where(Fee.status.in_(list(statuses)))
        return int(db.scalar(stmt) or 0)

    fee_total = fee_sum()
    fee_paid = fee_sum(FeeStatus.paid)
    fee_pending = fee_sum(FeeStatus.owed)
    open_disputes = _count(db, select(func.count(Dispute.id)).where(
        Dispute.status == DisputeStatus.open, *user_ok(Dispute.reporter_id)))
    return {
        "total_users": total_users,
        "workers": workers,
        "employers": employers,
        "active_workers": active_workers,
        "active_employers": active_employers,
        "published_shifts": published_shifts,
        "total_shifts": total_shifts,
        "applications": applications,
        "total_matches": total_matches,
        # applications me se kitne accept hue
        "match_conversion": _rate(accepted, applications),
        # accept hue me se kitne confirm/book hue
        "booking_conversion": _rate(booked, accepted),
        "cancellation_rate": _rate(cancelled, total_matches),
        # attendance outcome wale me se kitne pure hue
        "completion_rate": _rate(attended, attended + no_show),
        "attended": attended,
        "no_show": no_show,
        "cancelled_matches": cancelled,
        "fee_revenue_total_inr": fee_total,
        "fee_revenue_paid_inr": fee_paid,
        "fee_revenue_pending_inr": fee_pending,
        "open_disputes": open_disputes,
    }


@router.get("/users", response_model=list[AdminUserOut])
def list_users(response: Response, role: Role | None = None, search: str | None = None,
               limit: int = Query(default=50, ge=1, le=100),
               offset: int = Query(default=0, ge=0, le=1_000_000),
               admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    stmt = select(User)
    if role:
        stmt = stmt.where(User.role == role)
    if search:
        escaped = (search.replace("\\", "\\\\")
                   .replace("%", "\\%").replace("_", "\\_"))
        like = f"%{escaped}%"
        stmt = stmt.where(or_(User.name.ilike(like, escape="\\"),
                              User.phone.ilike(like, escape="\\"),
                              User.business_name.ilike(like, escape="\\")))
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    users = db.scalars(stmt.order_by(User.created_at.desc(), User.id.desc()).limit(limit).offset(offset)).all()
    response.headers["X-Total-Count"] = str(total)
    stats = user_stats_map(db, [u.id for u in users])  # bulk, no N+1 (G11)
    return [AdminUserOut(**to_user_out(db, u, stats=stats[u.id]).model_dump(),
                         is_seed=u.is_seed, created_at=u.created_at) for u in users]


def _get_user(db: Session, user_id: str) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    return user


@router.post("/users/{user_id}/suspend", response_model=AdminUserOut)
def suspend_user(user_id: str, admin: User = Depends(require_admin),
                 db: Session = Depends(get_db)):
    user = _get_user(db, user_id)
    if user.role == Role.admin:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Admin accounts cannot be suspended")
    if user.deleted_at is not None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Deleted accounts cannot be suspended")
    if user.is_suspended:
        # BH-17: idempotent — re-suspend must not bump token_version again.
        return AdminUserOut(**to_user_out(db, user).model_dump(),
                            is_seed=user.is_seed, created_at=user.created_at)
    user.is_suspended = True
    user.suspended_at = datetime.now(timezone.utc)
    # SEC-03: kill every session permanently; unsuspend must not revive
    # pre-suspension access/refresh tokens.
    user.token_version = (user.token_version or 0) + 1
    db.execute(sa_update(RefreshToken).where(
        RefreshToken.user_id == user.id).values(revoked=True))
    write_audit(db, admin, "user.suspend", "user", user.id,
                {"phone_last4": user.phone[-4:]})
    db.commit()
    db.refresh(user)
    return AdminUserOut(**to_user_out(db, user).model_dump(),
                        is_seed=user.is_seed, created_at=user.created_at)


@router.post("/users/{user_id}/unsuspend", response_model=AdminUserOut)
def unsuspend_user(user_id: str, admin: User = Depends(require_admin),
                   db: Session = Depends(get_db)):
    user = _get_user(db, user_id)
    if user.deleted_at is not None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Deleted accounts cannot be unsuspended")
    user.is_suspended = False
    user.suspended_at = None
    write_audit(db, admin, "user.unsuspend", "user", user.id, {"phone_last4": user.phone[-4:]})
    db.commit()
    db.refresh(user)
    return AdminUserOut(**to_user_out(db, user).model_dump(),
                        is_seed=user.is_seed, created_at=user.created_at)


@router.post("/employers/{user_id}/verify", response_model=AdminUserOut)
def verify_employer(user_id: str, admin: User = Depends(require_admin),
                    db: Session = Depends(get_db)):
    user = _get_user(db, user_id)
    if user.role != Role.employer or user.deleted_at is not None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only active employers can be verified")
    user.is_verified = True
    write_audit(db, admin, "employer.verify", "user", user.id,
                {"business_name": user.business_name})
    db.commit()
    db.refresh(user)
    return AdminUserOut(**to_user_out(db, user).model_dump(),
                        is_seed=user.is_seed, created_at=user.created_at)


@router.get("/shifts", response_model=list[ShiftOut])
def list_shifts(response: Response,
                status_filter: ShiftStatus | None = Query(default=None, alias="status"),
                limit: int = Query(default=100, ge=1, le=500),
                offset: int = Query(default=0, ge=0, le=1_000_000),
                admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    stmt = select(Shift)
    if status_filter:
        stmt = stmt.where(Shift.status == status_filter)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    shifts = db.scalars(stmt.options(joinedload(Shift.employer))
                        .order_by(Shift.created_at.desc(), Shift.id.desc())
                        .limit(limit).offset(offset)).all()
    response.headers["X-Total-Count"] = str(total)
    return to_shift_outs(db, shifts, exact_location=True)


@router.post("/shifts/{shift_id}/moderate", response_model=ShiftOut)
@booking_serialized
def moderate_shift(shift_id: str, body: ModerateShiftIn,
                   admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    shift = db.get(Shift, shift_id)
    if shift is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Shift not found")
    if body.action == "cancel":
        # Admin cancel par bhi reason code zaroori (GAP-005)
        if body.cancellation_reason is None:
            raise ApiException(422, CANCELLATION_REASON_REQUIRED,
                               "cancellation_reason is required to cancel a shift")
        if body.cancellation_reason == CancellationReason.other \
                and not (body.reason or "").strip():
            raise ApiException(422, CANCELLATION_REASON_REQUIRED,
                               "A note (reason) is required when "
                               "cancellation_reason is 'other'")
    # SEC-07: moderation must not resurrect terminal shifts (cancelled ->
    # open would re-list a dead shift whose matches are cancelled).
    if body.action == "hide" and shift.status not in (
            ShiftStatus.open, ShiftStatus.paused):
        raise ApiException(status.HTTP_409_CONFLICT, "BOOKING_INVALID_STATE",
                           f"A {shift.status.value} shift cannot be hidden")
    if body.action == "unhide" and shift.status != ShiftStatus.hidden:
        raise ApiException(status.HTTP_409_CONFLICT, "BOOKING_INVALID_STATE",
                           "Only a hidden shift can be unhidden")
    # BH-17: unhiding a past shift resurrects a dead listing; cancelling
    # after attendance would orphan the fee (employer cancel already guards).
    from ..timeutil import is_shift_over as _over, today_ist as _today
    if body.action == "unhide" and (shift.date < _today() or _over(shift)):
        raise ApiException(status.HTTP_409_CONFLICT, "BOOKING_INVALID_STATE",
                           "A past shift cannot be unhidden")
    if body.action == "cancel":
        attended_ct = _count(db, select(func.count(Match.id)).where(
            Match.shift_id == shift.id,
            Match.status.in_([MatchStatus.attended, MatchStatus.no_show])))
        if attended_ct:
            raise ApiException(status.HTTP_409_CONFLICT, "BOOKING_INVALID_STATE",
                               "Attendance already marked; shift cannot be cancelled")
    if body.action == "cancel" and shift.status == ShiftStatus.cancelled:
        raise ApiException(status.HTTP_409_CONFLICT, "BOOKING_INVALID_STATE",
                           "Shift is already cancelled")
    if body.action == "hide":
        shift.status = ShiftStatus.hidden
    elif body.action == "unhide":
        shift.status = ShiftStatus.open
    elif body.action == "cancel":
        affected = db.scalars(select(Match).where(
            Match.shift_id == shift.id,
            Match.status.in_([MatchStatus.pending_employer, MatchStatus.matched,
                               MatchStatus.confirmed, MatchStatus.standby]),
        )).all()
        booked = [m for m in affected
                  if m.status in (MatchStatus.matched, MatchStatus.confirmed)]
        late = is_late_cancellation(shift, bool(booked))
        shift.status = ShiftStatus.cancelled
        shift.cancelled_by_id = admin.id
        shift.cancellation_reason = body.cancellation_reason
        shift.cancellation_note = body.reason
        shift.cancelled_at = now_utc()
        shift.late_cancellation = late
        for match in affected:
            # Platform cancel: kisi ke reliability counter par nahi jaata
            record_cancellation(db, match, admin, body.cancellation_reason,
                                body.reason, count_reliability=False)
            match.status = MatchStatus.cancelled
            match.standby_position = None
            create_notification(
                db, match.worker_id, "shift_cancelled",
                "Shift cancel ho gayi",
                f"'{shift.title}' ({shift.date}) platform ne cancel kar di. "
                f"Reason: {body.cancellation_reason.value}.",
                {"match_id": match.id, "shift_id": shift.id,
                 "reason": body.cancellation_reason.value, "note": body.reason,
                 "late_cancellation": late, "cancelled_by": "admin"},
                force=True)
        create_notification(
            db, shift.employer_id, "shift_cancelled",
            "Shift cancel ho gayi",
            f"Tumhari shift '{shift.title}' ({shift.date}) platform ne cancel "
            f"kar di. Reason: {body.cancellation_reason.value}.",
            {"shift_id": shift.id, "reason": body.cancellation_reason.value,
             "note": body.reason, "late_cancellation": late,
             "cancelled_by": "admin"},
            force=True)
    write_audit(db, admin, f"shift.{body.action}", "shift", shift.id,
                {"reason": body.reason, "title": shift.title,
                 "cancellation_reason": (body.cancellation_reason.value
                                         if body.cancellation_reason else None)})
    db.commit()
    db.refresh(shift)
    return to_shift_out(db, shift, exact_location=True)


@router.get("/disputes", response_model=list[DisputeOut])
def list_disputes(response: Response,
                  status_filter: DisputeStatus | None = Query(default=None, alias="status"),
                  limit: int = Query(default=100, ge=1, le=500),
                  offset: int = Query(default=0, ge=0, le=1_000_000),
                  admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    stmt = select(Dispute)
    if status_filter:
        stmt = stmt.where(Dispute.status == status_filter)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.order_by(Dispute.created_at.desc(), Dispute.id.desc())
                      .limit(limit).offset(offset)).all()
    response.headers["X-Total-Count"] = str(total)
    return [to_dispute_out(d) for d in rows]


@router.post("/disputes/{dispute_id}/resolve", response_model=DisputeOut)
@booking_serialized
def resolve_dispute(dispute_id: str, body: DisputeResolveIn,
                    admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Dispute resolve. Attendance contest (GAP-006) par held fee ka faisla
    bhi yahin hota hai: fee_action=waive_fee -> fee waived; warna (uphold ya
    rejected) fee wapas owed/paid. corrected_attendance se record sudhar
    sakta hai (no_show->attended par fee banti hai, attended->no_show par
    fee waive hoti hai)."""
    dispute = db.get(Dispute, dispute_id)
    if dispute is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Dispute not found")
    if dispute.status != DisputeStatus.open:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Dispute already closed")
    if body.status == DisputeStatus.open:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Resolution status must be resolved or rejected")
    if body.fee_action == "waive_fee" and body.status != DisputeStatus.resolved:
        raise ApiException(422, VALIDATION_ERROR,
                           "fee_action=waive_fee needs status=resolved")
    dispute.status = body.status
    dispute.resolution = body.resolution
    dispute.resolved_by = admin.id
    dispute.resolved_at = datetime.now(timezone.utc)

    fee = db.get(Fee, dispute.fee_id) if dispute.fee_id else None
    match = db.get(Match, dispute.match_id) if dispute.match_id else None
    fee_outcome = None
    if match is not None and body.corrected_attendance is not None \
            and match.status in (MatchStatus.attended, MatchStatus.no_show):
        if body.corrected_attendance and match.status == MatchStatus.no_show:
            match.status = MatchStatus.attended
            if match.contest_deadline_at is None and match.attendance_at is not None:
                from datetime import timedelta as _td
                from ..platform_config import attendance_contest_hours as _ch
                from ..timeutil import as_utc as _as_utc
                match.contest_deadline_at = _as_utc(match.attendance_at) + _td(hours=_ch(db))
            if fee is None:
                fee = Fee(match_id=match.id, shift_id=match.shift_id,
                          employer_id=match.employer_id, worker_id=match.worker_id,
                          amount_inr=fee_per_filled_shift(db),
                          status=FeeStatus.owed)
                db.add(fee)
                db.flush()
                dispute.fee_id = fee.id
                group_loose_fees_into_invoice(db, match.employer_id)
            fee_outcome = "fee_created_after_correction"
        elif not body.corrected_attendance and match.status == MatchStatus.attended:
            match.status = MatchStatus.no_show
            if fee is not None and fee.status in (FeeStatus.held, FeeStatus.owed):
                detach_fee_from_invoice(db, fee)
                fee.status = FeeStatus.waived
                group_loose_fees_into_invoice(db, match.employer_id)
                fee_outcome = "fee_waived_after_correction"
    if fee is not None and fee.status == FeeStatus.held:
        if body.fee_action == "waive_fee":
            detach_fee_from_invoice(db, fee)
            fee.status = FeeStatus.waived
            group_loose_fees_into_invoice(db, fee.employer_id)
            fee_outcome = "waived"
        else:
            release_fee(db, fee)
            fee_outcome = fee_outcome or "released"
    write_audit(db, admin, "dispute.resolve", "dispute", dispute.id,
                {"status": body.status.value, "fee_action": body.fee_action,
                 "fee_outcome": fee_outcome,
                 "corrected_attendance": body.corrected_attendance})
    create_notification(db, dispute.reporter_id, "dispute_resolved",
                        "Dispute update", body.resolution,
                        {"dispute_id": dispute.id, "status": body.status.value,
                         "fee_outcome": fee_outcome})
    if fee is not None and fee_outcome in ("waived", "released",
                                           "fee_waived_after_correction"):
        create_notification(
            db, fee.employer_id,
            "fee_waived" if "waived" in fee_outcome else "fee_released",
            "Fee update",
            f"Dispute ke faisle ke baad Rs {fee.amount_inr} fee "
            f"{'maaf ho gayi' if 'waived' in fee_outcome else 'wapas payable hai'}.",
            {"fee_id": fee.id, "dispute_id": dispute.id,
             "amount_inr": fee.amount_inr}, force=True)
    db.commit()
    db.refresh(dispute)
    return to_dispute_out(dispute)


@router.get("/fees", response_model=list[FeeOut])
def list_fees(response: Response,
              status_filter: FeeStatus | None = Query(default=None, alias="status"),
              limit: int = Query(default=100, ge=1, le=500),
              offset: int = Query(default=0, ge=0, le=1_000_000),
              admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    stmt = select(Fee)
    if status_filter:
        stmt = stmt.where(Fee.status == status_filter)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.order_by(Fee.created_at.desc(), Fee.id.desc())
                      .limit(limit).offset(offset)).all()
    response.headers["X-Total-Count"] = str(total)
    return [FeeOut(id=f.id, match_id=f.match_id, shift_id=f.shift_id,
                   worker_id=f.worker_id, amount_inr=f.amount_inr,
                   status=f.status.value, created_at=f.created_at) for f in rows]


@router.post("/fees/{fee_id}/waive", response_model=FeeOut)
@booking_serialized
def waive_fee(fee_id: str, body: FeeWaiveIn,
              admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Admin fee waive (GAP-006): reason zaroori, audit log banta hai,
    employer+worker ko notification. Paid fee waive nahi hoti (refund flow
    use karo) — held-from-paid fee waive ho sakti hai (refund-owed)."""
    fee = db.get(Fee, fee_id)
    if fee is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Fee not found")
    if fee.status == FeeStatus.waived:
        raise ApiException(status.HTTP_409_CONFLICT, FEE_NOT_WAIVABLE,
                           "Fee is already waived")
    if fee.status == FeeStatus.paid:
        raise ApiException(status.HTTP_409_CONFLICT, FEE_NOT_WAIVABLE,
                           "Paid fee cannot be waived; use the invoice refund flow")
    previous = fee.status.value
    detach_fee_from_invoice(db, fee)
    fee.status = FeeStatus.waived
    group_loose_fees_into_invoice(db, fee.employer_id)
    write_audit(db, admin, "fee.waive", "fee", fee.id,
                {"reason": body.reason, "amount_inr": fee.amount_inr,
                 "previous_status": previous, "match_id": fee.match_id,
                 "employer_id": fee.employer_id, "worker_id": fee.worker_id})
    # Employer only: workers never see the platform fee (visibility matrix).
    create_notification(
        db, fee.employer_id, "fee_waived", "Fee maaf ho gayi",
        f"Rs {fee.amount_inr} platform fee admin ne maaf kar di. "
        f"Reason: {body.reason}",
        {"fee_id": fee.id, "match_id": fee.match_id,
         "amount_inr": fee.amount_inr}, force=True)
    db.commit()
    db.refresh(fee)
    return FeeOut(id=fee.id, match_id=fee.match_id, shift_id=fee.shift_id,
                  worker_id=fee.worker_id, amount_inr=fee.amount_inr,
                  status=fee.status.value, created_at=fee.created_at)


@router.get("/audit-logs", response_model=list[AuditLogOut])
def audit_logs(response: Response, limit: int = Query(default=100, ge=1, le=500),
               offset: int = Query(default=0, ge=0, le=1_000_000),
               admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    total = db.scalar(select(func.count(AuditLog.id))) or 0
    rows = db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
                      .limit(limit).offset(offset)).all()
    response.headers["X-Total-Count"] = str(total)
    return [AuditLogOut(id=r.id, admin_id=r.admin_id, action=r.action,
                        target_type=r.target_type, target_id=r.target_id,
                        details=r.details or {}, created_at=r.created_at) for r in rows]


@router.get("/invoices", response_model=list[InvoiceOut])
def list_invoices(response: Response,
                  status_filter: InvoiceStatus | None = Query(default=None, alias="status"),
                  limit: int = Query(default=100, ge=1, le=500),
                  offset: int = Query(default=0, ge=0, le=1_000_000),
                  admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    from .payments import invoices_to_out
    stmt = select(Invoice)
    if status_filter:
        stmt = stmt.where(Invoice.status == status_filter)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.order_by(Invoice.created_at.desc(), Invoice.id.desc())
                      .limit(limit).offset(offset)).all()
    response.headers["X-Total-Count"] = str(total)
    return invoices_to_out(db, rows)


@router.post("/invoices/{invoice_id}/refund/approve", response_model=InvoiceOut)
@booking_serialized
def approve_refund(invoice_id: str, admin: User = Depends(require_admin),
                   db: Session = Depends(get_db)):
    """Refund state machine: refund_requested -> refund_approved -> (process) refunded."""
    from .payments import invoice_to_out
    invoice = db.get(Invoice, invoice_id)
    if invoice is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Invoice not found")
    if invoice.status != InvoiceStatus.refund_requested:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            f"Cannot approve refund in state {invoice.status.value}")
    invoice.status = InvoiceStatus.refund_approved
    write_audit(db, admin, "invoice.refund_approve", "invoice", invoice.id,
                {"amount_inr": invoice.amount_inr})
    db.commit()
    db.refresh(invoice)
    return invoice_to_out(db, invoice)


@router.post("/invoices/{invoice_id}/refund/process", response_model=InvoiceOut)
@booking_serialized
def process_refund(invoice_id: str, admin: User = Depends(require_admin),
                   db: Session = Depends(get_db)):
    """Approved refund ko sandbox provider se process karo -> refunded, fees wapas owed."""
    from ..models import Fee as FeeModel, Payment, PaymentStatus
    from ..payments import get_payment_provider
    from .payments import invoice_to_out
    invoice = db.get(Invoice, invoice_id)
    if invoice is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Invoice not found")
    if invoice.status != InvoiceStatus.refund_approved:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            f"Cannot process refund in state {invoice.status.value}")
    payment = db.scalar(select(Payment).where(
        Payment.invoice_id == invoice.id, Payment.status == PaymentStatus.paid)
        .order_by(Payment.created_at.desc(), Payment.id.desc()))
    # BH-24: refund the payable total (fee + GST), not just taxable amount.
    from ..services import invoice_payable_inr
    refund_amount = invoice_payable_inr(invoice)
    try:
        result = get_payment_provider().refund(
            payment.provider_payment_id if payment else None,
            refund_amount)
    except Exception:
        # Provider down: invoice stays refund_approved for retry (502).
        raise ApiException(status.HTTP_502_BAD_GATEWAY, PROVIDER_UNAVAILABLE,
                           "Payment provider is unavailable; please retry")
    invoice.status = InvoiceStatus.refunded
    if payment:
        payment.status = PaymentStatus.refunded
        payment.raw = {**(payment.raw or {}), "refund": result}
    for fee in db.scalars(select(FeeModel).where(FeeModel.invoice_id == invoice.id)):
        # BH-24: only paid fees become owed again; waived/held fees must not
        # be resurrected into collectible debt by a refund.
        if fee.status == FeeStatus.paid:
            fee.status = FeeStatus.owed
            fee.invoice_id = None
    write_audit(db, admin, "invoice.refund_process", "invoice", invoice.id,
                {"amount_inr": refund_amount, "sandbox_refund_id": result["id"]})
    db.commit()
    db.refresh(invoice)
    return invoice_to_out(db, invoice)


# ---------------------------------------------------------------- Phase 9
@router.get("/reports", response_model=list[ReportOut])
def list_reports(response: Response,
                 status_filter: ReportStatus | None = Query(default=None, alias="status"),
                 limit: int = Query(default=100, ge=1, le=500),
                 offset: int = Query(default=0, ge=0, le=1_000_000),
                 admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    from .safety import report_to_out
    stmt = select(UserReport)
    if status_filter:
        stmt = stmt.where(UserReport.status == status_filter)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.order_by(UserReport.created_at.desc(), UserReport.id.desc())
                      .limit(limit).offset(offset)).all()
    response.headers["X-Total-Count"] = str(total)
    return [report_to_out(r) for r in rows]


@router.post("/reports/{report_id}/resolve", response_model=ReportOut)
@booking_serialized
def resolve_report(report_id: str, body: ReportResolveIn,
                   admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    from .safety import report_to_out
    report = db.get(UserReport, report_id)
    if report is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Report not found")
    if body.status == ReportStatus.open:
        raise ApiException(422, VALIDATION_ERROR,
                           "Resolution status must be reviewed, dismissed or actioned")
    if report.status != ReportStatus.open:
        raise ApiException(status.HTTP_409_CONFLICT, "BOOKING_INVALID_STATE",
                           "Report is already closed")
    report.status = body.status
    report.resolution = body.resolution or None
    report.resolved_by = admin.id
    report.resolved_at = datetime.now(timezone.utc)
    write_audit(db, admin, "report.resolve", "user_report", report.id,
                {"status": body.status.value, "reported_id": report.reported_id,
                 "reporter_id": report.reporter_id, "reason": report.reason.value})
    db.commit()
    db.refresh(report)
    return report_to_out(report)


@router.get("/config", response_model=list[PlatformConfigOut])
def get_platform_config(admin: User = Depends(require_admin),
                        db: Session = Depends(get_db)):
    return [PlatformConfigOut(**row) for row in all_config(db)]


@router.put("/config/{key}", response_model=PlatformConfigOut)
def put_platform_config(key: str, body: PlatformConfigIn,
                        admin: User = Depends(require_admin),
                        db: Session = Depends(get_db)):
    """Platform config set karo (Phase 9). Sirf known keys, range-checked;
    fee/contest logic turant naya value padhta hai. Audit log banta hai."""
    try:
        value = validate_config_value(key, body.value)
    except ValueError as exc:
        raise ApiException(422, VALIDATION_ERROR, str(exc))
    row = db.get(PlatformConfig, key)
    previous = row.value if row is not None else None
    if row is None:
        row = PlatformConfig(key=key, value=value, updated_by=admin.id)
        db.add(row)
    else:
        row.value = value
        row.updated_by = admin.id
    write_audit(db, admin, "platform_config.update", "platform_config", key,
                {"previous": previous, "value": value})
    db.commit()
    db.refresh(row)
    return PlatformConfigOut(**next(r for r in all_config(db) if r["key"] == key))


def _mask_phone(phone: str) -> str:
    return phone[:3] + "******" + phone[-2:] if len(phone) > 5 else "***"


@router.get("/fraud-risk", response_model=list[FraudRiskOut])
def fraud_risk_queue(response: Response,
                     limit: int = Query(default=100, ge=1, le=500),
                     admin: User = Depends(require_admin),
                     db: Session = Depends(get_db)):
    """Rule-based fraud risk queue (Phase 9, GAP-012 lite). Signals:
    shared_device (>=2 accounts, same push token), phone_prefix_cluster
    (>=3 accounts sharing +91 + first 5 digits), multiple_reports (>=2
    open reports), high_cancellation (>=3 cancels, >=2 late), high_no_show
    (no-show rate >=50% over >=3 outcomes), otp_abuse (>=10 OTP requests
    for the phone in 24h). Score = weighted sum; review queue only,
    koi auto-action nahi. Rules documented in docs/integrations."""
    from collections import Counter, defaultdict
    from datetime import timedelta

    signals: dict[str, list[FraudSignalOut]] = defaultdict(list)
    scores: Counter = Counter()

    def add(user_id, code, detail, count, weight):
        signals[user_id].append(FraudSignalOut(code=code, detail=detail, count=count))
        scores[user_id] += weight

    # shared device
    token_users: dict[str, set[str]] = defaultdict(set)
    device_count: Counter = Counter()
    for user_id, token in db.execute(select(DeviceToken.user_id, DeviceToken.token)):
        device_count[user_id] += 1
    # Shared-device signal from hashed history (live rows transfer, SEC-09)
    for user_id, token_hash in db.execute(select(
            DeviceTokenHistory.user_id, DeviceTokenHistory.token_hash)):
        token_users[token_hash].add(user_id)
    shared_count: Counter = Counter()
    for users in token_users.values():
        if len(users) >= 2:
            for uid in users:
                shared_count[uid] = max(shared_count[uid], len(users))
    for uid, n in shared_count.items():
        add(uid, "shared_device",
            f"Push device token shared by {n} accounts", n, 40)

    users = db.scalars(select(User).where(User.deleted_at.is_(None))).all()
    by_id = {u.id: u for u in users}

    # phone prefix cluster
    prefix_users: dict[str, list[str]] = defaultdict(list)
    for u in users:
        if u.phone.startswith("+91") and len(u.phone) == 13:
            prefix_users[u.phone[:8]].append(u.id)
    for prefix, ids in prefix_users.items():
        if len(ids) >= 3:
            for uid in ids:
                add(uid, "phone_prefix_cluster",
                    f"{len(ids)} accounts share phone prefix {prefix}*****",
                    len(ids), 15)

    # reports
    report_count: Counter = Counter()
    for (reported_id, count) in db.execute(
            select(UserReport.reported_id, func.count(UserReport.id))
            .where(UserReport.status == ReportStatus.open)
            .group_by(UserReport.reported_id)):
        report_count[reported_id] = int(count)
        if count >= 2:
            add(reported_id, "multiple_reports",
                f"{count} open reports against this user", int(count), 30)

    # cancellation + no-show patterns
    outcomes: dict[str, Counter] = defaultdict(Counter)
    for worker_id, match_status, count in db.execute(
            select(Match.worker_id, Match.status, func.count(Match.id))
            .where(Match.status.in_([MatchStatus.attended, MatchStatus.no_show]))
            .group_by(Match.worker_id, Match.status)):
        outcomes[worker_id][match_status.value] = int(count)
    for u in users:
        cancels = u.cancellation_count or 0
        late = u.late_cancellation_count or 0
        if cancels >= 3 and late >= 2:
            add(u.id, "high_cancellation",
                f"{cancels} cancellations ({late} late)", cancels, 25)
        attended = outcomes[u.id]["attended"]
        no_show = outcomes[u.id]["no_show"]
        if attended + no_show >= 3 and no_show / (attended + no_show) >= 0.5:
            add(u.id, "high_no_show",
                f"No-show rate {no_show}/{attended + no_show}", no_show, 25)

    # OTP abuse (24h)
    cutoff = datetime.now(timezone.utc) - timedelta(hours=24)
    phone_to_user = {u.phone: u.id for u in users}
    for phone, count in db.execute(
            select(OtpCode.phone, func.count(OtpCode.id))
            .where(OtpCode.created_at >= cutoff).group_by(OtpCode.phone)):
        if count >= 10 and phone in phone_to_user:
            add(phone_to_user[phone], "otp_abuse",
                f"{count} OTP requests in 24h", int(count), 20)

    ranked = sorted(scores.items(), key=lambda kv: (-kv[1], kv[0]))[:limit]  # BH-44 tiebreak
    response.headers["X-Total-Count"] = str(len(scores))
    out = []
    for uid, score in ranked:
        u = by_id.get(uid)
        if u is None:
            continue
        out.append(FraudRiskOut(
            user_id=uid, role=u.role, phone_masked=_mask_phone(u.phone),
            risk_score=min(score, 100), signals=signals[uid],
            cancellation_count=u.cancellation_count or 0,
            late_cancellation_count=u.late_cancellation_count or 0,
            report_count=report_count[uid],
            device_count=device_count[uid],
            shared_device_user_count=shared_count[uid]))
    return out
