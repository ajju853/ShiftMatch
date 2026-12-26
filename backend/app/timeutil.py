"""Timezone convention (GAP-001) — read this before touching shift times.

ShiftMatch operates in one corridor (Pune) in **Asia/Kolkata (IST, UTC+5:30)**:

- ``Shift.date`` + ``Shift.start_time``/``end_time`` are naive IST wall-clock
  values exactly as the employer typed them. The API sends/receives them
  unchanged and documents them as IST (``ShiftOut.timezone == "Asia/Kolkata"``).
- Every comparison of a shift date/time against "now" MUST go through the
  helpers here, which interpret that wall-clock in IST and compare aware
  datetimes. Never use ``date.today()`` / naive ``datetime.now()`` for shift
  logic: on a UTC server "today" flips at 05:30 IST and shift starts would
  be read 5h30m late.
- Audit/event timestamps (``created_at``, ``attendance_at``, ``paid_at`` ...)
  stay UTC-aware in the DB; convert to IST only for display/decisions that
  are defined in IST (e.g. "shift date is today").
"""
from datetime import date as _date
from datetime import datetime, time as _time, timezone
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")
TIMEZONE_NAME = "Asia/Kolkata"


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def now_ist() -> datetime:
    """Current instant as an aware IST datetime, regardless of server TZ."""
    return datetime.now(IST)


def today_ist() -> _date:
    """Today's calendar date in IST, regardless of server TZ."""
    return now_ist().date()


def as_utc(dt: datetime) -> datetime:
    """Aware UTC view of a stored timestamp (naive rows are legacy UTC)."""
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


def shift_start_ist(shift_date: _date, start_time: _time | None) -> datetime:
    """Aware IST instant a shift starts (date + start_time are IST wall-clock)."""
    return datetime.combine(shift_date, start_time or _time.min, tzinfo=IST)


def shift_end_ist(shift_date: _date, end_time: _time | None) -> datetime:
    return datetime.combine(shift_date, end_time or _time.max, tzinfo=IST)


def shift_start_of(shift) -> datetime:
    return shift_start_ist(shift.date, shift.start_time)


def shift_end_of(shift) -> datetime:
    return shift_end_ist(shift.date, shift.end_time)


def is_shift_over(shift, now: datetime | None = None) -> bool:
    """True once the shift has ended (IST). A shift in progress is not over:
    same-day fill-in acceptance stays possible until end_time."""
    return shift_end_of(shift) <= (now or now_ist())


def is_shift_past_date(shift, now: datetime | None = None) -> bool:
    """True when the shift's IST calendar date is before today (IST)."""
    return shift.date < (now or now_ist()).astimezone(IST).date()


def hours_until_start(shift, now: datetime | None = None) -> float:
    return (shift_start_of(shift) - (now or now_ist())).total_seconds() / 3600
