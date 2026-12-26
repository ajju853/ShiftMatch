"""Simple in-memory sliding-window rate limiter (G5 partial).

Single-process only: limits reset on restart and are not shared across
workers. Move to Redis before multi-instance production (documented in
docs/api/API_STANDARDS.md). Auth OTP limits already exist in the DB layer
(routers/auth.py) and are unchanged.
"""
import threading
import time
from collections import defaultdict, deque

from .errors import RATE_LIMIT_EXCEEDED, ApiException

# action -> (max requests, window seconds), per authenticated user
LIMITS: dict[str, tuple[int, int]] = {
    "swipe": (120, 60),
    "chat_send": (60, 60),
    "photo_upload": (20, 3600),
    "report": (20, 3600),
}

_hits: dict[str, deque] = defaultdict(deque)
_lock = threading.Lock()


def check_rate_limit(action: str, user_id: str) -> None:
    limit, window = LIMITS[action]
    now = time.monotonic()
    key = f"{action}:{user_id}"
    with _lock:
        bucket = _hits[key]
        while bucket and bucket[0] <= now - window:
            bucket.popleft()
        if len(bucket) >= limit:
            raise ApiException(
                429, RATE_LIMIT_EXCEEDED,
                f"Too many requests, try again later (limit {limit} per {window}s)",
                details={"action": action, "limit": limit, "window_seconds": window},
            )
        bucket.append(now)


def reset_rate_limits() -> None:
    """Test helper: clear all buckets."""
    with _lock:
        _hits.clear()
