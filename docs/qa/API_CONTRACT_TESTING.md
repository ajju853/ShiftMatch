# ShiftMatch — API Contract Testing
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

**Planned Phase 3** (spot-check done Phase 1 gate found G1/G2/G9/G10). Per endpoint assert: required fields, no unexpected/internal fields, types/nullability/enums, sensitive fields absent (phone pre-match G1), error code+status from catalog, unknown input rejected (G9), auth required (G2), role-scoped patch (G8). Snapshot OpenAPI diff in CI. Frontend tsc+smoke against changed DTOs.
