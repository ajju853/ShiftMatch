"""Database models. Ek hi User table, role se worker/employer alag hota hai."""
import enum
import uuid
from datetime import date as _date
from datetime import datetime, time, timezone

from sqlalchemy import (JSON, Boolean, CheckConstraint, Date, DateTime, Enum,
                        Float, ForeignKey, Index, Integer, String, Text, Time,
                        UniqueConstraint, text)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(timezone.utc)


class Role(str, enum.Enum):
    worker = "worker"
    employer = "employer"
    admin = "admin"


class ShiftCategory(str, enum.Enum):
    promoter = "promoter"
    usher = "usher"
    event_hospitality = "event_hospitality"
    cafe = "cafe"
    warehouse = "warehouse"
    retail = "retail"
    other = "other"


class ShiftStatus(str, enum.Enum):
    open = "open"
    paused = "paused"  # employer ne roka hai (Phase 9): feed/swipe/accept band, resume ho sakta hai
    cancelled = "cancelled"
    hidden = "hidden"  # admin moderation: feed se gayab, data rehta hai


class SwipeAction(str, enum.Enum):
    like = "like"
    pass_ = "pass"
    super_like = "super_like"


class MatchStatus(str, enum.Enum):
    pending_employer = "pending_employer"  # worker ne like kiya, employer ka jawab baki
    matched = "matched"                    # employer ne accept kiya
    confirmed = "confirmed"                # worker ne reconfirm kiya
    standby = "standby"                    # slots full, waiting list me hai
    attended = "attended"                  # worker aaya, fee banti hai
    no_show = "no_show"                    # worker nahi aaya
    cancelled = "cancelled"
    rejected = "rejected"                  # employer ne mana kiya
    withdrawn = "withdrawn"                # worker ne like wapas liya
    expired = "expired"                    # pending match time par accept nahi hua


class FeeStatus(str, enum.Enum):
    owed = "owed"        # collectible; invoice me ja sakti hai
    held = "held"        # attendance contest/dispute par hold (GAP-006): collectible NAHI
    paid = "paid"
    waived = "waived"    # admin ne maaf ki (audit log ke saath)


class CancellationReason(str, enum.Enum):
    """Cancel ka reason code (GAP-005). Har cancel par zaroori; 'other' par note bhi."""
    schedule_conflict = "schedule_conflict"
    personal_emergency = "personal_emergency"
    illness = "illness"
    travel_issue = "travel_issue"
    venue_changed = "venue_changed"
    event_cancelled = "event_cancelled"
    staffing_no_longer_needed = "staffing_no_longer_needed"
    worker_unavailable = "worker_unavailable"
    employer_request = "employer_request"
    policy_violation = "policy_violation"
    other = "other"


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("expected_day_rate_inr IS NULL OR expected_day_rate_inr >= 0", name="ck_users_expected_rate_nonneg"),
        CheckConstraint("cancellation_count >= 0 AND late_cancellation_count >= 0", name="ck_users_cancel_counts_nonneg"),
        # Phase 13: admin metrics seed-exclusion + role counts (was SCAN users)
        Index("ix_users_seed_role", "is_seed", "role"),
    )


    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    phone: Mapped[str] = mapped_column(String(15), unique=True, index=True)
    role: Mapped[Role] = mapped_column(Enum(Role))
    name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    city: Mapped[str | None] = mapped_column(String(80), nullable=True)
    area: Mapped[str | None] = mapped_column(String(120), nullable=True)  # corridor/ilaaka
    photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Worker profile
    skills: Mapped[list] = mapped_column(JSON, default=list)
    languages: Mapped[list] = mapped_column(JSON, default=list)
    expected_day_rate_inr: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Employer profile
    business_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    business_type: Mapped[str | None] = mapped_column(String(60), nullable=True)  # agency/cafe/warehouse...
    gstin: Mapped[str | None] = mapped_column(String(15), nullable=True)  # employer GSTIN (Phase 9)
    is_suspended: Mapped[bool] = mapped_column(Boolean, default=False)
    suspended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)  # admin-verified employer
    is_seed: Mapped[bool] = mapped_column(Boolean, default=False)  # fictional seed account
    # Reliability (GAP-005): matched/confirmed booking cancel karne ka record.
    # late = shift start se config hours ke andar cancel. Admin review ke liye,
    # auto-ban nahi (v1 policy).
    cancellation_count: Mapped[int] = mapped_column(Integer, default=0)
    late_cancellation_count: Mapped[int] = mapped_column(Integer, default=0)
    # SEC-03: bumped on suspend/delete so every outstanding access token
    # dies permanently (unsuspend must not revive old sessions).
    token_version: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    # DPDP consent record: notice version accepted at first OTP login.
    consent_version: Mapped[str | None] = mapped_column(String(40), nullable=True)
    consent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class OtpCode(Base):
    __tablename__ = "otp_codes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    phone: Mapped[str] = mapped_column(String(15), index=True)
    code_hash: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    consumed: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    jti_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class RevokedAccessToken(Base):
    """Logout denylist for access-token jtis (SEC-03). Rows purged at expiry."""
    __tablename__ = "revoked_access_tokens"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    jti_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Shift(Base):
    __tablename__ = "shifts"
    __table_args__ = (
        CheckConstraint("pay_inr > 0", name="ck_shifts_pay_positive"),
        CheckConstraint("slots >= 1", name="ck_shifts_slots_positive"),
        CheckConstraint("lat IS NULL OR (lat >= -90 AND lat <= 90)", name="ck_shifts_lat_range"),
        CheckConstraint("lng IS NULL OR (lng >= -180 AND lng <= 180)", name="ck_shifts_lng_range"),
        # Phase 13: worker feed (status + city + date range)
        Index("ix_shifts_feed_status_city_date", "status", "city", "date"),
    )


    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    employer_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    title: Mapped[str] = mapped_column(String(160))
    category: Mapped[ShiftCategory] = mapped_column(Enum(ShiftCategory))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    date: Mapped[_date] = mapped_column(Date, index=True)
    start_time: Mapped[time] = mapped_column(Time)
    end_time: Mapped[time] = mapped_column(Time)
    city: Mapped[str] = mapped_column(String(80), index=True)
    area: Mapped[str] = mapped_column(String(120))
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    pay_inr: Mapped[int] = mapped_column(Integer)  # per shift, worker ko employer seedha dega
    slots: Mapped[int] = mapped_column(Integer, default=1)
    required_skills: Mapped[list] = mapped_column(JSON, default=list)
    language: Mapped[str | None] = mapped_column(String(40), nullable=True)
    status: Mapped[ShiftStatus] = mapped_column(Enum(ShiftStatus), default=ShiftStatus.open)
    # Cancellation record (GAP-005): kisne, kyun, kab, late tha ya nahi
    cancelled_by_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    cancellation_reason: Mapped[CancellationReason | None] = mapped_column(
        Enum(CancellationReason), nullable=True)
    cancellation_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    late_cancellation: Mapped[bool] = mapped_column(Boolean, default=False)
    seed_key: Mapped[str | None] = mapped_column(String(80), unique=True, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    employer: Mapped[User] = relationship(foreign_keys=[employer_id])


class Swipe(Base):
    __tablename__ = "swipes"
    __table_args__ = (UniqueConstraint("worker_id", "shift_id"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    worker_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    shift_id: Mapped[str] = mapped_column(ForeignKey("shifts.id"), index=True)
    action: Mapped[SwipeAction] = mapped_column(Enum(SwipeAction))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


class Match(Base):
    __tablename__ = "matches"
    __table_args__ = (
        UniqueConstraint("worker_id", "shift_id"),
        CheckConstraint("score >= 0 AND score <= 100", name="ck_matches_score_range"),
        CheckConstraint("standby_position IS NULL OR standby_position >= 1",
                        name="ck_matches_standby_positive"),
        # Phase 13: candidates/filled/standby (shift+status), worker stats
        # + conflict guard (worker+status), my-matches order (worker/employer
        # + created_at), admin metrics + expiry job (status; was SCAN matches)
        Index("ix_matches_shift_status", "shift_id", "status"),
        Index("ix_matches_worker_status", "worker_id", "status"),
        Index("ix_matches_worker_created", "worker_id", "created_at"),
        Index("ix_matches_employer_created", "employer_id", "created_at"),
        Index("ix_matches_status", "status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    shift_id: Mapped[str] = mapped_column(ForeignKey("shifts.id"), index=True)
    worker_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    employer_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    status: Mapped[MatchStatus] = mapped_column(Enum(MatchStatus), default=MatchStatus.pending_employer)
    score: Mapped[float] = mapped_column(Float, default=0)
    super_like: Mapped[bool] = mapped_column(Boolean, default=False)
    standby_position: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reconfirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Cancellation record (GAP-005)
    cancelled_by_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    cancellation_reason: Mapped[CancellationReason | None] = mapped_column(
        Enum(CancellationReason), nullable=True)
    cancellation_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    late_cancellation: Mapped[bool] = mapped_column(Boolean, default=False)
    attendance_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # BH-41: contest deadline snapshot at attendance-marking time; later
    # platform-config changes must not move an existing deadline.
    contest_deadline_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Worker check-in/out (Phase 9). Coarse location (~111m) sirf consent par.
    checked_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    checked_out_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    checkin_lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    checkin_lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    checkin_location_consent: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)

    shift: Mapped[Shift] = relationship()
    worker: Mapped[User] = relationship(foreign_keys=[worker_id])
    employer: Mapped[User] = relationship(foreign_keys=[employer_id])


class Message(Base):
    __tablename__ = "messages"
    __table_args__ = (
        UniqueConstraint("match_id", "sender_id", "client_msg_id"),
        # Phase 13: chat history order (was TEMP B-TREE sort per page)
        Index("ix_messages_match_created", "match_id", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    match_id: Mapped[str] = mapped_column(ForeignKey("matches.id"), index=True)
    sender_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    body: Mapped[str] = mapped_column(Text)
    client_msg_id: Mapped[str | None] = mapped_column(String(80), nullable=True)  # duplicate-send guard
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Fee(Base):
    """Employer ki fee ledger entry. V1 me payment gateway nahi, sirf hisaab."""
    __tablename__ = "fees"
    __table_args__ = (
        CheckConstraint("amount_inr > 0", name="ck_fees_amount_positive"),
        # Phase 13: employer fee summary by status
        Index("ix_fees_employer_status", "employer_id", "status"),
    )


    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    match_id: Mapped[str] = mapped_column(ForeignKey("matches.id"), unique=True)
    shift_id: Mapped[str] = mapped_column(ForeignKey("shifts.id"), index=True)
    employer_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    worker_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    amount_inr: Mapped[int] = mapped_column(Integer)
    invoice_id: Mapped[str | None] = mapped_column(ForeignKey("invoices.id"), nullable=True, index=True)
    status: Mapped[FeeStatus] = mapped_column(Enum(FeeStatus), default=FeeStatus.owed)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Rating(Base):
    __tablename__ = "ratings"
    __table_args__ = (
        UniqueConstraint("match_id", "rater_id"),
        CheckConstraint("stars >= 1 AND stars <= 5", name="ck_ratings_stars_range"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    match_id: Mapped[str] = mapped_column(ForeignKey("matches.id"), index=True)
    rater_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    ratee_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    stars: Mapped[int] = mapped_column(Integer)
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# ---------------------------------------------------------------- Phase 2
class DisputeStatus(str, enum.Enum):
    open = "open"
    resolved = "resolved"
    rejected = "rejected"


class InvoiceStatus(str, enum.Enum):
    unpaid = "unpaid"
    pending = "pending"            # sandbox order bana, payment ka wait
    paid = "paid"
    failed = "failed"
    refund_requested = "refund_requested"
    refund_approved = "refund_approved"
    refunded = "refunded"
    void = "void"  # fee hold/waive par pending invoice radd (GAP-004/006); naya invoice banega


class PaymentStatus(str, enum.Enum):
    pending = "pending"
    paid = "paid"
    failed = "failed"
    refunded = "refunded"


class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (
        # Phase 13: notification list order (was TEMP B-TREE sort per page)
        Index("ix_notifications_user_created", "user_id", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    type: Mapped[str] = mapped_column(String(60), index=True)
    title: Mapped[str] = mapped_column(String(160))
    body: Mapped[str] = mapped_column(Text, default="")
    data: Mapped[dict] = mapped_column(JSON, default=dict)
    # Push dispatch record (Phase 9): not_attempted|sent|failed|no_device|disabled
    push_status: Mapped[str] = mapped_column(String(20), default="not_attempted")
    push_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class NotificationPreference(Base):
    __tablename__ = "notification_preferences"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), primary_key=True)
    push_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    new_candidate: Mapped[bool] = mapped_column(Boolean, default=True)
    match_updates: Mapped[bool] = mapped_column(Boolean, default=True)
    reminders: Mapped[bool] = mapped_column(Boolean, default=True)
    fee_alerts: Mapped[bool] = mapped_column(Boolean, default=True)
    dispute_alerts: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


class WorkerAvailability(Base):
    """Worker ke available windows. Ya to weekday (0=Mon..6=Sun, har hafte) ya ek specific date."""
    __tablename__ = "worker_availability"
    __table_args__ = (
        CheckConstraint("weekday IS NULL OR (weekday >= 0 AND weekday <= 6)",
                        name="ck_availability_weekday_range"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    worker_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    weekday: Mapped[int | None] = mapped_column(Integer, nullable=True)
    date: Mapped[_date | None] = mapped_column(Date, nullable=True)
    start_time: Mapped[time] = mapped_column(Time)
    end_time: Mapped[time] = mapped_column(Time)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Dispute(Base):
    __tablename__ = "disputes"
    __table_args__ = (
        # Phase 11: at most one OPEN attendance contest per match, even
        # under parallel submits / multiple API processes.
        Index("uq_disputes_open_contest_per_match", "match_id", unique=True,
              sqlite_where=text(
                  "type = 'attendance_contest' AND status = 'open'"),
              postgresql_where=text(
                  "type = 'attendance_contest' AND status = 'open'")),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    reporter_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    # "general" | "attendance_contest" (GAP-006: contest par fee hold hoti hai)
    type: Mapped[str] = mapped_column(String(40), default="general", index=True)
    fee_id: Mapped[str | None] = mapped_column(ForeignKey("fees.id"), nullable=True, index=True)
    match_id: Mapped[str | None] = mapped_column(ForeignKey("matches.id"), nullable=True, index=True)
    shift_id: Mapped[str | None] = mapped_column(ForeignKey("shifts.id"), nullable=True)
    subject: Mapped[str] = mapped_column(String(160))
    description: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[DisputeStatus] = mapped_column(Enum(DisputeStatus), default=DisputeStatus.open)
    resolution: Mapped[str | None] = mapped_column(Text, nullable=True)
    resolved_by: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class AuditLog(Base):
    """Har admin action ki ek row. Kabhi delete nahi hota."""
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    admin_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    action: Mapped[str] = mapped_column(String(80), index=True)
    target_type: Mapped[str] = mapped_column(String(40))
    target_id: Mapped[str] = mapped_column(String(36), index=True)
    details: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Invoice(Base):
    """Employer ke unpaid fees ka group. Sandbox payment isi par hota hai, asli paisa nahi."""
    __tablename__ = "invoices"
    __table_args__ = (CheckConstraint("amount_inr >= 0", name="ck_invoices_amount_nonneg"), CheckConstraint("gst_amount_inr >= 0 AND total_amount_inr >= 0", name="ck_invoices_gst_nonneg"))


    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    employer_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    amount_inr: Mapped[int] = mapped_column(Integer)
    currency: Mapped[str] = mapped_column(String(3), default="INR")
    # Payment initiate hote hi amount freeze (GAP-004): iske baad nayi fees
    # is invoice me NAHI judti, naye invoice me jaati hain.
    payment_initiated_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True)
    status: Mapped[InvoiceStatus] = mapped_column(Enum(InvoiceStatus), default=InvoiceStatus.unpaid)
    provider: Mapped[str] = mapped_column(String(40), default="razorpay_sandbox")
    provider_order_id: Mapped[str | None] = mapped_column(String(80), nullable=True, index=True)
    refund_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    # GST breakup (Phase 9): amount_inr = platform fee (taxable). GSTIN ho
    # to 18% GST judta hai; total_amount_inr = payable. CA review pending.
    gstin: Mapped[str | None] = mapped_column(String(15), nullable=True)
    gst_rate_percent: Mapped[int] = mapped_column(Integer, default=0)
    gst_amount_inr: Mapped[int] = mapped_column(Integer, default=0)
    total_amount_inr: Mapped[int] = mapped_column(Integer, default=0)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


class Payment(Base):
    __tablename__ = "payments"
    __table_args__ = (CheckConstraint("amount_inr > 0", name="ck_payments_amount_positive"),)


    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    invoice_id: Mapped[str] = mapped_column(ForeignKey("invoices.id"), index=True)
    provider: Mapped[str] = mapped_column(String(40), default="razorpay_sandbox")
    provider_order_id: Mapped[str | None] = mapped_column(String(80), nullable=True, index=True)
    provider_payment_id: Mapped[str | None] = mapped_column(String(80), nullable=True)
    amount_inr: Mapped[int] = mapped_column(Integer)
    status: Mapped[PaymentStatus] = mapped_column(Enum(PaymentStatus), default=PaymentStatus.pending)
    idempotency_key: Mapped[str | None] = mapped_column(String(120), unique=True, nullable=True)
    raw: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


class WebhookEvent(Base):
    """Webhook idempotency: ek event_id ek hi baar process hota hai."""
    __tablename__ = "webhook_events"
    __table_args__ = (UniqueConstraint("provider", "event_id"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    provider: Mapped[str] = mapped_column(String(40))
    event_id: Mapped[str] = mapped_column(String(120))
    event_type: Mapped[str] = mapped_column(String(80), default="")
    # processed | duplicate_ignored (row nahi banti) | quarantined (amount/
    # currency mismatch, GAP-004) | ignored_terminal_state | ignored_unknown_order
    processing_status: Mapped[str] = mapped_column(String(40), default="processed")
    payload: Mapped[dict] = mapped_column(JSON, default=dict)
    processed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# ---------------------------------------------------------------- Phase 9
class ReportReason(str, enum.Enum):
    harassment = "harassment"
    spam = "spam"
    fraud = "fraud"
    no_show_pattern = "no_show_pattern"
    payment_issue = "payment_issue"
    safety = "safety"
    other = "other"


class ReportStatus(str, enum.Enum):
    open = "open"
    reviewed = "reviewed"
    dismissed = "dismissed"
    actioned = "actioned"


class UserReport(Base):
    """User report (Phase 9 safety). Admin queue me jaata hai."""
    __tablename__ = "user_reports"
    __table_args__ = (
        # Phase 11: at most one OPEN report per (reporter, reported, reason).
        Index("uq_reports_open_per_pair_reason",
              "reporter_id", "reported_id", "reason", unique=True,
              sqlite_where=text("status = 'open'"),
              postgresql_where=text("status = 'open'")),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    reporter_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    reported_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    match_id: Mapped[str | None] = mapped_column(ForeignKey("matches.id"), nullable=True)
    shift_id: Mapped[str | None] = mapped_column(ForeignKey("shifts.id"), nullable=True)
    reason: Mapped[ReportReason] = mapped_column(Enum(ReportReason))
    description: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[ReportStatus] = mapped_column(Enum(ReportStatus), default=ReportStatus.open, index=True)
    resolution: Mapped[str | None] = mapped_column(Text, nullable=True)
    resolved_by: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class UserBlock(Base):
    """Block (Phase 9): either direction me chat/swipe/accept/feed band."""
    __tablename__ = "user_blocks"
    __table_args__ = (UniqueConstraint("blocker_id", "blocked_id"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    blocker_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    blocked_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class DeviceToken(Base):
    """Push device token. One live owner per token (SEC-09 transfer);
    shared-device history kept hashed in DeviceTokenHistory."""
    __tablename__ = "device_tokens"
    __table_args__ = (UniqueConstraint("user_id", "token"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    token: Mapped[str] = mapped_column(String(512), index=True)
    platform: Mapped[str] = mapped_column(String(20), default="android")
    failure_count: Mapped[int] = mapped_column(Integer, default=0)
    last_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class DeviceTokenHistory(Base):
    """SEC-09: hashed record that a device token was seen on an account.
    Live token rows transfer to the newest account (privacy), while this
    hash-only history preserves the shared-device fraud signal."""
    __tablename__ = "device_token_history"
    __table_args__ = (UniqueConstraint("token_hash", "user_id"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    token_hash: Mapped[str] = mapped_column(String(64), index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class PlatformConfig(Base):
    """Admin key-value settings (Phase 9). Known keys app.platform_config me."""
    __tablename__ = "platform_config"

    key: Mapped[str] = mapped_column(String(80), primary_key=True)
    value: Mapped[object] = mapped_column(JSON, nullable=True)
    updated_by: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
