# ShiftMatch — Regression Report (Phase 11)

Date: 2026-12-26 · Base: `3eb67e4` on `feat/complete-product`

## Baseline (verified before any change)

- Backend: `cd backend && .venv/bin/python -m pytest -q` → **116 passed**
- Jest: `npx jest` → **74 passed, 7 skipped** (e2e-flow, no backend)
- `npx tsc --noEmit` → clean

## Final (after Phase 11 tests + fixes)

- Backend: **412 passed** (116 baseline + 296 new: e2e 10, concurrency 14,
  fuzz 244, state/db/failure 28). No baseline test was deleted or weakened.
- Jest: **85 passed, 7 skipped** (+11 a11y/client).
- Jest E2E vs seeded backend: **7 passed**; smoke **19/19**.
- `npx tsc --noEmit` clean; `npx eslint .` exit 0.
- Concurrency suite run 3× consecutively: 14/14 each (flake check).

## Behaviour changes that could affect existing clients

1. **Strict input types** (QA-08): JSON `"1500"`/`1500.0` for money,
   `"yes"`/`1` for booleans, `"5"` for stars now 422 instead of coercing.
   The shipped frontend sends proper numbers/booleans (verified in
   `src/api/*`, `ShiftFormScreen` uses `parseInt`); smoke + Jest E2E pass.
2. **Length caps** (QA-09): shift description ≤2000 chars; skills/
   languages ≤20 items. Frontend forms are well inside these bounds.
3. **New 502 `PROVIDER_UNAVAILABLE`** (QA-13) replaces 500 on provider
   timeout for payment initiate/refund and photo storage. Frontend
   `kindForStatus` already maps ≥500 to `server`; retry is safe.
4. **Availability both weekday+date → 400** (QA-19). Missing both stays
   400 as before (an intermediate 422 schema validator was reverted to
   preserve the existing contract; `test_availability_crud` unchanged).
5. **WS oversize message** (QA-15): error frame instead of silent
   truncation. Clients sending ≤2000 chars are unaffected.
6. **Search clear button** (QA-18) is now a `Pressable`; visual text
   unchanged.
7. **Migration `d4e5f6a7b8c9`** adds partial unique indexes + check
   constraints. Verified upgrade→downgrade→upgrade and base→head on a
   temp SQLite DB with a pre-existing row preserved, and table/column
   drift vs metadata = none. Existing DBs with duplicate open
   contests/reports must clean those rows before upgrading.

## Defects found by new tests, fixed, regression-covered

QA-01…QA-19 — see the defect register in
[QA_MASTER_REPORT.md](QA_MASTER_REPORT.md). Pre-fix reproduction counts:
concurrency suite 9/14 failing; fuzz 23/243 failing; state/db/failure
6/28 failing; Jest a11y 1 genuine component defect (plus 1 test-harness
assertion corrected). All green post-fix.

## Not regressed / not run

- Android build: not run (no SDK; Phase 10 blocker unchanged).
- Postgres: not available in this environment; SQLite only.
- Visual regression: not run (no pixel-diff tooling).
- Load/performance (Phase 13) and security audit (Phase 12): out of scope
  here, not claimed.
