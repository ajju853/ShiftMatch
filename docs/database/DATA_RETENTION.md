# ShiftMatch — Data Retention
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

| Data | Retention | Status |
|---|---|---|
| Account PII | Until deletion → anonymised (AUTH-006) | Implemented |
| Fee/invoice/payment records | Retained after deletion for tax/accounting; exact period needs CA advice | Partial — period TBD |
| OTP codes | 5-min TTL; purge job Planned | Partial |
| Refresh tokens | 30d expiry/revoked; purge Planned | Partial |
| Messages/chat | Retained for dispute/safety; user deletion anonymises identity | Policy TBD |
| Audit logs | Append-only, never deleted | Implemented |
| Notifications | No purge yet | Planned |
| Seed data | Dev only, is_seed marked, prod-refused | Implemented |
DPDP duties (notice/consent/erasure, breach 72h) mostly commence 13 May 2027 per research — build now; not legal advice.
