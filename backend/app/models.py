"""Database models. Ek hi User table, role se worker/employer alag hota hai."""
import enum
import uuid
from datetime import date, datetime, time, timezone

from sqlalchemy import JSON, Boolean, Date, DateTime, Enum, Float, ForeignKey, Integer, String, Text, Time, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(timezone.utc)


class Role(str, enum.Enum):
    worker = "worker"
    employer = "employer"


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
    cancelled = "cancelled"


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


class FeeStatus(str, enum.Enum):
    owed = "owed"
    paid = "paid"
    waived = "waived"


class User(Base):
    __tablename__ = "users"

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


class Shift(Base):
    __tablename__ = "shifts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    employer_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    title: Mapped[str] = mapped_column(String(160))
    category: Mapped[ShiftCategory] = mapped_column(Enum(ShiftCategory))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    date: Mapped[date] = mapped_column(Date, index=True)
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
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    employer: Mapped[User] = relationship()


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
    __table_args__ = (UniqueConstraint("worker_id", "shift_id"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    shift_id: Mapped[str] = mapped_column(ForeignKey("shifts.id"), index=True)
    worker_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    employer_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    status: Mapped[MatchStatus] = mapped_column(Enum(MatchStatus), default=MatchStatus.pending_employer)
    score: Mapped[float] = mapped_column(Float, default=0)
    super_like: Mapped[bool] = mapped_column(Boolean, default=False)
    standby_position: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reconfirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    attendance_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)

    shift: Mapped[Shift] = relationship()
    worker: Mapped[User] = relationship(foreign_keys=[worker_id])
    employer: Mapped[User] = relationship(foreign_keys=[employer_id])


class Message(Base):
    __tablename__ = "messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    match_id: Mapped[str] = mapped_column(ForeignKey("matches.id"), index=True)
    sender_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Fee(Base):
    """Employer ki fee ledger entry. V1 me payment gateway nahi, sirf hisaab."""
    __tablename__ = "fees"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    match_id: Mapped[str] = mapped_column(ForeignKey("matches.id"), unique=True)
    shift_id: Mapped[str] = mapped_column(ForeignKey("shifts.id"), index=True)
    employer_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    worker_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    amount_inr: Mapped[int] = mapped_column(Integer)
    status: Mapped[FeeStatus] = mapped_column(Enum(FeeStatus), default=FeeStatus.owed)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Rating(Base):
    __tablename__ = "ratings"
    __table_args__ = (UniqueConstraint("match_id", "rater_id"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    match_id: Mapped[str] = mapped_column(ForeignKey("matches.id"), index=True)
    rater_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    ratee_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    stars: Mapped[int] = mapped_column(Integer)
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
