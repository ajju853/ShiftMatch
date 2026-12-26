# ShiftMatch — Business Rules
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

- **BR-001 Workers never pay.** No fee/deposit/premium/deduction ever.
- **BR-002 Fee only on attended**, exactly once (unique fees.match_id), ₹149–249 default ₹199, config range-validated, changes affect future fees only.
- **BR-003 Swipe ≠ match:** like→pending_employer; pass→withdrawn; re-like reopens same row (unique worker+shift).
- **BR-004 Match ≠ booking:** accept→matched/standby; reconfirm→confirmed. Attendance allowed from matched without reconfirm (v1, revisit).
- **BR-005 Booking ≠ attendance:** only employer marking on/after date settles attended/no_show.
- **BR-006 Slots hard:** matched/confirmed ≤ slots; overflow→standby, never overbook. Patch slots below filled not blocked (gap).
- **BR-007 Standby order** = accept order; cancel promotes #1 + renumbers; reject/cancel of standby may leave gaps (G7).
- **BR-008 Reconfirm window:** matched only, 3 days before→shift day.
- **BR-009 Cancellation:** either party, active states; shift cancel cascades; no cancellation fee v1 (policy Planned).
- **BR-010 No-show:** no fee, no worker monetary penalty; show-up rate falls.
- **BR-011 Chat gate:** matched/confirmed/attended pair only; phone hidden pre-match intent violated by G1 until Phase 3.
- **BR-012 Ratings:** attended only, both sides once, 1–5; not in score.
- **BR-013 No wage routing v1.**
- **BR-014 One match per worker per shift;** history of withdraw/reject not kept.
- **BR-015 Ownership/role checks** on all mutations; G2 unauthenticated shift read is the exception.
- **BR-016 OTP discipline:** +91 mobile, 6-digit, 5-min TTL, 5 attempts, 3 req/10min, hashed, dev_otp dev-only.
- **BR-017 Shift validity:** future date, end>start, pay ₹100–100,000, slots 1–500, title 3–160. Sub-minimum-wage block Planned.
- **BR-018 Super-like = priority, not guarantee;** never paid.
- **BR-019 One role per phone account;** admin seeded only.
- **BR-020 Availability conflict blocks accept** (409), does not merely warn.
- **BR-021 Match expiration:** pending 48h (config) or shift start.
- **BR-022 Account deletion** anonymises PII, retains fee records.
- **BR-023 Suspended user** cannot login/refresh/use token; **hidden shift** leaves feed, data retained.
- **BR-024 Webhook/payment idempotency:** event_id and idempotency_key dedupe; refund returns fees to owed.
Validation mapping: [../validation/VALIDATION_MATRIX.md](../validation/VALIDATION_MATRIX.md)
