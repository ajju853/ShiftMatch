# ShiftMatch — Frontend API Contract
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Client src/api typed by src/types/api.ts mirroring schemas.py; base URL src/constants/config.ts (localhost:8000 web/iOS sim, 10.0.2.2:8000 Android emulator, LAN IP real phone). Bearer access token; 401→one refresh→login. Phase 3 DTO/error-code changes must land with frontend type updates + tsc + smoke in same phase. Frontend must never rely on phone pre-match (G1), dev_otp in prod, or unknown-field tolerance (G9). See [../api/API_SPECIFICATION.md](../api/API_SPECIFICATION.md).
