"""Business logic: compatibility scoring, SMS, user stats, serializers."""
import logging
import math

import httpx
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import get_settings
from .models import Match, MatchStatus, Rating, Shift, User
from .schemas import ShiftOut, UserOut

logger = logging.getLogger("shiftmatch")
settings = get_settings()


# ---------------------------------------------------------------- SMS
def send_otp_sms(phone: str, code: str) -> bool:
    """MSG91 se OTP bhejo. Key nahi hai to sirf log hota hai (dev mode) — SMS nahi jaata."""
    if not settings.msg91_api_key:
        logger.warning("MSG91_API_KEY not set; OTP for %s is %s (dev only)", phone, code)
        return False
    try:
        resp = httpx.post(
            "https://control.msg91.com/api/v5/otp",
            params={"template_id": settings.msg91_template_id, "mobile": phone.lstrip("+"), "otp": code},
            headers={"authkey": settings.msg91_api_key},
            timeout=10,
        )
        resp.raise_for_status()
        return True
    except Exception:
        logger.exception("MSG91 OTP send failed for %s", phone)
        return False


# ---------------------------------------------------------------- Stats
def user_stats(db: Session, user: User) -> dict:
    rating_avg, rating_count = db.execute(
        select(func.avg(Rating.stars), func.count(Rating.id)).where(Rating.ratee_id == user.id)
    ).one()
    attended = db.scalar(
        select(func.count(Match.id)).where(Match.worker_id == user.id, Match.status == MatchStatus.attended)
    ) or 0
    no_show = db.scalar(
        select(func.count(Match.id)).where(Match.worker_id == user.id, Match.status == MatchStatus.no_show)
    ) or 0
    total = attended + no_show
    return {
        "rating_avg": round(float(rating_avg), 2) if rating_avg is not None else None,
        "rating_count": int(rating_count or 0),
        "show_up_rate": round(attended / total, 3) if total else None,
        "shifts_completed": int(attended),
    }


def to_user_out(db: Session, user: User) -> UserOut:
    return UserOut(
        id=user.id, phone=user.phone, role=user.role, name=user.name, city=user.city,
        area=user.area, photo_url=user.photo_url, skills=user.skills or [],
        languages=user.languages or [], expected_day_rate_inr=user.expected_day_rate_inr,
        business_name=user.business_name, business_type=user.business_type,
        **user_stats(db, user),
    )


def slots_filled(db: Session, shift_id: str) -> int:
    return db.scalar(
        select(func.count(Match.id)).where(
            Match.shift_id == shift_id,
            Match.status.in_([MatchStatus.matched, MatchStatus.confirmed, MatchStatus.attended]),
        )
    ) or 0


def to_shift_out(db: Session, shift: Shift, score: float | None = None) -> ShiftOut:
    return ShiftOut(
        id=shift.id, employer_id=shift.employer_id,
        employer_business_name=shift.employer.business_name if shift.employer else None,
        title=shift.title, category=shift.category, description=shift.description,
        date=shift.date, start_time=shift.start_time, end_time=shift.end_time,
        city=shift.city, area=shift.area, lat=shift.lat, lng=shift.lng,
        pay_inr=shift.pay_inr, slots=shift.slots, slots_filled=slots_filled(db, shift.id),
        required_skills=shift.required_skills or [], language=shift.language,
        status=shift.status, score=score, created_at=shift.created_at,
    )


# ---------------------------------------------------------------- Scoring
def _norm(values) -> set[str]:
    return {str(v).strip().lower() for v in (values or []) if str(v).strip()}


def _distance_km(lat1, lng1, lat2, lng2) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = math.radians(lat2 - lat1), math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def compatibility_score(db: Session, worker: User, shift: Shift, worker_lat=None, worker_lng=None) -> float:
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

    rate = user_stats(db, worker)["show_up_rate"]
    score += 10 * rate if rate is not None else 7

    return round(min(score, 100.0), 1)
