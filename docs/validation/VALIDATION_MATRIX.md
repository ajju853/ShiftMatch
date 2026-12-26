# ShiftMatch — Validation Matrix
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Rule → implementation layer → test. Layers FE/API/Service/DB.
| Rule | FE | API | Service | DB | Test |
|---|---|---|---|---|---|
| Phone/OTP discipline BR-016 | format | regex/len | TTL/attempts/rate | otp_codes hash | test_auth |
| Role/ownership BR-015 | hide UI | deps | owner checks | role enum | auth/shifts/match tests |
| Shift validity BR-017 | form | bounds | past/end>start | enums | test_shifts |
| Slots hard BR-006 | — | — | lock+recount | — | concurrency test_phase2 |
| Standby/promotion BR-007 | — | — | promote+renumber | status enum | test_match_flow |
| Reconfirm window BR-008 | disable | — | window check | reconfirmed_at | test_match_flow |
| Fee once BR-002 | — | — | attendance only | UQ match_id | test_match_flow |
| Chat gate BR-011 | hide | deps | status+party | — | test_chat |
| Conflict block BR-020 | editor Planned | windows bounds | overlap 409 | availability rows | test_phase2 |
| Expiry BR-021 | — | — | expire service | status expired | test_phase2 |
| Payment HMAC/idempotency | — | headers | verify+dedupe | UQ event/key | test_phase2 |
| Photo type/size | picker Planned | multipart | validate | photo_url | test_phase2 |
| Unknown fields / phone leak / role patch | types | **Phase 3** | **Phase 3** | — | contract tests Planned |
