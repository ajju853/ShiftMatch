# ShiftMatch — API Error Catalog
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

**Implemented (Phase 4 API Engineering, 2026-12-26, G10 fixed):** every error returns
`{"error": {"code": "…", "message": "…", "details": {...}?}, "detail": "message"}`.
`detail` is kept for backward compatibility with the shipped frontend/smoke script
(ADR-013 in `ARCHITECTURE_DECISIONS.md`); new clients read `error.code`.
Validation errors carry `details.errors[]` (`loc`/`msg`/`type`). Unknown routes
(404) and wrong methods (405 → VALIDATION_ERROR) use the same envelope; unhandled
errors return 500 INTERNAL_SERVER_ERROR with no internals. Contract tests:
`backend/tests/test_contracts.py`.
| Code | HTTP | Meaning / raised when |
|---|---|---|
| VALIDATION_ERROR | 422/400 | Schema bounds, phone regex, past date, end≤start, unknown fields (G9) |
| AUTHENTICATION_REQUIRED | 401 | Missing/expired/revoked token, refresh reuse |
| PERMISSION_DENIED | 403 | Role/ownership/chat-gate/admin-only |
| RESOURCE_NOT_FOUND | 404 | Shift/match/user/invoice absent (or not visible) |
| RESOURCE_CONFLICT | 409 | Generic state/idempotency conflict |
| RATE_LIMIT_EXCEEDED | 429 | OTP 3/10min, 5 attempts; future per-IP limits G5 |
| SHIFT_CAPACITY_FULL | 409 | Accept when slots full and standby not applicable (today: standby instead — code reserved for hard-full paths) |
| AVAILABILITY_CONFLICT | 409 | Overlapping confirmed shift blocks accept (today 409 detail) |
| MATCH_EXPIRED | 400/409 | Action on expired pending match |
| BOOKING_INVALID_STATE | 400/409 | Reconfirm/attendance/rating in wrong state/window |
| PAYMENT_VERIFICATION_FAILED | 400 | Webhook HMAC mismatch |
| INTERNAL_SERVER_ERROR | 500 | Unhandled; no internals leaked |
| PROVIDER_UNAVAILABLE | 502 | Upstream provider (payment/storage) timeout or down; state untouched, safe to retry (Phase 11) |
Mapping: explicit `ApiException` at specific sites (webhook signature, rate limits,
role-scoped patch) plus status/message classification in `backend/app/errors.py`
for the remaining raise sites. SHIFT_CAPACITY_FULL is reserved: accept goes to
standby instead of hard-failing, so no endpoint raises it today. Contract tests
assert code+status per endpoint ([../qa/API_CONTRACT_TESTING.md](../qa/API_CONTRACT_TESTING.md)).
