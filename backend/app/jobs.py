"""Scheduled jobs entrypoint (GAP-007).

Expiry + reconfirm reminders ab actually chalte hain — cron/systemd timer se:

    */15 * * * * cd /path/to/backend && .venv/bin/python -m app.jobs

Dono jobs idempotent hain (expiry state-based hai, reminders dedupe hote
hain), isliye double-run ya missed-run ke baad catch-up safe hai. Koi
Celery/Redis nahi — ek process, ek cron line (solo-dev scale ke liye sahi).
Exit code 0 = sab theek, 1 = koi job fail (cron mail/alert ke liye).
"""
import argparse
import logging
import sys

from sqlalchemy.orm import Session

from .database import SessionLocal
from .services import expire_stale_matches, send_reconfirm_reminders

logger = logging.getLogger("shiftmatch.jobs")


def purge_expired_auth_rows(db: Session) -> dict:
    """Retention (SEC-14): OTP rows (phone PII) die 7 days after expiry;
    revoked/expired refresh + denylist rows die 30 days after expiry."""
    from datetime import datetime, timedelta, timezone

    from sqlalchemy import delete

    from .models import OtpCode, RefreshToken, RevokedAccessToken

    now = datetime.now(timezone.utc)
    otp = db.execute(delete(OtpCode).where(
        OtpCode.expires_at < now - timedelta(days=7))).rowcount or 0
    refresh = db.execute(delete(RefreshToken).where(
        RefreshToken.expires_at < now - timedelta(days=30))).rowcount or 0
    denied = db.execute(delete(RevokedAccessToken).where(
        RevokedAccessToken.expires_at < now)).rowcount or 0
    db.commit()
    return {"otp_purged": otp, "refresh_purged": refresh,
            "denylist_purged": denied}


def run_jobs(db: Session) -> dict:
    """Saare periodic jobs ek baar chalao. Counts return karo (testable)."""
    expired = expire_stale_matches(db)
    reminders = send_reconfirm_reminders(db)
    purged = purge_expired_auth_rows(db)
    result = {"expired_matches": expired, "reconfirm_reminders": reminders,
              **purged}
    logger.info("jobs done: %s", result)
    return result


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m app.jobs",
        description="Run ShiftMatch periodic jobs once (match expiry + "
                    "reconfirm reminders). Schedule with cron every 15 min.")
    parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO)
    db = SessionLocal()
    try:
        result = run_jobs(db)
    except Exception:
        logger.exception("scheduled jobs failed")
        return 1
    finally:
        db.close()
    print(f"expired_matches={result['expired_matches']} "
          f"reconfirm_reminders={result['reconfirm_reminders']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
