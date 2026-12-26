# ShiftMatch — QA Strategy
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Evidence rule: real dated counts in TEST_RESULTS.md only; never edit failure into pass. Current: backend pytest **45 passed** (coordinator re-ran 2026-12-26; 24 core + 21 Phase 1), Jest 4/4, smoke 19/19, tsc/lint clean (Phase 1 core record). Suites: backend/tests test_auth, test_shifts, test_match_flow, test_chat, test_phase2; __tests__/storage.test.ts; scripts/smoke-test.mjs.
Pyramid: unit/service + API integration (TestClient, file SQLite) now; contract tests Phase 3; E2E journeys Phase 4; security/concurrency/perf Phase 6; Android device Phase 5. Every phase gate: implementation + tests run + API contract check + optimization review + records updated.
