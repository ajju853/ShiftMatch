"""Platform config (Phase 9, GAP-028 lite): admin-editable key-value
settings in DB, read by fee/contest logic with env defaults.

Known keys only (unknown keys are rejected, never silently stored):
- fee_per_filled_shift_inr: employer fee, approved range 149-249.
- attendance_contest_hours: contest window, 1-720 hours.
DB value wins; absent row -> env/settings default.
"""
from sqlalchemy.orm import Session

from .config import get_settings
from .models import PlatformConfig

# key -> (min, max, settings attribute for the default)
CONFIG_KEYS: dict[str, tuple[int, int, str]] = {
    "fee_per_filled_shift_inr": (149, 249, "fee_per_filled_shift_inr"),
    "attendance_contest_hours": (1, 720, "attendance_contest_hours"),
}


def config_default(key: str) -> int:
    return int(getattr(get_settings(), CONFIG_KEYS[key][2]))


def get_config_int(db: Session, key: str) -> int:
    row = db.get(PlatformConfig, key)
    if row is None or row.value is None:
        return config_default(key)
    try:
        value = int(row.value)
    except (TypeError, ValueError):
        return config_default(key)
    # BH-20: a corrupt/manually-edited DB row must not escape the approved
    # range (fee 99999 would bill employers far beyond 149-249).
    lo, hi, _ = CONFIG_KEYS[key]
    return max(lo, min(hi, value))


def fee_per_filled_shift(db: Session) -> int:
    return get_config_int(db, "fee_per_filled_shift_inr")


def attendance_contest_hours(db: Session) -> int:
    return get_config_int(db, "attendance_contest_hours")


def validate_config_value(key: str, value) -> int:
    """Raise ValueError with a client-safe message on bad key/value."""
    if key not in CONFIG_KEYS:
        raise ValueError(
            f"Unknown config key '{key}'. Known keys: {sorted(CONFIG_KEYS)}")
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError(f"Config '{key}' must be an integer")
    lo, hi, _ = CONFIG_KEYS[key]
    if not lo <= value <= hi:
        raise ValueError(f"Config '{key}' must be between {lo} and {hi}")
    return value


def all_config(db: Session) -> list[dict]:
    out = []
    for key in sorted(CONFIG_KEYS):
        row = db.get(PlatformConfig, key)
        out.append({
            "key": key,
            "value": get_config_int(db, key),
            "default_value": config_default(key),
            "source": "database" if row is not None else "default",
            "updated_at": row.updated_at if row is not None else None,
        })
    return out
