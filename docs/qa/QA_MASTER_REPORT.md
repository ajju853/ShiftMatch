# ShiftMatch — QA Master Report (Phase 11: System Integration & QA)

Date: 2026-12-26 · Branch: `feat/complete-product` · Base commit: `3eb67e4`
Environment: local only — FastAPI TestClient + SQLite (in-memory for API
tests, file-backed WAL for concurrency), Jest host-mock rendering, seeded
uvicorn for frontend E2E/smoke. No real SMS/payment/push provider was
called; all provider failure tests use mocks. No push/deploy.

## Verdict

**PASS_WITH_ACCEPTED_RISK.** All suites green after fixes (below).
Accepted risks are listed at the end; none is a known data-integrity or
money-integrity defect. 19 defects were found by the new tests, fixed, and
covered by regression tests (defect register below).

## Results (exact, re-run at end of phase)

| Suite | Baseline | Final | Command |
|---|---|---|---|
| Backend pytest | 116 passed | **412 passed** (+296) | `cd backend && .venv/bin/python -m pytest -q` |
| Jest (default) | 74 passed, 7 skipped | **85 passed, 7 skipped** (+11) | `npx jest` |
| Jest E2E vs seeded backend | skipped (no backend) | **7 passed** | seed + uvicorn + `E2E_API_BASE=http://localhost:8765 npx jest __tests__/e2e-flow.test.ts` |
| Smoke vs seeded backend | 19/19 | **19/19** | `API_BASE=http://localhost:8765 node scripts/smoke-test.mjs` |
| TypeScript | clean | clean | `npx tsc --noEmit` |
| ESLint (whole repo) | — | clean (exit 0) | `npx eslint .` |
| Concurrency stability | — | 14/14 × 3 consecutive runs | `pytest tests/test_phase11_concurrency.py -q` |

New test files: `backend/tests/test_phase11_e2e.py` (10),
`test_phase11_concurrency.py` (14), `test_phase11_fuzz.py` (244),
`test_phase11_state_db_failure.py` (28), `backend/tests/qa_helpers.py`,
`__tests__/phase11-a11y-client.test.tsx` (11).
Full case list: [TEST_CASE_CATALOG.md](TEST_CASE_CATALOG.md).
Regression detail: [REGRESSION_REPORT.md](REGRESSION_REPORT.md).
Evidence: [../evidence/phase-11-qa.md](../evidence/phase-11-qa.md).

## Coverage by task area

1. **E2E journeys** — worker+employer+admin full lifecycle (OTP → profile/
   availability → shift → feed score/privacy → swipe → candidates no-phone
   → accept phone-reveal → chat/read receipts → reconfirm → check-in/out →
   attendance → fee ₹199 → ratings → invoice → idempotent initiate →
   webhook paid → refund request/approve/process → audit log → metrics);
   cancel paths + standby promotion; attendance contest → fee hold →
   admin waive/correct (both directions); report/block/unblock; admin
   suspend/verify/moderate/config; bulk accept + pause/resume; account
   deletion; refresh rotation/logout; failed→late-captured webhook.
   DB state asserted after critical transitions.
2. **Concurrency** — file-backed SQLite (WAL, busy_timeout, one connection
   per request; conftest's StaticPool would mask races), barrier-started
   parallel TestClients: 100 workers swiping one shift; 20 parallel
   accepts vs 3 slots (exactly 3 matched, standby positions 1–17);
   bulk-vs-bulk and bulk-vs-single accept races; cancel-vs-accept race
   (capacity never overshoots); simultaneous cancels; duplicate webhook
   ×10 (1 processed, 9 duplicate_ignored); chat dedupe ×10; payment
   initiate same idempotency key ×10 (one order, one Payment row);
   double attendance/contest/rating/block/check-in; duplicate swipe.
   **SQLite limits:** single writer; WAL+busy_timeout serialises writers,
   so these runs prove invariants, not Postgres throughput. Multi-process
   safety relies on unique constraints + `SELECT … FOR UPDATE` in
   accept/bulk-accept; the booking lock is single-process (see risks).
3. **API fuzzing matrix** — 244 cases across auth/profile/shift/match/
   chat/dispute/safety/admin groups: missing/extra/null/wrong-type/empty/
   huge/unicode/invalid-enum/boundary/malformed-JSON/wrong-content-type/
   wrong-method/pagination-abuse/expired+garbage+wrong-type tokens/
   wrong-role matrix/IDOR. Every error asserted against the envelope
   `{error:{code,message,details?},detail}` with a catalogued code and no
   internals (traceback/SQL) leaked.
4. **Invalid state transitions** — attendance before accept/future/
   cancelled/double; accept/reject/reconfirm on terminal states;
   reconfirm too-early/expired (`MATCH_EXPIRED`); check-in wrong day/
   double/check-out order/location-consent; pause swipe/accept, resume/
   cancel terminal shift; waive paid/waived fee; pay twice; refund
   out-of-order; contest window closed; rating before attendance/twice;
   blocked chat; chat before accept.
5. **DB integrity** — unique constraints (phone, swipe, match, block,
   fee-per-match, message client id, rating, webhook, idempotency key);
   new check constraints; FK enforcement on the app engine; orphan scan
   (7 joins) after full flow; rollback leaves no partial rows; migration
   upgrade→downgrade→upgrade and base→head on a temp DB with data
   preserved, plus table/column drift check vs SQLAlchemy metadata.
   New migration `d4e5f6a7b8c9` (partial unique indexes + checks).
6. **Frontend** — Jest E2E against seeded real backend (7/7), smoke 19/19,
   new a11y/client tests (11): roles/labels/state on pressables, selected
   state not colour-alone, labelled fields + announced errors, search
   role/clear, select radios, modal labelling, status text labels,
   error-envelope parsing and status→kind mapping incl. 502.
   **A11y limits recorded:** host-mock rendering only — no real screen
   reader, TalkBack, browser axe, or contrast measurement was run.
7. **Failure injection (mocks)** — DB down → 500 envelope, no leak, health
   stays up; payment provider timeout on initiate/refund → 502
   `PROVIDER_UNAVAILABLE`, invoice/payment state untouched; SMS provider
   crash after OTP commit → OTP still issued; push provider crash →
   recorded on device/notification, flow unblocked; notification crash
   mid-attendance → whole transaction rolls back (no fee/invoice);
   WS reconnect dedupe, bad-token/non-party close codes 4401/4403,
   oversize/blank frames; webhook bad signature/malformed/unknown order.

## Defect register (all fixed + regression-tested)

| ID | Sev | Defect (reproduced pre-fix) | Fix |
|---|---|---|---|
| QA-01 | High | Booking lifecycle races outside the accept lock: parallel cancel/attendance/check-in/contest/rating/swipe produced 500s; cancel-vs-accept could overshoot capacity | Shared `app/locking.py` booking lock on all lifecycle handlers (matches/shifts/users-delete/admin dispute+fee+moderate) |
| QA-02 | High | Duplicate webhook delivered in parallel → 500 (unique violation) instead of `duplicate_ignored` | IntegrityError → idempotent ignore |
| QA-03 | High | Payment initiate, same idempotency key in parallel → 500, risk of duplicate orders | IntegrityError → return winner's order |
| QA-04 | Med | Chat duplicate `client_msg_id` in parallel → 500 instead of dedupe | IntegrityError → return existing message |
| QA-05 | Med | Parallel block (and same-pattern device register) → 500 | IntegrityError → idempotent success |
| QA-06 | Med | Notification-preferences get-or-create race 500'd unrelated flows (check-in) | Savepoint + re-read in `notify.get_prefs` |
| QA-07 | Med | Open attendance-contest / open report were check-then-insert with no DB guard | Partial unique indexes + migration `d4e5f6a7b8c9` + 409 on conflict |
| QA-08 | Med | Lax type coercion: `pay_inr:"1500"`/`1500.0`, `attended:"yes"`/`1`, `stars:"5"`/`true`, string coords accepted | `StrictInt`/`StrictBool`, coord string/bool rejection |
| QA-09 | Med | Unbounded inputs: 100k-char description, 500 skills, 5000-char skill accepted | Description ≤2000; skills/languages ≤20 items, item ≤40/30 chars |
| QA-10 | Low | Blank-after-strip message/subject/title/name accepted | Non-blank validators |
| QA-11 | Med | LIKE wildcards: `area=%` / `_aner` matched everything (also admin search) | Escape `\ % _` with `ESCAPE '\'` |
| QA-12 | Med | `offset=999999999999999999999` → 500 (integer overflow) | `offset ≤ 1_000_000` on all list endpoints |
| QA-13 | Med | Payment/refund/storage provider timeout → 500 (looks like our bug, retry-unsafe signal) | 502 `PROVIDER_UNAVAILABLE`, state untouched; catalogued in API_ERROR_CATALOG |
| QA-14 | Med | SMS provider crash after OTP commit → 500 despite valid OTP | Caught + logged; OTP issuance succeeds |
| QA-15 | Low | WS oversize message silently truncated+stored (REST 422s); non-string body stringified | Error frame, not stored; body must be string |
| QA-16 | Med | SQLite FK enforcement OFF on app engine (orphans possible in dev, Postgres would reject) | `PRAGMA foreign_keys=ON` + `busy_timeout` on connect |
| QA-17 | Low | No DB check constraints (negative fee, stars=9, slots=0 insertable directly) | Check constraints in models + migration |
| QA-18 | Low | A11y: search clear was `Text onPress` (not a pressable/focusable control) | `Pressable` + label/role/hitSlop |
| QA-19 | Low | Availability window with both weekday and date accepted (ambiguous) | 400, exactly one required |

## Accepted risks / not run (honest limits)

- **Single-process booking lock.** Run one API worker, or move booking
  transitions to Postgres row locks/conditional updates before horizontal
  scaling. Dedupe/idempotency paths are constraint-backed and safe
  multi-process; capacity promotion under multi-process cancel/accept is
  the residual risk.
- **No Postgres in this environment:** concurrency/migration verified on
  SQLite only. Partial-index and check-constraint DDL is written for both
  dialects but unexecuted on Postgres.
- **A11y** is component-semantics only (above). **Visual regression** not
  run (no pixel-diff tooling; Phase 8 screenshots exist as reference).
- **Performance/load** is Phase 13; **security audit** is Phase 12 — this
  phase's fuzz/IDOR work does not replace them.
- Migration `d4e5f6a7b8c9` will fail on a database that already contains
  duplicate open contests/reports — resolve those rows before upgrading.
