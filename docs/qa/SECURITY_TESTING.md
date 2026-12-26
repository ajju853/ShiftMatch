# ShiftMatch — Security Testing
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Planned Phase 6 OWASP-style: IDOR every endpoint, worker→admin escalation, OTP abuse/SMS pumping, injection, WS auth + mid-connection recheck (G6), rate limits (G5), CORS/secrets (G3), webhook HMAC, upload validation, G1/G2/G8 regression. Existing: role/ownership 403 tests, WS 4401/4403, suspended login block. High findings fixed or Ajju-accepted explicitly.
