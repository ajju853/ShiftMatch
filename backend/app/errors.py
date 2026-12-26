"""Machine-readable API errors (G10).

Every error response body is:
    {"error": {"code": <CODE>, "message": <str>, "details": {...}?},
     "detail": <str>}
`detail` is kept alongside for backward compatibility: the shipped frontend
(src/api/client.ts) and smoke script read `detail`. New clients must read
`error.code`. See docs/api/API_ERROR_CATALOG.md.
"""
from fastapi import HTTPException

VALIDATION_ERROR = "VALIDATION_ERROR"
AUTHENTICATION_REQUIRED = "AUTHENTICATION_REQUIRED"
PERMISSION_DENIED = "PERMISSION_DENIED"
RESOURCE_NOT_FOUND = "RESOURCE_NOT_FOUND"
RESOURCE_CONFLICT = "RESOURCE_CONFLICT"
RATE_LIMIT_EXCEEDED = "RATE_LIMIT_EXCEEDED"
SHIFT_CAPACITY_FULL = "SHIFT_CAPACITY_FULL"  # reserved: accept -> standby today
AVAILABILITY_CONFLICT = "AVAILABILITY_CONFLICT"
MATCH_EXPIRED = "MATCH_EXPIRED"
BOOKING_INVALID_STATE = "BOOKING_INVALID_STATE"
PAYMENT_VERIFICATION_FAILED = "PAYMENT_VERIFICATION_FAILED"
INTERNAL_SERVER_ERROR = "INTERNAL_SERVER_ERROR"
# Phase 4B (GAP-002/003/005/006) specific codes
SHIFT_NOT_EDITABLE = "SHIFT_NOT_EDITABLE"
SHIFT_IN_PAST = "SHIFT_IN_PAST"
SHIFT_NOT_OPEN = "SHIFT_NOT_OPEN"
PAY_DECREASE_NOT_ALLOWED = "PAY_DECREASE_NOT_ALLOWED"
SLOTS_BELOW_FILLED = "SLOTS_BELOW_FILLED"
SHIFT_SCHEDULE_LOCKED = "SHIFT_SCHEDULE_LOCKED"
WORKER_UNAVAILABLE = "WORKER_UNAVAILABLE"
CANCELLATION_REASON_REQUIRED = "CANCELLATION_REASON_REQUIRED"
CONTEST_WINDOW_CLOSED = "CONTEST_WINDOW_CLOSED"
FEE_NOT_WAIVABLE = "FEE_NOT_WAIVABLE"
# Phase 9 codes
USER_BLOCKED = "USER_BLOCKED"
SHIFT_PAUSED = "SHIFT_PAUSED"
CHECKIN_INVALID_STATE = "CHECKIN_INVALID_STATE"
REPORT_ALREADY_OPEN = "REPORT_ALREADY_OPEN"
PROVIDER_UNAVAILABLE = "PROVIDER_UNAVAILABLE"  # Phase 11: upstream timeout/down -> 502

ALL_CODES = {
    VALIDATION_ERROR, AUTHENTICATION_REQUIRED, PERMISSION_DENIED,
    RESOURCE_NOT_FOUND, RESOURCE_CONFLICT, RATE_LIMIT_EXCEEDED,
    SHIFT_CAPACITY_FULL, AVAILABILITY_CONFLICT, MATCH_EXPIRED,
    BOOKING_INVALID_STATE, PAYMENT_VERIFICATION_FAILED, INTERNAL_SERVER_ERROR,
    SHIFT_NOT_EDITABLE, SHIFT_IN_PAST, SHIFT_NOT_OPEN,
    PAY_DECREASE_NOT_ALLOWED, SLOTS_BELOW_FILLED, SHIFT_SCHEDULE_LOCKED,
    WORKER_UNAVAILABLE, CANCELLATION_REASON_REQUIRED, CONTEST_WINDOW_CLOSED,
    FEE_NOT_WAIVABLE, USER_BLOCKED, SHIFT_PAUSED, CHECKIN_INVALID_STATE,
    REPORT_ALREADY_OPEN, PROVIDER_UNAVAILABLE,
}

_STATUS_DEFAULTS = {
    400: VALIDATION_ERROR,
    401: AUTHENTICATION_REQUIRED,
    403: PERMISSION_DENIED,
    404: RESOURCE_NOT_FOUND,
    405: VALIDATION_ERROR,
    409: RESOURCE_CONFLICT,
    413: VALIDATION_ERROR,
    422: VALIDATION_ERROR,
    429: RATE_LIMIT_EXCEEDED,
    500: INTERNAL_SERVER_ERROR,
    502: PROVIDER_UNAVAILABLE,
}


class ApiException(HTTPException):
    """HTTPException carrying an explicit machine error code."""

    def __init__(self, status_code: int, code: str, message: str,
                 details: dict | None = None):
        super().__init__(status_code=status_code, detail=message)
        self.code = code
        self.details = details


def code_for(status_code: int, message: str) -> str:
    """Fallback classification for plain HTTPException raise sites."""
    msg = message.lower()
    if "state expired" in msg or "match expired" in msg:
        return MATCH_EXPIRED
    if "overlapping shift" in msg:
        return AVAILABILITY_CONFLICT
    if "webhook signature" in msg:
        return PAYMENT_VERIFICATION_FAILED
    if status_code == 400 and (
        msg.startswith("cannot accept") or msg.startswith("cannot reject")
        or msg.startswith("cannot reconfirm") or msg.startswith("cannot cancel")
        or msg.startswith("cannot mark attendance")
        or "rating is allowed only" in msg or "already rated" in msg
        or "reconfirmation opens" in msg or "shift date has passed" in msg
        or "attendance can be marked" in msg
        or "not open for swiping" in msg
    ):
        return BOOKING_INVALID_STATE
    if status_code == 400 and (
        "already paid" in msg or "already closed" in msg
        or msg.startswith("cannot pay") or msg.startswith("cannot approve")
        or msg.startswith("cannot process") or "refund sirf" in msg
    ):
        return RESOURCE_CONFLICT
    return _STATUS_DEFAULTS.get(status_code, INTERNAL_SERVER_ERROR if status_code >= 500 else VALIDATION_ERROR)


def error_body(code: str, message: str, details: dict | None = None) -> dict:
    error: dict = {"code": code, "message": message}
    if details:
        error["details"] = details
    return {"error": error, "detail": message}
