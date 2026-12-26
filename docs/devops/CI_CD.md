# ShiftMatch — CI/CD
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Current .github/workflows/ci.yml + release.yml exist but **broken/unverified (G12)**: triggers main/develop vs default master, backend pytest not in CI, Android job needs missing android/. GitHub App cannot push workflow files — Ajju applies fix manually Phase 7. Target CI: backend pytest, Jest, tsc, lint, contract tests, npm/pip audit (not continue-on-error), OpenAPI diff. No CD/deploy automation claimed.
