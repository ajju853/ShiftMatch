# ShiftMatch — Regression Testing
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Full backend pytest + Jest + tsc + lint + smoke each phase gate; defect records G1–G13 each carry regression test target (KNOWN_ISSUES.md). Token-storage overwrite Jest regression is the model: every fixed bug gets a test. CI currently broken triggers (G12) — local runs are evidence until Phase 7 manual workflow fix.
