"""Booking lifecycle serialisation (Phase 11 QA fix).

Accept/bulk-accept already held a process lock; cancel, reconfirm,
attendance, contest, check-in/out, swipe, shift pause/resume/cancel/patch,
account deletion and admin dispute/fee actions mutated the same state
without it, so races (cancel-vs-accept overshooting capacity, double
attendance, double check-in, simultaneous cancels) could 500 or corrupt
state. All of those handlers now share one re-entrant lock.

Scope honesty: this serialises a SINGLE process. Multi-process/Postgres
safety additionally relies on unique constraints (with IntegrityError
handling in chat/payments/safety), partial unique indexes (open contest /
open report), and SELECT ... FOR UPDATE on the shift row in
accept/bulk-accept. Run one API worker, or move booking transitions to
row locks, before scaling horizontally.
"""
import threading
from functools import wraps

booking_lock = threading.RLock()


def booking_serialized(fn):
    """Decorator: run a sync endpoint under booking_lock.

    Applied below @router.post; functools.wraps keeps the signature
    FastAPI inspects for dependencies/body params.
    """
    @wraps(fn)
    def wrapper(*args, **kwargs):
        with booking_lock:
            return fn(*args, **kwargs)

    return wrapper
