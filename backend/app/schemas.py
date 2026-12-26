import re
from datetime import date, datetime, time
from datetime import date as _date
from typing import Annotated

from pydantic import (BaseModel, ConfigDict, Field, StrictBool, StrictInt,
                      field_validator)

from .models import (CancellationReason, DisputeStatus, InvoiceStatus, MatchStatus,
                     ReportReason, ReportStatus, Role, ShiftCategory, ShiftStatus,
                     SwipeAction)

GSTIN_RE = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")


def _validate_gstin(v):
    if v is None:
        return None
    v = v.strip().upper().replace(" ", "")
    if v == "":
        return None
    if not GSTIN_RE.match(v):
        raise ValueError("gstin must be a valid 15-character GSTIN")
    return v

PHONE_RE = re.compile(r"^\+91[6-9][0-9]{9}$")  # BH-22: ASCII digits only (\d matches Devanagari digits)


class StrictModel(BaseModel):
    """Input DTO base: unknown fields are rejected (422), never ignored (G9).

    Phase 11 fuzzing: numeric/bool inputs are StrictInt/StrictBool so
    "1500", 1500.0, "yes" and 1 are rejected instead of silently coerced;
    free-text fields are length-bounded and blank-after-strip rejected.
    """
    model_config = ConfigDict(extra="forbid")


# Bounded string-list types (skills/languages): count + item length capped
SkillList = Annotated[list[Annotated[str, Field(min_length=1, max_length=40)]],
                      Field(max_length=20)]
LanguageList = Annotated[list[Annotated[str, Field(min_length=1, max_length=30)]],
                         Field(max_length=20)]


def _non_blank(v):
    if isinstance(v, str):
        v = v.strip()
        if not v:
            raise ValueError("must not be blank")
        # BH-22: control chars / bidi overrides in names & titles end up in
        # notifications and admin screens (spoofing, broken layout).
        if any(ord(c) < 32 or ord(c) == 127 or c in "\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069" for c in v):
            raise ValueError("must not contain control characters")
    return v


def _clean_str_list(v):
    """BH-08: trim, drop blanks, dedupe case-insensitively (keep first)."""
    if v is None:
        return None
    out, seen = [], set()
    for item in v:
        item = item.strip()
        if not item or item.lower() in seen:
            continue
        if any(ord(c) < 32 for c in item):
            raise ValueError("must not contain control characters")
        seen.add(item.lower())
        out.append(item)
    return out


def _blank_to_none(v):
    if isinstance(v, str):
        v = v.strip()
        return v or None
    return v


def _reject_str_number(v):
    if isinstance(v, (str, bool)):
        raise ValueError("must be a number, not a string/boolean")
    return v


def _validate_phone(v: str) -> str:
    v = v.strip().replace(" ", "")
    if v.startswith("91") and len(v) == 12:
        v = "+" + v
    elif len(v) == 10 and v.isdigit():
        v = "+91" + v
    if not PHONE_RE.match(v):
        raise ValueError("phone must be an Indian mobile number, e.g. +919876543210")
    return v


class OtpRequest(StrictModel):
    phone: str
    _phone = field_validator("phone")(_validate_phone)


class OtpRequestOut(BaseModel):
    message: str
    dev_otp: str | None = None  # sirf ENV=dev me bharta hai


class OtpVerify(StrictModel):
    phone: str
    code: str = Field(min_length=6, max_length=6)
    role: Role | None = None  # naye user ke liye zaroori, purane ke liye ignore
    _phone = field_validator("phone")(_validate_phone)


class TokenOut(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    is_new_user: bool
    user: "UserOut"


class RefreshIn(StrictModel):
    refresh_token: str


class UserOut(BaseModel):
    id: str
    phone: str
    role: Role
    name: str | None
    city: str | None
    area: str | None
    photo_url: str | None
    skills: list
    languages: list
    expected_day_rate_inr: int | None
    business_name: str | None
    business_type: str | None
    gstin: str | None = None  # employer only (Phase 9)
    is_suspended: bool = False
    is_verified: bool = False
    rating_avg: float | None = None
    rating_count: int = 0
    show_up_rate: float | None = None  # worker: attended / (attended + no_show)
    shifts_completed: int = 0
    cancellation_count: int = 0       # GAP-005 reliability record
    late_cancellation_count: int = 0


class ProfilePatch(StrictModel):
    name: str | None = Field(default=None, max_length=120)
    city: str | None = Field(default=None, max_length=80)
    area: str | None = Field(default=None, max_length=120)
    skills: SkillList | None = None
    languages: LanguageList | None = None
    expected_day_rate_inr: StrictInt | None = Field(default=None, ge=0, le=100000)
    business_name: str | None = Field(default=None, max_length=160)
    business_type: str | None = Field(default=None, max_length=60)
    gstin: str | None = Field(default=None, max_length=15)
    _gstin = field_validator("gstin")(_validate_gstin)
    _non_blank = field_validator("name", "city", "area", "business_name",
                                 "business_type", mode="before")(_non_blank)
    _clean_lists = field_validator("skills", "languages",
                                   mode="after")(_clean_str_list)


class ShiftCreate(StrictModel):
    title: str = Field(min_length=3, max_length=160)
    category: ShiftCategory
    description: str | None = Field(default=None, max_length=2000)
    date: date
    start_time: time
    end_time: time
    city: str = Field(min_length=2, max_length=80)
    area: str = Field(min_length=2, max_length=120)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    pay_inr: StrictInt = Field(ge=100, le=100000)
    slots: StrictInt = Field(default=1, ge=1, le=500)
    required_skills: SkillList = []
    language: str | None = Field(default=None, max_length=40)
    _coords = field_validator("lat", "lng", mode="before")(_reject_str_number)
    _non_blank = field_validator("title", "city", "area", mode="before")(_non_blank)
    _clean_skills = field_validator("required_skills", mode="after")(_clean_str_list)
    _blank_opt = field_validator("description", "language", mode="before")(_blank_to_none)


class ShiftPatch(StrictModel):
    """Guarded patch (GAP-002): rules shifts.patch_shift me hain — pay decrease
    applications ke baad blocked, confirmed booking par date/time/venue locked,
    slots filled se neeche nahi, cancelled/hidden/past shift immutable."""
    title: str | None = Field(default=None, min_length=3, max_length=160)
    category: ShiftCategory | None = None
    description: str | None = Field(default=None, max_length=2000)
    date: _date | None = None
    start_time: time | None = None
    end_time: time | None = None
    city: str | None = Field(default=None, min_length=2, max_length=80)
    area: str | None = Field(default=None, min_length=2, max_length=120)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    pay_inr: StrictInt | None = Field(default=None, ge=100, le=100000)
    slots: StrictInt | None = Field(default=None, ge=1, le=500)
    required_skills: SkillList | None = None
    language: str | None = Field(default=None, max_length=40)
    _coords = field_validator("lat", "lng", mode="before")(_reject_str_number)
    # BH-08: patch had no blank guard — title="   " / city="  " passed.
    _non_blank = field_validator("title", "city", "area", mode="before")(_non_blank)
    _clean_skills = field_validator("required_skills", mode="after")(_clean_str_list)
    _blank_opt = field_validator("description", "language", mode="before")(_blank_to_none)


class CancelIn(StrictModel):
    """Cancel reason zaroori hai (GAP-005): enum code + optional note
    ('other' par note bhi zaroori)."""
    reason: CancellationReason
    note: str | None = Field(default=None, max_length=500)
    _blank_note = field_validator("note", mode="before")(_blank_to_none)


class ScoreComponentOut(BaseModel):
    """Match-score explanation (core audit): ek component = kitne points,
    max kitne, aur worker ko dikhane layak wajah. Components ka sum score
    ke barabar hota hai (rounding ±0.1)."""
    key: str        # skills | area | pay | language | reliability | availability
    label: str
    points: float
    max_points: float
    detail: str


class ShiftOut(BaseModel):
    id: str
    employer_id: str
    employer_business_name: str | None = None
    employer_name: str | None = None
    employer_photo_url: str | None = None
    employer_is_verified: bool = False
    title: str
    category: ShiftCategory
    description: str | None
    date: date
    start_time: time
    end_time: time
    city: str
    area: str
    lat: float | None
    lng: float | None
    pay_inr: int
    slots: int
    slots_filled: int = 0
    required_skills: list
    language: str | None
    status: ShiftStatus
    timezone: str = "Asia/Kolkata"  # date/start_time/end_time IST wall-clock (GAP-001)
    cancellation_reason: CancellationReason | None = None
    late_cancellation: bool = False
    score: float | None = None  # worker feed/detail me compatibility score (0-100)
    # Score ki wajah (sirf worker ko, jab score hai); warna khaali list.
    score_breakdown: list[ScoreComponentOut] = []
    # Area-centroid distance (Phase 9); sirf worker lat/lng diye jaayein tab.
    # Exact venue coords pre-match null rehte hain (lat/lng fields).
    distance_km: float | None = None
    created_at: datetime


class SwipeIn(StrictModel):
    action: SwipeAction


class SwipeOut(BaseModel):
    shift_id: str
    action: SwipeAction
    match_id: str | None = None
    match_status: MatchStatus | None = None


class WorkerPublicOut(BaseModel):
    """Worker profile visible to an employer BEFORE a match (G1).

    Deliberately excludes phone (contact only after match acceptance, via
    MatchOut.counterpart_phone) and expected_day_rate_inr (the shift pay is
    already public and the compatibility score encodes pay fit; rate
    negotiation belongs in post-match chat, not pre-match screening).
    Also excludes business fields, suspension/verification internals.
    """
    id: str
    name: str | None
    photo_url: str | None
    skills: list
    languages: list
    area: str | None
    rating_avg: float | None = None
    rating_count: int = 0
    show_up_rate: float | None = None
    shifts_completed: int = 0


class CandidateOut(BaseModel):
    match_id: str
    worker: WorkerPublicOut
    worker_name: str | None = None
    worker_photo_url: str | None = None
    status: MatchStatus
    score: float
    super_like: bool
    standby_position: int | None


class MatchOut(BaseModel):
    id: str
    shift_id: str
    worker_id: str
    employer_id: str
    status: MatchStatus
    score: float
    super_like: bool
    standby_position: int | None
    shift: ShiftOut | None = None
    counterpart_name: str | None = None
    counterpart_photo_url: str | None = None
    counterpart_business_name: str | None = None
    # Phone is revealed only after acceptance (matched/confirmed/attended/
    # no_show); null for pending/standby/rejected/withdrawn/cancelled/expired.
    counterpart_phone: str | None = None
    cancellation_reason: CancellationReason | None = None
    cancelled_by_id: str | None = None
    late_cancellation: bool = False
    # Attendance contest deadline (GAP-006); sirf attended/no_show par bharta hai
    attendance_contest_deadline: datetime | None = None
    # Check-in/out (Phase 9); coarse location sirf worker consent par
    checked_in_at: datetime | None = None
    checked_out_at: datetime | None = None
    checkin_lat: float | None = None
    checkin_lng: float | None = None
    unread_count: int = 0
    created_at: datetime


class AttendanceIn(StrictModel):
    attended: StrictBool


class AttendanceContestIn(StrictModel):
    """Worker attendance/no-show contest (GAP-006), window ke andar."""
    description: str = Field(default="", max_length=2000)


class FeeWaiveIn(StrictModel):
    reason: str = Field(min_length=3, max_length=500)


class MessageIn(StrictModel):
    body: str = Field(min_length=1, max_length=2000)
    _non_blank = field_validator("body", mode="before")(_non_blank)
    client_msg_id: str | None = Field(default=None, max_length=80)
    # BH-23: "" must not dedupe distinct messages via the unique constraint.
    _blank_cmid = field_validator("client_msg_id", mode="before")(_blank_to_none)


class MessageOut(BaseModel):
    id: str
    match_id: str
    sender_id: str
    body: str
    client_msg_id: str | None = None
    read_at: datetime | None = None
    created_at: datetime


class FeeOut(BaseModel):
    id: str
    match_id: str
    shift_id: str
    worker_id: str
    amount_inr: int
    status: str
    created_at: datetime


class FeesSummaryOut(BaseModel):
    total_owed_inr: int
    total_paid_inr: int
    total_held_inr: int = 0    # contest par hold, collectible nahi (GAP-006)
    total_waived_inr: int = 0
    fees: list[FeeOut]


class RatingIn(StrictModel):
    stars: StrictInt = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=1000)
    _blank_comment = field_validator("comment", mode="before")(_blank_to_none)


class RatingOut(BaseModel):
    id: str
    match_id: str
    rater_id: str
    ratee_id: str
    stars: int
    comment: str | None
    created_at: datetime


# ---------------------------------------------------------------- Phase 2
class NotificationOut(BaseModel):
    id: str
    type: str
    title: str
    body: str
    data: dict = {}
    push_status: str = "not_attempted"  # Phase 9 dispatch record
    push_error: str | None = None
    read_at: datetime | None = None
    created_at: datetime


class NotificationPrefsOut(BaseModel):
    push_enabled: bool = True
    new_candidate: bool = True
    match_updates: bool = True
    reminders: bool = True
    fee_alerts: bool = True
    dispute_alerts: bool = True


class NotificationPrefsPatch(StrictModel):
    push_enabled: StrictBool | None = None
    new_candidate: StrictBool | None = None
    match_updates: StrictBool | None = None
    reminders: StrictBool | None = None
    fee_alerts: StrictBool | None = None
    dispute_alerts: StrictBool | None = None


class AvailabilityWindow(StrictModel):
    weekday: StrictInt | None = Field(default=None, ge=0, le=6)  # 0=Mon .. 6=Sun
    date: _date | None = None
    start_time: time
    end_time: time



class AvailabilityIn(StrictModel):
    windows: list[AvailabilityWindow] = Field(max_length=50)


class DisputeIn(StrictModel):
    match_id: str | None = None
    shift_id: str | None = None
    subject: str = Field(min_length=3, max_length=160)
    _non_blank = field_validator("subject", mode="before")(_non_blank)
    description: str = Field(default="", max_length=2000)


class DisputeOut(BaseModel):
    id: str
    reporter_id: str
    type: str = "general"          # general | attendance_contest
    fee_id: str | None = None      # contest par held fee
    match_id: str | None
    shift_id: str | None
    subject: str
    description: str
    status: DisputeStatus
    resolution: str | None = None
    resolved_by: str | None = None
    resolved_at: datetime | None = None
    created_at: datetime


class DisputeResolveIn(StrictModel):
    resolution: str = Field(min_length=1, max_length=2000)
    status: DisputeStatus = DisputeStatus.resolved
    # Attendance contest resolution (GAP-006): held fee ka kya ho.
    # None = status se decide (resolved+waive nahi to fee wapas owed;
    # rejected par bhi owed). "waive_fee" sirf resolved par.
    fee_action: str | None = Field(default=None, pattern="^(uphold_fee|waive_fee)$")
    # Attendance record sudhaarna ho to: True=attended, False=no_show.
    corrected_attendance: StrictBool | None = None


class ModerateShiftIn(StrictModel):
    action: str = Field(pattern="^(hide|cancel|unhide)$")
    reason: str | None = Field(default=None, max_length=500)  # note (legacy naam)
    # action=cancel par zaroori (GAP-005)
    cancellation_reason: CancellationReason | None = None


class AdminUserOut(UserOut):
    is_seed: bool = False
    created_at: datetime | None = None


class AuditLogOut(BaseModel):
    id: str
    admin_id: str
    action: str
    target_type: str
    target_id: str
    details: dict = {}
    created_at: datetime


class InvoiceOut(BaseModel):
    id: str
    employer_id: str
    amount_inr: int  # platform fee total (taxable amount)
    currency: str = "INR"
    status: InvoiceStatus
    provider: str
    provider_order_id: str | None = None
    fee_ids: list[str] = []
    paid_at: datetime | None = None
    created_at: datetime
    # GST breakup (Phase 9): GSTIN ho to 18% GST; CA review pending
    gstin: str | None = None
    taxable_amount_inr: int = 0
    gst_rate_percent: int = 0
    gst_amount_inr: int = 0
    total_amount_inr: int = 0  # payable = taxable + GST
    gst_note: str | None = None


class PayInitiateIn(StrictModel):
    idempotency_key: str | None = Field(default=None, max_length=120)


class PayInitiateOut(BaseModel):
    invoice_id: str
    provider: str
    provider_order_id: str
    amount_inr: int  # total payable (fee + GST when GSTIN present)
    amount_paise: int
    currency: str = "INR"
    status: InvoiceStatus
    sandbox: bool = True
    key_id: str
    taxable_amount_inr: int = 0
    gst_amount_inr: int = 0


class RefundRequestIn(StrictModel):
    reason: str = Field(default="", max_length=1000)


# ------------------------------------------------- small response DTOs
class HealthOut(BaseModel):
    status: str
    env: str


class SimpleMessageOut(BaseModel):
    message: str


class MarkedReadOut(BaseModel):
    marked_read: int


class UnreadCountOut(BaseModel):
    unread_count: int


class MatchUnreadOut(BaseModel):
    match_id: str
    unread_count: int


class WebhookOut(BaseModel):
    status: str
    event_id: str
    invoice_status: str | None = None


class AdminMetricsOut(BaseModel):
    total_users: int
    workers: int
    employers: int
    active_workers: int
    active_employers: int
    published_shifts: int
    total_shifts: int
    applications: int
    total_matches: int
    match_conversion: float
    booking_conversion: float
    cancellation_rate: float
    completion_rate: float
    attended: int
    no_show: int
    cancelled_matches: int
    fee_revenue_total_inr: int
    fee_revenue_paid_inr: int
    fee_revenue_pending_inr: int
    open_disputes: int


# ---------------------------------------------------------------- Phase 9
class ReportIn(StrictModel):
    reported_user_id: str
    reason: ReportReason
    description: str = Field(default="", max_length=2000)
    match_id: str | None = None
    shift_id: str | None = None


class ReportOut(BaseModel):
    id: str
    reporter_id: str
    reported_user_id: str
    match_id: str | None = None
    shift_id: str | None = None
    reason: ReportReason
    description: str
    status: ReportStatus
    resolution: str | None = None
    created_at: datetime


class ReportResolveIn(StrictModel):
    status: ReportStatus
    resolution: str = Field(default="", max_length=2000)


class BlockOut(BaseModel):
    blocker_id: str
    blocked_user_id: str
    created_at: datetime


class DeviceRegisterIn(StrictModel):
    token: str = Field(min_length=8, max_length=512)
    platform: str = Field(default="android", pattern="^(android|ios|web)$")


class DeviceDeleteIn(StrictModel):
    token: str = Field(min_length=8, max_length=512)


class DeviceOut(BaseModel):
    id: str
    platform: str
    token_last4: str  # full token kabhi wapas nahi bhejte
    failure_count: int = 0
    last_seen_at: datetime
    created_at: datetime


class CheckInIn(StrictModel):
    # Coarse location optional; lat/lng tabhi jab consent=True.
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    location_consent: StrictBool = False
    _coords = field_validator("lat", "lng", mode="before")(_reject_str_number)


class BulkAcceptIn(StrictModel):
    match_ids: list[str] = Field(min_length=1, max_length=100)


class BulkAcceptOut(BaseModel):
    shift_id: str
    accepted_count: int
    accepted: list[MatchOut]


class PlatformConfigOut(BaseModel):
    key: str
    value: int
    default_value: int
    source: str  # database | default
    updated_at: datetime | None = None


class PlatformConfigIn(StrictModel):
    value: StrictInt


class FraudSignalOut(BaseModel):
    code: str
    detail: str
    count: int


class FraudRiskOut(BaseModel):
    user_id: str
    role: Role
    phone_masked: str
    risk_score: int
    signals: list[FraudSignalOut]
    cancellation_count: int = 0
    late_cancellation_count: int = 0
    report_count: int = 0
    device_count: int = 0
    shared_device_user_count: int = 0
