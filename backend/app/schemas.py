import re
from datetime import date, datetime, time

from pydantic import BaseModel, Field, field_validator

from .models import MatchStatus, Role, ShiftCategory, ShiftStatus, SwipeAction

PHONE_RE = re.compile(r"^\+91[6-9]\d{9}$")


def _validate_phone(v: str) -> str:
    v = v.strip().replace(" ", "")
    if v.startswith("91") and len(v) == 12:
        v = "+" + v
    elif len(v) == 10 and v.isdigit():
        v = "+91" + v
    if not PHONE_RE.match(v):
        raise ValueError("phone must be an Indian mobile number, e.g. +919876543210")
    return v


class OtpRequest(BaseModel):
    phone: str
    _phone = field_validator("phone")(_validate_phone)


class OtpRequestOut(BaseModel):
    message: str
    dev_otp: str | None = None  # sirf ENV=dev me bharta hai


class OtpVerify(BaseModel):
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


class RefreshIn(BaseModel):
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
    rating_avg: float | None = None
    rating_count: int = 0
    show_up_rate: float | None = None  # worker: attended / (attended + no_show)
    shifts_completed: int = 0


class ProfilePatch(BaseModel):
    name: str | None = Field(default=None, max_length=120)
    city: str | None = Field(default=None, max_length=80)
    area: str | None = Field(default=None, max_length=120)
    photo_url: str | None = Field(default=None, max_length=500)
    skills: list[str] | None = None
    languages: list[str] | None = None
    expected_day_rate_inr: int | None = Field(default=None, ge=0, le=100000)
    business_name: str | None = Field(default=None, max_length=160)
    business_type: str | None = Field(default=None, max_length=60)


class ShiftCreate(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    category: ShiftCategory
    description: str | None = None
    date: date
    start_time: time
    end_time: time
    city: str = Field(min_length=2, max_length=80)
    area: str = Field(min_length=2, max_length=120)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    pay_inr: int = Field(ge=100, le=100000)
    slots: int = Field(default=1, ge=1, le=500)
    required_skills: list[str] = []
    language: str | None = Field(default=None, max_length=40)


class ShiftPatch(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=160)
    description: str | None = None
    pay_inr: int | None = Field(default=None, ge=100, le=100000)
    slots: int | None = Field(default=None, ge=1, le=500)
    required_skills: list[str] | None = None
    language: str | None = Field(default=None, max_length=40)


class ShiftOut(BaseModel):
    id: str
    employer_id: str
    employer_business_name: str | None = None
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
    score: float | None = None  # worker feed me compatibility score (0-100)
    created_at: datetime


class SwipeIn(BaseModel):
    action: SwipeAction


class SwipeOut(BaseModel):
    shift_id: str
    action: SwipeAction
    match_id: str | None = None
    match_status: MatchStatus | None = None


class CandidateOut(BaseModel):
    match_id: str
    worker: UserOut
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
    created_at: datetime


class AttendanceIn(BaseModel):
    attended: bool


class MessageIn(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


class MessageOut(BaseModel):
    id: str
    match_id: str
    sender_id: str
    body: str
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
    fees: list[FeeOut]


class RatingIn(BaseModel):
    stars: int = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=1000)


class RatingOut(BaseModel):
    id: str
    match_id: str
    rater_id: str
    ratee_id: str
    stars: int
    comment: str | None
    created_at: datetime
