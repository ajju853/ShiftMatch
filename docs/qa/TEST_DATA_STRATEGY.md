# ShiftMatch — Test Data Strategy
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Seed: 32 fictional workers / 12 employers / 56 shifts (Baner–Hinjewadi–Wakad + Koregaon Park–Viman Nagar–Kharadi; promoter/usher/event_hospitality/cafe), swipes/matches/messages/reviews/fees/disputes, idempotent, ENV=prod refuses (exit 1 verified), phones fictional +91 98xxxxxxxx style, is_seed=True, admin ADMIN_PHONE or fictional dev +919800009999. Tests use isolated DB fixtures (conftest), never prod data, no real credentials. Planned: contract-test fixtures per endpoint, perf dataset scale-up with measured timings.
