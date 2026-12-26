# Evidence — Aggressive Bug Hunt (2026-12-26)

Report: `docs/qa/BUG_HUNT_REPORT.md` (44 found / 38 fixed / 6 Partial;
Critical 1/1, High 8/8, Medium 11/14, Low 18/21).

## Repro-first proof
Regression tests written before fixes:
`backend/tests/test_bughunt.py`, `__tests__/bughunt.test.ts`.

Pre-fix backend probe run (23 tests, BH-03/BH-25 excluded):
```
23 failed, 2 deselected in 8.43s
```
BH-03 pre-fix: WS connect with logged-out token hung on receive (accepted).
BH-25 pre-fix: seed did not raise on real-account collision.
BH-12 pre-fix: 500 CHECK constraint `ck_payments_amount_positive`.
BH-38 verified by direct call: truncated PNG accepted (8 bytes out),
JPEG COM `SECRET` payload retained.

## Post-fix exact commands + results
```
cd backend && .venv/bin/python -m pytest tests/test_bughunt.py -q
# 26 passed

cd backend && .venv/bin/python -m pytest tests/ -q -p no:cacheprovider
# 463 passed, 2 warnings in 88.31s   (baseline 437 + 26 new)

npx jest
# Test Suites: 1 skipped, 8 passed, 8 of 9 total
# Tests: 7 skipped, 91 passed, 98 total   (baseline 85 passed + 6 new)

npx tsc --noEmit
# clean (no output)
```
Note: one intermediate full run showed 1 failure
(`test_photo_upload_validation`) caused by the BH-38 structural PNG check
vs fake-PNG fixtures; fixtures made structurally valid and the check
widened (stripper cuts at IEND). Final run above is clean: 463 passed.

## Files changed
Backend: `app/routers/{auth,shifts,matches,chat,payments,users,admin,
disputes,safety}.py`, `app/{schemas,services,storage,seed,
platform_config}.py`; tests `tests/test_bughunt.py` (new),
`tests/{qa_helpers,test_phase9,test_phase2,test_contracts}.py`
(today-shift start 00:00 for BH-05/26 time-independence; valid PNG fixtures).
Frontend: `src/services/websocket.ts`, `src/store/chatStore.ts`,
`src/api/client.ts`, `src/utils/{format,validation,chatFrame}.ts`,
`src/types/api.ts`, `src/screens/employer/BillingScreen.tsx`;
tests `__tests__/bughunt.test.ts` (new).
Docs: `docs/qa/BUG_HUNT_REPORT.md`, this file, `KNOWN_ISSUES.md` pointer.

Not pushed/deployed. Working tree also contains pre-existing uncommitted
edits not from this hunt (`docs/api/API_ERROR_CATALOG.md`, part of
`KNOWN_ISSUES.md`, untracked `scripts/perf/`) — left untouched; no commit
made so the parent can stage selectively.
