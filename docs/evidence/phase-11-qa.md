# Phase 11 Evidence — System Integration & QA

Date: 2026-12-26 · Branch `feat/complete-product` · Base commit `3eb67e4`
Local only; no push/deploy/real credentials. Reports:
[../qa/QA_MASTER_REPORT.md](../qa/QA_MASTER_REPORT.md) ·
[../qa/TEST_CASE_CATALOG.md](../qa/TEST_CASE_CATALOG.md) ·
[../qa/REGRESSION_REPORT.md](../qa/REGRESSION_REPORT.md)

## Exact commands + real output (final runs)

```
$ cd backend && .venv/bin/python -m pytest -q        # baseline, pre-change
116 passed, 1 warning in 20.00s

$ npx jest                                            # baseline
Tests: 7 skipped, 74 passed, 81 total

$ cd backend && .venv/bin/python -m pytest tests/test_phase11_concurrency.py -q
                                                      # pre-fix reproduction
9 failed, 5 passed
  FAILED duplicate_swipe, simultaneous_cancel, chat_duplicate,
  duplicate_webhook_parallel, payment_initiate_same_key,
  double_attendance, double_contest, double_rating_and_block,
  double_checkin (incl. UNIQUE constraint failed:
  notification_preferences.user_id)

$ .venv/bin/python -m pytest tests/test_phase11_fuzz.py -q   # pre-fix
23 failed, 220 passed

$ .venv/bin/python -m pytest tests/test_phase11_state_db_failure.py -q
                                                      # pre-fix
6 failed, 22 passed

# ---- after fixes ----
$ .venv/bin/python -m pytest tests/test_phase11_e2e.py tests/test_phase11_concurrency.py -q
24 passed
$ .venv/bin/python -m pytest tests/test_phase11_fuzz.py -q
244 passed
$ .venv/bin/python -m pytest tests/test_phase11_state_db_failure.py -q
28 passed
$ for i in 1 2 3; do .venv/bin/python -m pytest tests/test_phase11_concurrency.py -q; done
14 passed / 14 passed / 14 passed
$ .venv/bin/python -m pytest -q                       # FULL backend
412 passed, 1 warning in 51.72s

$ npx jest
Test Suites: 1 skipped, 7 passed, 7 of 8 total
Tests: 7 skipped, 85 passed, 92 total
$ npx tsc --noEmit   -> clean
$ npx eslint .       -> exit 0

# Seeded backend E2E + smoke
$ rm -f /tmp/qa-seeded.db
$ DATABASE_URL=sqlite:////tmp/qa-seeded.db .venv/bin/python -m app.seed
Seed done (fictional data): {'admin_phone': '+919800009999', 'workers': 32,
 'employers': 12, 'shifts': 56, 'swipes': 168, 'matches': 168,
 'messages': 40, 'ratings': 40, 'fees': 20, 'notifications': 8, 'disputes': 2}
$ DATABASE_URL=sqlite:////tmp/qa-seeded.db .venv/bin/uvicorn app.main:app --port 8765 &
$ curl -s http://localhost:8765/health
{"status":"ok","env":"dev"}
$ E2E_API_BASE=http://localhost:8765 npx jest __tests__/e2e-flow.test.ts
Tests: 7 passed, 7 total
$ API_BASE=http://localhost:8765 node scripts/smoke-test.mjs
... 19 steps ... SMOKE TEST PASS

# Migration up/down/up with data (also automated in
# test_migration_up_down_up_and_no_model_drift)
$ DATABASE_URL=sqlite:////tmp/qa-mig2.db .venv/bin/python -m alembic upgrade head
... c9d1e7a42b10 -> d4e5f6a7b8c9, phase11 qa integrity ...
check enforced: CHECK constraint failed: ck_ratings_stars_range
uq indexes: uq_disputes_open_contest_per_match, uq_reports_open_per_pair_reason
$ alembic downgrade -1 && alembic upgrade head
user preserved: [('u1', '+919876500001')]
```

## Files

New tests: `backend/tests/qa_helpers.py`,
`backend/tests/test_phase11_e2e.py` (10),
`backend/tests/test_phase11_concurrency.py` (14),
`backend/tests/test_phase11_fuzz.py` (244),
`backend/tests/test_phase11_state_db_failure.py` (28),
`__tests__/phase11-a11y-client.test.tsx` (11).

Fixes: `backend/app/locking.py` (new booking lock),
`backend/alembic/versions/d4e5f6a7b8c9_phase11_qa_integrity.py` (new),
`backend/app/{database,errors,models,notify,schemas,services}.py`,
`backend/app/routers/{admin,auth,chat,disputes,matches,notifications,
payments,safety,shifts,users}.py`, `src/components/ui/TextField.tsx`,
`docs/api/API_ERROR_CATALOG.md` (PROVIDER_UNAVAILABLE row).

Defects QA-01…QA-19: see QA_MASTER_REPORT defect register.

## Gates

A Implementation: done (tests + fixes + migration + docs).
B Functional testing: 412 backend + 85 Jest + 7 seeded E2E + smoke 19/19.
C API/data validation: fuzz matrix envelope assertions on every error;
   DB state asserted after critical transitions; orphan scan clean.
D Performance: not Phase 11 scope (Phase 13); concurrency invariants only.
E Regression: baseline suites fully green, no test weakened
   (REGRESSION_REPORT).
F Evidence: this file + QA reports. Status: PASS_WITH_ACCEPTED_RISK
   (single-process booking lock; SQLite-only verification; a11y
   host-mock only; visual regression not run).
