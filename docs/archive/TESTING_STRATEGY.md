# ShiftMatch — Testing Strategy

Known results: TEST_RESULTS.md (backend 24/24, Jest 4/4, smoke 19/19, tsc/lint clean,
2026-12-26).

## Layers (Implemented)
- **Backend pytest** (`backend/tests/`): test_auth (OTP, role, attempts, rate limit,
  refresh rotation/logout, invalid phone), test_shifts (feed, ranking, city/open
  filter, role/ownership 403s, past shift), test_match_flow (full swipe→fee→rating,
  no-show no-fee, standby+promotion, pass/withdraw/re-like, reject, early attendance),
  test_chat (gate before/after accept, outsider, WS echo+persist, bad token).
  Run: `cd backend && .venv/bin/python -m pytest tests/ -q`
- **Frontend Jest** (`__tests__/storage.test.ts`): token-storage regression (separate
  Keychain services, rotation, clear). Run: `npm test`
- **Static**: `npx tsc --noEmit`, `npm run lint` (ESLint).
- **Smoke E2E** (`scripts/smoke-test.mjs`, backend running): employer signup → shift →
  worker swipe → accept → reconfirm → attendance → fees. 19/19 on 2026-12-26.
- **Web build**: `npx webpack --mode production` verifies bundling.

## Rules
- Every BR-xxx/FR-xxx change ships with a test; money paths (fee exactly once,
  no fee on no-show) and auth/ownership 403s are never optional.
- Tests use dev OTP + SQLite; never test against production data or real SMS.
- A failing test is reported as failing — no weakening assertions to go green.

## Gaps / Planned
- Frontend component/screen tests (only storage covered); navigation and swipe deck
  untested. Add React Native Testing Library tests for auth flow + match actions.
- Concurrency tests: simultaneous accepts vs slots (BR-006), standby renumber (BR-007).
- Contract tests pinning API_SPECIFICATION shapes; WS reconnect/token-expiry test.
- Security tests: phone-leak regression (G1), unauthenticated shift read (G2),
  rate limits (G5) — add with fixes.
- Android device QA matrix (low-end device, patchy network) once android/ lands;
  Play Store pre-launch report.
- CI must actually run backend tests + smoke (see DEVOPS gaps) on master/PR branches.
- Load test feed at 10k shifts before city #2 (NFR-01); payment webhook idempotency
  tests with FR-023; notification delivery tests with FR-022.
