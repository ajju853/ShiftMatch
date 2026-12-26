# ShiftMatch — Open Source Research
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Versions from backend/requirements.txt + package.json 2026-12-26. Licenses web-checked where noted in original research; **unverified** = check package LICENSE before redistribution.
## Backend used
FastAPI ≥0.115 MIT · Uvicorn ≥0.30 BSD-3 · SQLAlchemy ≥2.0 MIT · Alembic ≥1.13 MIT · Pydantic ≥2.7 MIT · python-jose ≥3.3 (slow maintenance/CVE history — PyJWT migration Phase 6, G4) · httpx ≥0.27 · psycopg ≥3.2 LGPL unverified · PostgreSQL 16 permissive · SQLite dev · pytest.
## Frontend used
React 18.2.0 / RN 0.73.4 MIT · react-native-web ^0.21.2 · TypeScript 5.3.3 · Zustand ^4.5 MIT · axios ^1.6.5 MIT · react-navigation ^6 · keychain ^8.2 · async-storage ^1.21 · gesture-handler/reanimated/screens/safe-area/vector-icons · Webpack5/Babel/Jest/ESLint/Prettier.
## Considered
PostGIS GPL-2.0-or-later as DB extension only if geo outgrows haversine · Redis 8 tri-license vs Valkey BSD-3 for WS pub/sub/rate limits at multi-instance scale · Razorpay SDK unverified + proprietary service · FCM proprietary terms, SDK Apache-2.0 unverified · MSG91 proprietary ₹0.25/OTP · PyJWT MIT recommended.
## Policy
Permissive preferred; copyleft only as separate service/extension; no AGPL/SSPL linked; pin versions; npm/pip audit in CI Planned (G12).
