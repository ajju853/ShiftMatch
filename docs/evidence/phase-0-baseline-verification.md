# Evidence — Retroactive Baseline Verification (2026-12-26, coordinator re-run)
Claims verified from original suites, not assumed. Branch feat/complete-product, HEAD cfeaf1a at run time.

## Backend pytest — claim was 24/24 (v1), now 45 with Phase 7 additions
Command: `cd backend && .venv/bin/python -m pytest -q`
Actual output tail: `45 passed, 1 warning in 6.82s` (also 6.42s earlier same day)
Verdict: Verified. Original 24 still pass inside the 45.

## Frontend Jest — claim was 4/4
Command: `npx jest`
Actual: `Test Suites: 1 passed, 1 total / Tests: 4 passed, 4 total / Time: 2.174 s`
Verdict: Verified.

## TypeScript + lint — claim was clean
Commands: `npx tsc --noEmit` -> no output, exit 0 (TSC_CLEAN). `npx eslint .` -> exit 0.
Verdict: Verified.

## Smoke — claim was 19/19
Commands: fresh SQLite /tmp/smoke.db, create_all, `uvicorn app.main:app --port 8011`,
`API_BASE=http://localhost:8011 node scripts/smoke-test.mjs`
Actual: steps 1-19 all printed ok (health, employer OTP, profile, shift post Rs1500,
worker OTP, profile, feed score=97, super_like pending_employer, candidates score=97,
accept matched, chat REST, chat WebSocket echo, history 2, reconfirm confirmed,
attendance attended, fees total_owed_inr=199, rating, refresh rotation, logout),
final line `SMOKE TEST PASS`, exit 0.
Verdict: Verified. No difference from claim.

## API contract spot-check (same day)
TestClient inspection: shift/feed/swipe/candidates/me/notifications/invoices shapes.
Defects found: G1 phone leak pre-match, G2 unauth shift detail, G9 unknown fields
ignored, G10 no error codes, G11 no eager loading. See KNOWN_ISSUES.md. Fix: Phase 4.
Status vocabulary: baseline = Implemented + Tested + Verified (with defects G1-G13 open).
