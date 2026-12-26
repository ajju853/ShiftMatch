# ShiftMatch — Environments
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

| Env | DB | OTP | Payments | Push | Status |
|---|---|---|---|---|---|
| dev local | SQLite | dev_otp returned | sandbox | stub log | Implemented |
| docker local | Postgres 16 | dev | sandbox | stub | Implemented config |
| production | Postgres | MSG91 real (key+DLT pending) | Razorpay real (onboarding pending) | FCM real (pending) | **Planned Phase 7** |
Env vars: ENV, DATABASE_URL, JWT_SECRET (dev default G3 — must override, fail-fast Planned), ACCESS_TOKEN_MINUTES=30, REFRESH_TOKEN_DAYS=30, MSG91_API_KEY/TEMPLATE_ID, FEE_PER_FILLED_SHIFT_INR=199 (149–249), CORS_ORIGINS=* default G3, ADMIN_PHONE, MATCH_EXPIRY_HOURS=48, RAZORPAY_KEY_ID/WEBHOOK_SECRET sandbox, PUSH_PROVIDER=fcm_stub, UPLOAD_DIR=uploads. Frontend API URL src/constants/config.ts.
