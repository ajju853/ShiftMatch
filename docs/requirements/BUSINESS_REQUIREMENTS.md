# ShiftMatch — Business Requirements
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

- **BRQ-001** Workers never pay — trust/anti-scam positioning (WORKER-005).
- **BRQ-002** Revenue only per attendance-confirmed filled shift ₹149–249 (default ₹199); aligns fee with employer value, no charge for no-show.
- **BRQ-003** Beachhead Pune × event/promoter, one corridor first; cafe second; Mumbai second city.
- **BRQ-004** No wage routing v1 — avoids payroll/GST-on-wages/classification until volume justifies; employer pays worker directly same-day UPI expectation stated on card.
- **BRQ-005** Reliability over volume: standby, reconfirm, show-up rate are the sellable product; sell reliability not swipe.
- **BRQ-006** Anti-bypass by per-shift value (standby replacement, payment record, reliability, repeat booking Planned), not by hiding everything forever — phone hidden pre-match is the boundary (G1 fix Phase 3).
- **BRQ-007** Validation before scale: agency pre-sales + concierge show-up test (targets in PRODUCT_VISION, estimates).
- **BRQ-008** Compliance before charging: DPDP, Play Store deletion/privacy, MSG91 DLT, Razorpay onboarding, legal check on aggregator/GST (Ajju business-owner actions, Phase 7).
- **BRQ-009** Zero/low burn: solo-operable, single VPS + Postgres target, sandbox/stubs until real onboarding.
Rules: [BUSINESS_RULES](BUSINESS_RULES.md) · Market: [MARKET_RESEARCH](MARKET_RESEARCH.md)
