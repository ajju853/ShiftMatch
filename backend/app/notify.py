"""In-app notifications + push dispatch (Phase 9).

Har notification DB me banti hai; preference off hai to category skip.
Push: user ke registered device tokens par provider se bhejte hain.
Failure kabhi fatal nahi: device.failure_count/last_error aur
notification.push_status/push_error me record hota hai.
"""
import logging
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .models import DeviceToken, Notification, NotificationPreference
from .push import get_push_provider

logger = logging.getLogger("shiftmatch.notify")

# SEC-08: notification.data is echoed to clients and pushed to FCM; only
# ids/status/codes/amounts may ride along -- never free text (cancel
# notes, dispute resolutions), phone numbers or chat content.
DATA_ALLOWLIST = {
    "match_id", "shift_id", "worker_id", "dispute_id", "fee_id",
    "invoice_id", "event_id", "reason", "cancelled_by", "status",
    "amount_inr", "expected_paise", "received_amount", "received_currency",
    "late_cancellation", "attended", "contest_deadline", "checked_in_at",
    "checked_out_at", "changed_fields", "fee_outcome",
}


def sanitize_data(data: dict | None) -> dict:
    return {k: v for k, v in (data or {}).items() if k in DATA_ALLOWLIST}

# notification type -> preference field
PREF_FOR_TYPE = {
    "new_candidate": "new_candidate",
    "match_accepted": "match_updates",
    "standby_promoted": "match_updates",
    "attendance_marked": "match_updates",
    "reconfirm_reminder": "reminders",
    "fee_created": "fee_alerts",
    "dispute_resolved": "dispute_alerts",
    "match_cancelled": "match_updates",
    "shift_cancelled": "match_updates",
    "shift_updated": "match_updates",
    "match_rejected": "match_updates",
    "standby_skipped": "match_updates",
    "attendance_contested": "dispute_alerts",
    "fee_waived": "fee_alerts",
    "fee_released": "fee_alerts",
    "payment_quarantined": "fee_alerts",
    "shift_paused": "match_updates",
    "shift_resumed": "match_updates",
    "worker_checked_in": "match_updates",
    "worker_checked_out": "match_updates",
}


def get_prefs(db: Session, user_id: str) -> NotificationPreference:
    prefs = db.get(NotificationPreference, user_id)
    if prefs is None:
        prefs = NotificationPreference(user_id=user_id)
        try:
            with db.begin_nested():  # savepoint: parallel first-notification
                db.add(prefs)        # for same user must not 500 the caller
                db.flush()
        except IntegrityError:
            db.expunge(prefs)
            prefs = db.get(NotificationPreference, user_id)
    return prefs


def _dispatch_push(db: Session, notif: Notification, user_id: str,
                   title: str, body: str, data: dict) -> None:
    devices = db.scalars(select(DeviceToken).where(
        DeviceToken.user_id == user_id)).all()
    if not devices:
        notif.push_status = "no_device"
        return
    provider = get_push_provider()
    sent = 0
    errors: list[str] = []
    for device in devices:
        try:
            ok = provider.send_to_token(device.token, title, body, data)
        except Exception:  # provider bug bhi notification nahi rokega
            ok = False
            # Generic only: exception text can carry provider internals /
            # tokens and push_error is returned to the user (SEC-08).
            errors.append("push provider error")
            logger.exception("push dispatch failed user=%s", user_id)
        if ok:
            sent += 1
            device.last_seen_at = datetime.now(timezone.utc)
        else:
            device.failure_count = (device.failure_count or 0) + 1
            device.last_error = errors[-1] if errors else "provider returned failure"
            if not errors:
                errors.append("provider returned failure")
    db.flush()
    if sent:
        notif.push_status = "sent"
        notif.push_error = "; ".join(errors)[:500] if errors else None
    else:
        notif.push_status = "failed"
        notif.push_error = ("; ".join(errors) or "push failed")[:500]


def create_notification(db: Session, user_id: str, type_: str, title: str,
                        body: str = "", data: dict | None = None,
                        force: bool = False) -> Notification | None:
    """Notification banao (caller commit karega). Preference off -> None.

    force=True (cancellation, GAP-005): counterpart ko HAMESHA in-app
    notification milegi, category preference off ho tab bhi. Push ab bhi
    push_enabled preference ka samman karta hai."""
    prefs = get_prefs(db, user_id)
    pref_field = PREF_FOR_TYPE.get(type_)
    if not force and pref_field and not getattr(prefs, pref_field, True):
        return None
    data = sanitize_data(data)
    notif = Notification(user_id=user_id, type=type_, title=title, body=body,
                         data=data)
    db.add(notif)
    db.flush()
    if prefs.push_enabled:
        try:
            _dispatch_push(db, notif, user_id, title, body, data)
        except Exception:
            logger.exception("push dispatch crashed for user %s", user_id)
            notif.push_status = "failed"
            notif.push_error = "dispatch error"
    else:
        notif.push_status = "disabled"
    db.flush()
    return notif
