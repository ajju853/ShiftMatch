# ShiftMatch — API Standards
> Status key: **Implemented** = in code 2026-12-26 (Phase 4 API Engineering; backend 58 tests pass incl. 13 contract tests) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Implemented: REST JSON, explicit Pydantic response DTOs only (never ORM
serialization), Bearer JWT, status codes 200/201/400/401/403/404/405/409/413/
422/429/500, error envelope `{"error": {"code", "message", "details"?},
"detail": message}` (G10 fixed, ADR-013), OpenAPI at /docs, idempotency keys
where money/messages/webhooks involved.

- **Privacy (G1, ADR-015):** no phone/expected-rate pre-match; candidates expose
  `WorkerPublicOut` only; phone only in `MatchOut.counterpart_phone` after
  acceptance (matched/confirmed/attended/no_show).
- **Auth/visibility (G2):** shift detail requires auth; hidden/cancelled = 404
  to non-owner/non-admin.
- **Input strictness (G8/G9):** role-scoped profile patch (cross-role fields
  rejected 422), photo only via upload endpoint, unknown fields rejected 422
  (`extra=forbid` on every input DTO).
- **Error codes:** [API_ERROR_CATALOG](API_ERROR_CATALOG.md); HTTP statuses
  unchanged from pre-Phase-4.
- **Pagination (ADR-016):** `limit`/`offset` query + `X-Total-Count` header;
  bare-array bodies kept for frontend compatibility.
- **Rate limits (G5 partial):** in-memory per-user sliding window,
  single-process (Redis before multi-instance): OTP request 3/10min + 5 verify
  attempts (DB-backed), swipe 120/min, chat send 60/min (REST + WS close 4429),
  photo upload 20/hour, all 429 `RATE_LIMIT_EXCEEDED`.
- **Performance (G11):** eager/bulk loading in list serializers; measured at
  20 items: feed 83 to 5, candidates 83 to 6, admin users 68 to 5, admin
  shifts 23 to 4, matches/mine 63 to 5 queries (notifications 2 to 3, added
  total-count query).
- **Versioning (ADR-014):** current unversioned API **is v1**; additive changes
  stay in v1, first breaking change ships as `/api/v2` alongside v1.
- **Contract tests:** `backend/tests/test_contracts.py` validates every
  endpoint's actual response (exact fields, types, nullability, enums, no
  secrets, error shape+code, pagination headers).

Conventions: plural nouns, verbs only for state transitions, IST dates, INR
integer rupees (paise only at payment provider boundary), UUID ids.
