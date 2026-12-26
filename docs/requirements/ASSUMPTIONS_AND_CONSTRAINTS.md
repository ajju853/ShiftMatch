# ShiftMatch — Assumptions & Constraints
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

## Assumptions (validate)
Pune agencies will pay ₹149–249/attended shift; show-up beats WhatsApp groups; ~300 workers onboardable per corridor; same-day direct UPI satisfies workers; one corridor reaches liquidity. All estimates until pre-sales/concierge test.
## Constraints
Solo operator (Ajju approves big decisions/spend); no push/deploy/real credentials/payments/SMS without Ajju; RN 0.73.4 (old — upgrade is a project); no android/ios folders yet; SQLite dev/Postgres prod; single-instance WS; MSG91 DLT + Razorpay onboarding are business-owner actions; GitHub App cannot push workflow files (CI fix manual, G12); migrations for every DB change; never report unverified work complete.
## Out of scope v1
Wage routing/payroll, background checks, training, fill guarantee, national launch, worker fees, Aadhaar storage, iOS release.
