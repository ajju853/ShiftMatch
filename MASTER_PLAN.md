# ShiftMatch — MASTER PLAN (Official 18-Phase Roadmap, FROZEN)

Owner: Ajju · Coordinator: Zuck (Muse) · Branch: `feat/complete-product` · Updated: 2026-12-26
**Phase count is frozen at 18 (0-17). Do not change phase count again — only update
tasks inside existing phases.** Gates A-F + evidence rules apply to every phase:
A Implementation · B Functional testing (real counts) · C API+data validation
(contract tests on actual responses) · D Performance · E Regression · F Evidence
in docs/evidence/. Statuses: NOT_STARTED/IN_PROGRESS/BLOCKED/FAILED/PASS/
PASS_WITH_ACCEPTED_RISK. No claim without commit hash + commands + real output +
evidence paths. Autonomous cycle; stop only for genuine Ajju blockers.

## Official phases + mapping of existing work

| Phase | Name | Status | Mapped work / evidence |
|---|---|---|---|
| 0 | Discovery & Audit | PASS | 2026-12-26 audit (UI demo/mock/no backend/token bug/0 tests); baseline verification evidence f376962 |
| 1 | Research & Product Strategy | PASS_WITH_ACCEPTED_RISK | India research; docs/research + docs/product cc8076c; gap analysis 42 findings 5f70683 |
| 2 | System Architecture | PASS_WITH_ACCEPTED_RISK | docs/architecture HLD/LLD, enterprise docs 3a5270d |
| 3 | Database Engineering | PASS_WITH_ACCEPTED_RISK | models+migrations live, docs/database; N+1 fixed Phase 4 |
| 4 | API Engineering | PASS | f046076 contract tests/DTO privacy/error codes (58 tests) + ebf8756 P0 gaps (89 tests) |
| 5 | Core Logic & Algorithm Engineering | PASS_WITH_ACCEPTED_RISK | score 35/25/20/10/10, state machines docs/product/STATE_MACHINES.md |
| 6 | UI/UX Design | PASS_WITH_ACCEPTED_RISK | docs/ui specs d72ebd5, reference boards d598717, scope correction 66b31d7 |
| 7 | Backend Development | PASS | PR #1 merged 6e67858 + backend completion 90552bc (seed/admin/notifications/payments sandbox) |
| 8 | Web Frontend Development | IN_PROGRESS | god-tier redesign + admin/notifications implementation running |
| 9 | Third-Party Integrations | NOT_STARTED | MSG91/Razorpay/push/maps/storage adapters sandbox/mock until Ajju approves real activation |
| 10 | Android App Development | NOT_STARTED | android/ generation, APK/AAB if SDK available else blocked+instructions |
| 11 | System Integration & QA | NOT_STARTED | enterprise QA: E2E, concurrency, fuzzing, regression, visual regression |
| 12 | Security & Compliance | NOT_STARTED | OWASP ASVS/Top10/API/MASVS, privacy/DPDP, supply chain |
| 13 | Performance & Scalability | NOT_STARTED | load/stress/spike/endurance measured p50/p95/p99 |
| 14 | User Acceptance Testing (UAT) | NOT_STARTED | scripts/test accounts/feedback prep; external users only with Ajju approval |
| 15 | DevOps & Production Readiness | NOT_STARTED | deploy config, backup+restore tested, monitoring, CI/CD, rollback |
| 16 | Final Audit & Release Certification | NOT_STARTED | completeness audit 20 areas + capstone verdict READY/RISKS/NOT READY/BLOCKED |
| 17 | Launch & Post-Launch Operations | NOT_STARTED | launch checklist/monitoring/support/maintenance; actual launch only with Ajju approval |

Mapping notes: old Phase 11 QA/security/performance -> new 11/12/13; old completeness
audit + final verdict -> Phase 16; seed/dev-env inside 7/8/15; current position Phase 8.

---
## Historical plan + amendments (below, preserved)
# ShiftMatch — MASTER PLAN (Phase-Wise Execution with Quality Gates)

Owner: Ajju · Coordinator: Zuck (Muse) · Branch: `feat/complete-product` · Updated: 2026-12-26
Rule (Ajju, 2026-12-26): *"pahle phase mai divide kar le kya kya karna hai end to end,
phase wise kam karna, 1 phase complete hone ke badh proper testing, end to end API
response check, optimize."*

**No phase starts until the previous phase's gate evidence is recorded in
`IMPLEMENTATION_STATUS.md` + `TEST_RESULTS.md` and committed.**

## Already done (evidence on master / this branch)

| Work | Evidence |
|---|---|
| Repo audit | 2026-12-26 audit: UI demo, mock data, no backend, no android/ios, token bug, 0 tests |
| India market research | `research_notes/shiftmatch-india-gig-market-20261226-1137/report.md`; Pune × event/promoter beachhead, workers never pay, employer ₹149–249/filled shift |
| Backend v1 + frontend wiring | Merged PR #1 (`6e67858`): OTP auth, shifts, score 35/25/20/10/10, swipe/match/standby/reconfirm/attendance/fee ₹199, chat REST+WS, ratings; mock removed; backend 24/24, Jest 4/4, smoke 19/19, tsc/lint clean |
| Documentation package v1 | Commit `66002f5`: 22 docs + 7 process files (flat `docs/`; restructured in Phase 2) |

## Quality gate — every phase must pass ALL of these

1. **Implementation complete** for the phase scope (no silent scope cuts; cuts recorded).
2. **Proper testing** — relevant suites actually run; real counts recorded in `TEST_RESULTS.md`.
3. **End-to-end API response contract check** — actual responses validated against documented
   schemas: required fields present, **no unexpected/internal fields**, types/nullability/enums
   correct, sensitive fields never exposed, error shape + error codes consistent.
4. **Optimization review** — N+1 queries, unnecessary fields/round trips, duplicate logic,
   missing indexes; fixes applied or explicitly deferred with reason.
5. **Records updated** — `IMPLEMENTATION_STATUS.md`, `TEST_RESULTS.md`, `KNOWN_ISSUES.md`,
   `NEXT_SESSION.md`; commit per phase. No push/deploy/real credentials without Ajju.

## Phases

### Phase 1 — Backend completion (seed, admin, notifications, payments sandbox, gaps)
Scope: seed data (30+ workers/10+ employers/50+ shifts, idempotent, prod-guarded);
admin role + metrics/users/suspend/verify/moderation/disputes/audit log; in-app
notifications + push abstraction (FCM stub) + preferences; payments architecture
(Razorpay-shaped sandbox, invoices, webhook HMAC, refunds state machine, idempotency);
counterpart name/photo in match responses; worker availability + conflict detection;
match expiration; chat read receipts/unread/duplicate protection; photo upload
(local dev adapter, type/size validation); account deletion (Play Store).
Gate: full pytest suite green (old 24 + new), seed verified on fresh DB, uvicorn smoke,
API contract spot-check of new endpoints, optimization review of new queries.

### Phase 2 — Enterprise documentation restructure
Scope: reorganize + expand docs into:
`docs/requirements/` (PRODUCT_VISION, COMPLETE_PRD, FUNCTIONAL_REQUIREMENTS,
NON_FUNCTIONAL_REQUIREMENTS, BUSINESS_REQUIREMENTS, BUSINESS_RULES, USER_PERSONAS,
USER_JOURNEYS, USE_CASES, ACCEPTANCE_CRITERIA, EDGE_CASES, ASSUMPTIONS_AND_CONSTRAINTS),
`docs/architecture/` (HLD.md, LLD.md — mermaid: context, container, component,
deployment, sequences auth/shift/matching/booking/chat/payment),
`docs/database/` (DATABASE_DESIGN, ER_DIAGRAM, DATA_DICTIONARY, INDEX_STRATEGY,
MIGRATION_STRATEGY, DATA_RETENTION),
`docs/api/` (API_STANDARDS, API_SPECIFICATION, API_REQUEST_RESPONSE, API_ERROR_CATALOG,
API_VALIDATION_RULES, OPENAPI_CONTRACTS, API_TRACEABILITY),
`docs/algorithms/ALGORITHM_DESIGN.md`,
`docs/frontend/` (FRONTEND_ARCHITECTURE, DESIGN_SYSTEM, SCREEN_SPECIFICATIONS,
COMPONENT_CATALOG, NAVIGATION_DESIGN, STATE_MANAGEMENT, FRONTEND_API_CONTRACT,
FRONTEND_VALIDATION),
`docs/validation/` (validation matrix rule→implementation→test),
`docs/qa/` (QA_STRATEGY, TEST_CASES, TEST_DATA_STRATEGY, API_CONTRACT_TESTING,
INTEGRATION_TESTING, E2E_TESTING, SECURITY_TESTING, PERFORMANCE_TESTING,
REGRESSION_TESTING, RELEASE_ACCEPTANCE),
`docs/devops/`, `docs/TRACEABILITY_MATRIX.md`, root: MASTER_PLAN.md (this file),
TASK_BACKLOG.md, IMPLEMENTATION_STATUS.md, ARCHITECTURE_DECISIONS.md, NEXT_SESSION.md,
TEST_RESULTS.md, KNOWN_ISSUES.md.
Requirement IDs AUTH-001 / WORKER-001 / EMPLOYER-001 / SHIFT-001 / MATCH-001 /
BOOKING-001 / CHAT-001 / PAYMENT-001 / ADMIN-001 with purpose, actor, preconditions,
input/output, rules, validation, errors, acceptance criteria, priority, dependencies,
related API/DB/tests. Market + open-source research docs retained (move, don't lose).
Gate: every doc exists, IDs consistent across PRD/traceability/validation matrix,
docs match actual code (spot-verified), no dead links between docs.

### Phase 3 — API-first hardening (DTOs, error codes, contract tests)
Scope: audit every endpoint; explicit response DTOs only (never ORM serialization);
only consumer-required fields; fix known leaks (G1 worker phone in candidate list
before match, G2 unauthenticated GET /shifts/{id}, G8 arbitrary photo_url);
consistent error codes (VALIDATION_ERROR, AUTHENTICATION_REQUIRED, PERMISSION_DENIED,
RESOURCE_NOT_FOUND, RESOURCE_CONFLICT, RATE_LIMIT_EXCEEDED, SHIFT_CAPACITY_FULL,
AVAILABILITY_CONFLICT, MATCH_EXPIRED, BOOKING_INVALID_STATE,
PAYMENT_VERIFICATION_FAILED, INTERNAL_SERVER_ERROR); reject unknown input fields;
ADR decision on /api/v1 versioning (version now vs document current as v1) with
justification; automated contract tests asserting actual response shapes per endpoint.
Gate: contract test suite green, leak regression tests, frontend still works against
changed responses (tsc + smoke), optimization review (payload sizes, query counts).

### Phase 4 — Frontend completion + admin dashboard
Scope: admin role screens in RN-web app (dashboard metrics, workers, employers,
verification, shifts, disputes, payments/fees, audit logs — real API, loading/empty/
error states); notifications screen + unread badge; availability editor; shift
date/time picker (web-safe); photo upload UI; settings + account deletion flow;
privacy policy content. One design-token system wins (theme.ts vs premium.ts — decide
and remove the loser). No dead buttons, no fake success.
Gate: tsc/lint clean, Jest green, web production build, E2E smoke against real backend
(worker + employer + admin journeys), API contract check from frontend payloads.

### Phase 5 — Android
Scope: generate `android/` for RN 0.73.4 (matching template), app name/icon
placeholder, permissions (internet, notifications, coarse location), cleartext dev
config documented, release signing documented (no real keystore committed).
Gate: debug APK built IF Android SDK present in environment; otherwise exact
step-by-step for Ajju's Windows PC documented and blocker recorded — never fake a build.

### Phase 6 — Security review + QA expansion
Scope: OWASP-style review of actual code (auth, IDOR on every endpoint, privilege
escalation worker→admin, OTP abuse, injection, WS auth, rate limiting, CORS, secret
leakage, webhook verification, file upload). Fix findings; defect records
(severity/repro/root cause/fix/regression test) in KNOWN_ISSUES.md.
QA expansion: concurrency (parallel accepts cannot exceed slots), authorization
matrix tests, websocket auth tests, performance smoke (measured timings on seeded DB).
Gate: security test suite green, all High findings fixed or explicitly accepted by
Ajju, real measured numbers in TEST_RESULTS.md.

### Phase 7 — Production preparation
Scope: production docker-compose + deployment guide (single VPS + Postgres +
Caddy/Nginx TLS, env checklist, backups, monitoring/logging basics), Play Store
checklist (privacy policy, account deletion, data safety, listing assets),
MSG91 DLT + Razorpay onboarding steps (business-owner actions for Ajju),
CI fixes documented (workflow trigger master; backend pytest in CI — note GitHub App
cannot push workflow files, Ajju applies manually).
Gate: prod compose config validated locally (config render / boot with sandbox env),
checklists complete, no real credentials anywhere (grep-verified).

### Phase 8 — Final verification + delivery report
Scope: full regression (backend + frontend + contract + smoke), traceability matrix
final pass (requirement → file → API → DB → test → result), docs/status final update,
delivery report classifying every item: Completed / Implemented but untested /
Tested and passed / Partially completed / Blocked / Not implemented.
Gate: Ajju milestone report; push/PR only after his approval.

## Quality gates 1–17 mapping
1 Audit ✓ · 2 PRD (Phase 2) · 3 HLD · 4 LLD · 5 ERD · 6 API contracts (Phase 2–3) ·
7 Algorithms ✓/Phase 2 · 8 Frontend specs (Phase 2) · 9 Backend (Phase 1) ·
10 Frontend connected ✓/Phase 4 · 11 Contract validation (Phase 3) ·
12 DB integrity (Phase 1/6) · 13 E2E (Phase 4/6) · 14 Security (Phase 6) ·
15 Performance (Phase 6) · 16 Production build (Phase 5/7) · 17 Final review (Phase 8).
A gate passes only with verification evidence recorded.

## Standing rules
- Work only in this repo, branch `feat/complete-product`; commit per phase; no push,
  no deploy, no real credentials/payments/SMS without Ajju.
- Migrations for every DB change. Never overwrite Ajju's changes; no destructive git.
- Validation layers: frontend, API, service, database; critical rules server-side.
- Never report unverified work as complete.

---

## AMENDMENT 2026-12-26 — Autonomous standards merged (stricter wins)

### Autonomous cycle
Inspect state → next unfinished task → implement → test → debug → optimize →
verify → save evidence → next task. Do not wait for "continue" between phases.
Stop only for genuine Ajju blockers (paid services, real payments/SMS activation,
production deploy, destructive ops, missing credentials). Blocked task → continue
independent tasks, document in BLOCKERS.md.

### Phase numbering (canonical)
0 Repo Audit (PASS) · 1 Product Research+PRD · 2 HLD/LLD · 3 Database Engineering ·
4 API Engineering (contracts + audit endpoints + contract tests) · 5 Algorithms ·
6 Frontend Specs · 7 Backend Completion (PASS, commit 90552bc) ·
8 Frontend Completion · 9 Dev Environment+Seed Data (PASS, done inside 7) ·
10 Android · 11 Security+Performance · 12 Production Prep+Final Delivery.
Execution order may differ; status tracked in PROJECT_STATUS.md honestly.

### Gates A–F per phase
A Implementation · B Functional testing (real pass/fail counts) ·
C API+data validation (contract tests on ACTUAL responses, every endpoint listed) ·
D Performance (N+1, duplicate calls, indexes) · E Regression · F Evidence saved
in docs/evidence/. Statuses: NOT_STARTED/IN_PROGRESS/BLOCKED/FAILED/PASS/
PASS_WITH_ACCEPTED_RISK. Failed gate never silently PASS.

### Project control docs
MASTER_PLAN.md, PROJECT_STATUS.md, REQUIREMENTS.md, REQUIREMENT_TRACEABILITY.md,
ARCHITECTURE.md, DATABASE_DESIGN.md, API_CONTRACTS.md, ALGORITHM_SPECIFICATION.md,
TEST_STRATEGY.md, SECURITY_PLAN.md, PERFORMANCE_REPORT.md, DEPLOYMENT_PLAN.md,
CHANGELOG.md, BLOCKERS.md, DECISIONS.md, EXECUTION_LOG.md, RECOVERY_CHECKPOINT.md,
KNOWN_ISSUES.md, TEST_RESULTS.md + docs/evidence/ per phase. (Enterprise docs tree
from Phase 2 brief remains; control docs may live at root or docs/ with links.)
RECOVERY_CHECKPOINT.md updated after every completed task. On resume: read
MASTER_PLAN + PROJECT_STATUS + RECOVERY_CHECKPOINT, git status, verify actual state.

### Safety / final acceptance
Never force-push/reset/delete Ajju's work; no .env/secrets committed; no production
changes; deploy only with Ajju approval. No 100% claim if anything incomplete;
classify: Completed / Implemented but untested / Tested and passed / Partially
completed / Blocked / Not implemented.

### Phase 13 — Full Product Completeness Audit (mandatory final gate, before delivery report)
Create PRODUCT_COMPLETENESS_AUDIT.md auditing all workflows/modules/screens/Android/
DB/APIs/security/performance/DevOps/legal/operational readiness. Mandatory 20 areas:
1 RBAC/permission isolation · 2 Identity+employer verification · 3 Shift+booking
lifecycle · 4 Double-booking/concurrent prevention · 5 Cancellation/refunds/disputes ·
6 Payment reconciliation+invoices · 7 Notification delivery/retries/failures ·
8 Real-time chat reliability · 9 Account deletion+data export · 10 Location
privacy/permissions · 11 Admin moderation+audit logs · 12 Backup restore/DR
(actually test a restore) · 13 CI/CD+release validation · 14 Monitoring/metrics/
tracing/alerting · 15 Accessibility+responsive · 16 Browser+Android compatibility ·
17 API versioning/backward compat · 18 Migration+rollback (actually test downgrade) ·
19 Dependency+license security · 20 Privacy policy/terms/consent/retention.
Plus missing features from PRD/repo/market research. Every finding: unique ID, module,
business impact, current status (verify in code/tests, never docs), required
implementation, dependencies, test cases, evidence, priority. Implement everything
within autonomous authority, test, update traceability. Ajju-approval/credential/money
items listed Blocked explicitly. No 100% claim until every mandatory requirement is
implemented+verified; final report lists blocked/partial/approval-needed explicitly.

### Phase 11 EXPANDED — Enterprise QA, Security & Reliability Audit (Ajju, mandatory)
Think independently like a human QA/security org ("khud se bhi dekh na human ki tarah"),
not checklist-mechanical. Implement + execute with real results:
- QA: functional +/-/boundary, API contract/schema/status/headers/errors, DB
  constraints/transactions/rollback/consistency, FE->API->DB integration, E2E
  worker+employer+admin, concurrency (100 workers same shift), race (double booking,
  duplicate payment/match), regression after every fix, cross-browser + Android
  permissions/network-loss/restart + accessibility (as far as env allows, limits documented),
  performance load/stress/spike/endurance, reliability (server restart, DB disconnect,
  Redis failure if used), recovery (backup restore + DR actually executed).
- Special scenarios (local/staging only): duplicate shift publish, payment callback x2
  (idempotency), OTP reuse after expiry, disconnect mid-booking, revoked admin token
  reuse, chat retry no duplicate. Business logic valid+invalid state transitions;
  DB state verified after every critical transaction.
- Security mapped to OWASP ASVS 5.0.0, Top 10 2025, WSTG, Android MASVS/MASTG:
  auth bypass, access control, IDOR, privilege escalation, OTP brute/replay, session,
  JWT revocation, SQLi/XSS/CSRF/SSRF, upload, traversal, data exposure, rate-limit
  bypass, WS auth, webhook signatures, secrets, CORS/headers, dependency vulns.
  Marketplace isolation matrix: every role x every sensitive resource, incl. after
  logout/expiry/deactivation/permission change.
- Automated pipeline where compatible: SAST, SCA (dep+license), secret scanning,
  DAST, container/IaC scanning, security regression; false positives documented.
- Performance measured: P50/P95/P99, throughput, error rate, CPU/memory, DB
  connections, slow queries; hardware/env documented; never invent benchmarks.
- Resilience: backend restart, DB interruption, Redis/provider down, duplicate
  webhook, worker crash, expired token, partial transaction; mock providers only.
- Security docs: docs/security/SECURITY_AUDIT_REPORT.md, THREAT_MODEL.md,
  SECURITY_REGRESSION_TESTS.md, OWASP_TRACEABILITY.md. Finding format: ID, component,
  severity, repro, evidence, impact, root cause, fix, fix commit, regression test,
  retest, final status. Never hide unresolved findings.
- Release gates: BLOCK on unresolved Critical, High authz bypass, confirmed sensitive
  exposure, unverified payment integrity, failing important contracts, failing DB
  integrity, required security tests not run, failed backup restore. Medium =
  Ajju review/approval; Low = document+track; accepted risk needs impact+owner+approval.
- Final QA deliverables: QA_MASTER_REPORT.md, TEST_CASE_CATALOG.md,
  API_CONTRACT_TEST_REPORT.md, SECURITY_AUDIT_REPORT.md, THREAT_MODEL.md,
  OWASP_TRACEABILITY.md, PERFORMANCE_BENCHMARK_REPORT.md, LOAD_TEST_REPORT.md,
  REGRESSION_REPORT.md, RECOVERY_TEST_REPORT.md, RELEASE_READINESS_REPORT.md.
  Limitations stated plainly; recommend independent pentest before production.

### Phase 11/13 FINAL AUDIT EXTENSION (Ajju, mandatory, stricter wins)
Independent auditor+pentester+QA architect+reliability mindset; beyond existing tests.
- Security: OWASP API Top 10, BOLA, broken function-level authz, mass assignment,
  stored XSS, unsafe deserialization, misconfiguration, OTP enumeration. Local only.
- API fuzzing matrix per endpoint: missing/extra/null/wrong-type/empty/huge/unicode/
  invalid enum/boundary/repeat/expired token/wrong role/ownership/content-type/
  malformed JSON/pagination abuse/sort-filter injection/wrong method/idempotency.
- Concurrency: same-shift races, multi-employer update, double accept, simultaneous
  cancel, duplicate callbacks/attendance, concurrent profile updates, notification
  retries, chat duplication. Verify isolation/locking/unique constraints/idempotency.
- Unusual business logic: unavailable after apply, capacity reduction, expiry during
  application/chat, cancel after accept/confirm, missed attendance, attendance
  dispute, payment success+callback fail, callback xN, suspend during booking, lost
  verification, location/pay change after applications. Allowed/forbidden transitions.
- DB: FK/unique/check, rollback, deadlocks, pool exhaustion, tenant isolation,
  encryption at rest/backup, migration integrity+rollback, restore, orphans,
  soft-delete consistency, audit-log tamper protection.
- Frontend QA: navigation/dead buttons/duplicate submit/validation bypass/refresh
  mid-op/session expiry/offline/slow/timeout/empty/stale/responsive/keyboard/screen
  reader/browser compat/error boundaries/leaks/rendering.
- Android QA: permission denial/revocation, background/termination/restart, network
  switching, notification permission, deep links, secure storage, screenshot exposure,
  signing, debug leakage, device compat, backup, upgrade. Env limits documented.
- Performance: p50/p95/p99, throughput, error rate, query duration, pool, memory,
  CPU, WS connections, notification processing, frontend load; fix N+1/indexes/slow
  queries/payload/pagination/cache. Realistic infra targets.
- Supply chain: SAST/DAST/SCA/secret/container/IaC/license/SBOM/CI-CD security; no
  blind upgrades without compatibility tests.
- Privacy: PII/consent/minimization/retention/deletion/export/access logging/logs/
  location/employer sharing/policy alignment; DPDP framework at release time.
- Failure injection: DB/Redis/SMS/payment/notification/WS/network/job/restart/partial
  transaction; retries/timeouts/circuit breakers/dead-letter/recovery.
- Independent regression audit after fixes: reproduce original failure, verify gone.
- Docs: docs/security/ADVANCED_SECURITY_AUDIT.md, docs/qa/ADVANCED_QA_REPORT.md,
  docs/qa/REGRESSION_REPORT.md, docs/performance/PERFORMANCE_AUDIT.md,
  docs/security/THREAT_MODEL.md. Finding: ID, severity, module/endpoint, preconditions,
  repro, expected, actual, impact, root cause, fix, regression test, retest, status.
  Never fabricate. No real user data in reports.
- Release gate: no security approval with unresolved Critical/High (without approved
  risk), auth/authz fail, cross-user leakage, unverified payment integrity, DB
  integrity fail, regression fail, important checks not executed. Statuses: Tested
  and passed / Tested and failed / Not tested / Blocked / Accepted risk.
  No deploy, no unauthorized external pentest.

### Phase 6/8 EXPANDED — UI/UX, Information Architecture & Data Visibility (Ajju, mandatory)
Start from PRD/workflows/roles/API contracts/DB entities/permissions/journeys.
Goal: every user sees exactly what they are authorized for.
- IA for Worker/Employer/Platform Admin/Support Agent/Finance Admin/Security Admin:
  navigation, dashboard sections, modules, hierarchy, permissions, restricted sections,
  journeys, mobile+web nav. Admin sub-roles least-privilege, NOT identical. Honest
  scope: single admin implemented now; sub-role permission model documented/structured
  (role field + checks if P1, justified in gap analysis).
- SCREEN_INVENTORY: every screen with ID, purpose, role, components, data sources,
  API deps, permissions, actions, validation, loading/empty/error/success, responsive,
  acceptance criteria.
- DATA_VISIBILITY_MATRIX.md: per entity+sensitive field x role: CRUD/export, masking,
  consent, least privilege, BACKEND enforcement. No cross-worker/employer leakage, no
  unauthorized phone/email, financial data guarded, internal scoring policy documented
  (worker sees own match % = product feature; employer sees no other workers' private
  data), chat/documents protected, field-level schemas + explicit serializers.
- Data presentation rules: shown/hidden/masked/summarized/expandable/downloadable/
  searchable/filterable/paginated; page sizes, max/payload limits; server-side
  pagination/filtering; never unlimited records.
- Design system single source of truth (existing tokens, G13 resolved), web+Android.
- UX minimum friction; confirm destructive actions; no duplicate submissions.
- UI states everywhere: initial/loading/success/empty/validation/API/network/
  unauthorized/forbidden/session-expired/offline/retry/partial. No blank screens.
- Accessibility WCAG 2.2 AA target: keyboard, SR labels, focus, contrast, touch
  targets, text scaling, reduced motion, responsive, Android sizes. Implement+test.
- Design validation with real contracts + realistic seed data: long names, missing
  photos, empty descriptions, large sets, long titles, currency/timezone, slow
  network, failed images, permissions, small/large screens. No hardcoded prod data.
- Deliverables: UI_UX_MASTER_SPECIFICATION.md, SCREEN_INVENTORY.md,
  INFORMATION_ARCHITECTURE.md, DATA_VISIBILITY_MATRIX.md, ROLE_PERMISSION_MATRIX.md,
  DESIGN_SYSTEM.md, RESPONSIVE_DESIGN_SPEC.md, ACCESSIBILITY_AUDIT.md,
  UI_API_MAPPING.md, UI_ACCEPTANCE_TESTS.md.
- Gate: every screen inventoried, role nav defined, sensitive-field rules complete,
  backend authorization tested, no unauthorized exposure, states everywhere,
  web+Android layouts tested, accessibility recorded, UI-API mapping verified,
  regression pass. Never invent screens/results.

---
## GAP ANALYSIS INSERTIONS (from PRODUCT_DEVELOPMENT_GAP_ANALYSIS.md, 42 findings: P0 6 / P1 30 / P2 6)
# MASTER_PLAN — Proposed Insertions from Gap Analysis (2026-12-26)

Source: PRODUCT_DEVELOPMENT_GAP_ANALYSIS.md (GAP-001…042). PROPOSAL — coordinator reviews,
copies into MASTER_PLAN.md, implements P0/P1. Canonical phase numbering per MASTER_PLAN
amendment (4 API · 8 Frontend · 10 Android · 11 QA/Security · 12 Production · 13 Audit).
No P2/P3 item enters a launch phase; they go to the new Phase 15 backlog (§6).

## 1. Insert into Phase 4 — API Engineering (IN_PROGRESS): "Phase 4B Correctness (P0)"
Append to Phase 4 scope, before its gate can pass:
> Phase 4B (gap analysis P0, all mandatory): GAP-001 IST timezone correctness
> (single Asia/Kolkata helper; expiry/reconfirm/attendance/feed boundaries);
> GAP-002 shift-patch integrity (revalidate, slots ≥ filled, material-change
> re-acceptance + notify); GAP-003 accept/promotion state guards (shift open/future,
> party status, promotion conflict-skip, dense standby positions, pass withdraws);
> GAP-004 webhook amount/currency verification + terminal-state immutability +
> invoice amount freeze + non-mutating GET; GAP-005 cancellation reason/policy/
> counterpart notification/late-cancel record; GAP-006 attendance contest window +
> fee hold + admin waive/adjust. Plus GAP-009 idempotency keys (shifts/disputes/
> pay-initiate), GAP-027 /api/v1 prefix + min-app-version, GAP-042 KNOWN_ISSUES
> re-verification (G1/G2/G5/G8/G9/G10/G11 appear fixed in code — close with test
> refs or re-scope; sync PRD/README status).
Gate addition: regression tests for every P0 acceptance criterion in the gap analysis
green; contract tests run against /api/v1; KNOWN_ISSUES contains no stale-open items.
Rationale: Phase 4 is already open and API-scoped; P0s are API/state correctness.
Do not start Phase 8 frontend on shifting contracts — 4B freezes them.

## 2. Insert into Phase 8 — Frontend Completion
Append to Phase 8 scope:
> Gap P1 frontend slice: GAP-031 accessibility basics (labels/roles, ≥44dp targets,
> dynamic type, button parity with swipe); GAP-032 i18n string extraction + Hindi/
> Marathi worker journey (employer/admin English v1); GAP-010 report/block UI;
> GAP-019 favourites/repeat-invite UI; GAP-015 clone/template + GAP-016 bulk
> accept/attendance UI; GAP-013 feed filters (pay/date/skill/language);
> GAP-041 help/grievance screens; GAP-005/GAP-006 cancel-reason + attendance-contest UI;
> GAP-040 employer balance/due-date visibility. Frontend sends Idempotency-Key per
> submit (GAP-009) and handles force-upgrade response (GAP-027).
Gate addition: worker journey completable in mr/hi/en; screen-reader smoke checklist
recorded; no hardcoded user-facing strings in worker flows (lint/grep evidence).

## 3. Insert into Phase 10 — Android
Append to Phase 10 scope:
> GAP-034 FCM device-token registration + notification permission flow (Android 13+);
> GAP-031 TalkBack pass on real device; GAP-032 locale switching on device;
> min-app-version force-upgrade verified against Phase 4 endpoint (GAP-027).
Gate addition: push received on physical device (or blocker recorded honestly);
force-upgrade path demonstrated.

## 4. Insert into Phase 11 — Security + Performance (expanded QA)
Append to Phase 11 scope:
> Gap-analysis test obligations: timezone boundary suite (GAP-001); state-transition
> fuzzing incl. patch/promote/cancel/webhook ordering (GAP-002/003/004/005);
> idempotency replay matrix (GAP-009); EXIF/magic-byte upload tests (GAP-026);
> location-privacy DTO checks by match state (GAP-037); fraud-rule fixtures (GAP-012);
> feed query-count + 10k-shift load and 100-concurrent-accept measured numbers
> (GAP-013/030 guardrails); seed-exclusion check in admin metrics (GAP-024).
Gate addition: all above executed with real counts in TEST_RESULTS.md; unresolved
P0 = release BLOCK (consistent with existing Phase 11 release gates).

## 5. Expand Phase 12 — Production Prep → "Production + Commercial Launch Readiness"
Phase 12 currently: deploy guide, Play Store, MSG91/Razorpay onboarding, CI.
Append (all P1, launch-blocking unless Ajju explicitly accepts risk in writing):
> GAP-007 scheduler actually running (expiry/reminders/purges, idempotent, logged);
> GAP-008 transactional outbox + retrying dispatcher (push after commit);
> GAP-034 real MSG91 DLT OTP, real Razorpay (behind GAP-004 guards), real FCM;
> GAP-026 object storage (S3-compatible) + EXIF strip + delete-on-replace;
> GAP-021 GST tax invoice (numbering/PDF/GSTIN) + reconciliation export
> (Ajju GST/CA decisions = BLOCKED items, recorded as such);
> GAP-022 partial refunds/credit notes/refund timeline;
> GAP-023 dispute categories/evidence/fee-hold/resolution side-effects;
> GAP-010 report/block backend + admin queue; GAP-011 employer verification gating;
> GAP-012 fraud risk queue; GAP-017 promotion offer window + standby expiry;
> GAP-018 availability used in feed/accept + overnight shifts;
> GAP-038 skill taxonomy + profile completeness; GAP-040 employer credit hold;
> GAP-024 date-ranged sliced funnel + CSV export (seed excluded);
> GAP-028 DB feature flags/kill switches + allowed-cities corridor gating;
> GAP-029 error tracking + uptime alerts + DB-aware /health + request IDs;
> GAP-033 data export + retention purges + consent versioning;
> GAP-035 automated off-box backups + **executed restore drill** + runbook.
Gate addition: restore drill evidence dated; real OTP/push/payment smoke on staging
with provider dashboards reconciled; GST invoice sample approved by Ajju/CA or
explicitly BLOCKED; kill switches demonstrated; alerts fire on forced error.
Note: items needing Ajju money/credentials/legal decisions (MSG91, Razorpay live,
GST registration, cancellation/credit policy defaults) follow existing rule —
document in BLOCKERS.md, continue independent work, never fake completion.

## 6. New Phase 15 — Post-Launch Backlog (after Phase 13 audit; not launch-blocking)
> GAP-014 recommendation depth (pass-reason capture first; offline evaluation before
> weight changes); GAP-020 agency org seats (P2 slice only — true multi-tenant SaaS
> isolation is P3, do not build); GAP-025 HTTP caching on measured evidence (Redis
> tier P3); GAP-030 scale-out triggers (Redis lock/ratelimit/WS only when measured);
> GAP-036 event bus/microservices P3 — ADR records deliberate deferral;
> GAP-039 graduated reliability consequences; CSV bulk import (GAP-016 P2 slice);
> RRULE recurrence (GAP-015 P2 slice); saved-search alerts (GAP-013 P2 slice).
> Standing deferrals reaffirmed: no wage routing/payouts in v1, workers never pay,
> no ML matching, Android-first.
Gate: each item needs a measured trigger (volume, incident, or paying-agency request)
recorded before implementation starts.

## 7. Insert into Phase 13 — Completeness Audit checklist
Append to the mandatory-areas list:
> 21 Gap-analysis closure: every GAP-001…042 verified Implemented+tested, or
> explicitly Partially completed / Blocked / Accepted-risk with Ajju sign-off;
> P0 open = audit FAIL. 22 Timezone/IST boundary evidence. 23 Collections readiness
> (credit hold, GST invoice, reconciliation tie-out). 24 Corridor gating + kill
> switches demonstrated.

## Sequencing summary
Phase 4B (P0, ~2 weeks solo incl. tests) → Phase 8 (+i18n/a11y slice) → Phase 10 →
Phase 11 (gap test obligations) → Phase 12 expanded (launch readiness; Ajju-blocked
items parallel-tracked) → Phase 13 (+gap closure) → Phase 15 backlog.
Estimated P0+P1 implementation: roughly 55–75 solo-dev days excluding Ajju-blocked
onboarding/legal time — coordinator to re-estimate per phase gate, not a commitment.

### Phase 6/8 GOD-TIER UI/UX (Ajju, mandatory)
Two PUBLIC roles only: Worker, Employer. Admin internal protected; support/finance/
security = internal admin sub-permissions, never public roles.
Benchmark: Airbnb cleanliness, Linear polish, Uber simplicity, Stripe dashboard
professionalism (references only, never copy). Redesign+implement ENTIRE app.
- Frontend audit first: docs/ui/FRONTEND_DESIGN_AUDIT.md; preserve swipe/wiring.
- Visual identity: clean minimal, hierarchy, whitespace, designed empty states.
  Avoid generic AI dashboard, excess gradients/rounding/glassmorphism/shadows,
  oversized headings, clutter, emoji icons. Tokens single source of truth.
- Worker mobile-first: welcome/OTP/onboarding/home/discover premium cards/details/
  applications-matches (match != booking)/bookings/chat/earnings (recorded shift pay
  history, honestly labelled, no fake finance)/profile-settings.
- Employer desktop-first SaaS: dashboard metrics (real data charts only), shift
  mgmt multi-step, applicants (no unnecessary private info), schedule/attendance,
  billing/reports, settings.
- Navigation worker Home/Discover/Applications/Bookings/Chat/Profile; employer
  Dashboard/Shifts/Applicants/Schedule/Messages/Billing/Settings. No inaccessible
  items, no unimplemented-feature screens.
- Component library all states; micro-interactions smooth on low-end, reduced motion.
- Responsive small/large Android, tablet, laptop, desktop; no overflow/overlap.
- Data/privacy per component + backend enforcement; API contracts not bent for UI.
- UX performance measured; WCAG 2.2 AA; strict TS, no any, zero console errors.
- Deliverables docs/ui/: FRONTEND_DESIGN_AUDIT, UI_UX_MASTER_SPECIFICATION,
  DESIGN_SYSTEM, SCREEN_INVENTORY, INFORMATION_ARCHITECTURE, WORKER_EXPERIENCE,
  EMPLOYER_EXPERIENCE, COMPONENT_LIBRARY, RESPONSIVE_DESIGN_SPEC,
  ACCESSIBILITY_REPORT, UI_API_MAPPING, UI_IMPLEMENTATION_REPORT.
- Gates: implement, tests/lint/tsc, all nav/buttons/forms tested, workflows, API
  integration, states, responsive, accessibility, browser/Android layouts, REAL
  screenshots only, regression, final visual review (first-time worker, hiring
  employer, returning user). Every visible control works.

### Phase 8/11 FINAL UI/UX ACCEPTANCE (Ajju, mandatory gate)
Independent visual+functional+usability testing across entire app:
design consistency every screen; real API/DB data accuracy (screen = DB/API);
worker/employer isolation UI+API; first-time onboarding usability; complete booking
journey usability; visual regression with baseline screenshots compared after changes;
mobile/tablet/desktop layouts; accessibility+keyboard; no dead buttons/broken
links/fake data; no inconsistent/duplicated components.
Actual screenshots as evidence in docs/evidence/ (screen/role/viewport naming).
UI/UX NOT complete on screenshots alone — real dev APIs + functional/regression
tests must pass. Remaining visual/usability defects recorded with severity; release
blockers fixed before complete; non-blockers in KNOWN_ISSUES with priority.

### FINAL CAPSTONE — Completeness, Real-World Validation & Release Readiness (Ajju, last phase)
After Phase 13, before final delivery. Review everything (repo+history, instructions,
docs/reports, traceability, code, tests, security findings, UI specs/screenshots,
bug status). Don't repeat completed work; verify implementation+evidence, never docs alone.
- docs/FINAL_COMPLETENESS_AUDIT.md: every requirement vs code/tests; COMPLETE /
  PARTIAL / MISSING / FAILED / BLOCKED / NOT APPLICABLE; P0-P3; evidence file paths,
  endpoints, test names/output, screenshots.
- Complete workflows E2E: worker (OTP->profile->availability->discovery->match->
  booking->chat/notifications->attendance->earnings/reviews->settings/deletion),
  employer (verification->profile->shifts->applicants->bookings->attendance->billing/
  reports->settings), admin (protected access, management, verification/moderation,
  disputes/reports, audit/settings). Worker+Employer ONLY public roles; admin never
  public registration — test it.
- Difficult scenarios: last-position race, capacity reduction, cancel both sides,
  expired shift/match, unavailable after apply, duplicate callbacks, payment
  failure+refund, duplicate chat, notification failure+retry, suspended employer
  active shifts, deleted/suspended worker active bookings, disconnect/reconnect,
  concurrent updates. Transactions/idempotency/state validation.
- Security/privacy independent verify at API level: isolation all directions, admin
  restrictions, IDOR/BOLA, escalation, OTP brute/replay/enumeration, JWT expiry/
  logout, exposure, upload, rate limit, audit, deletion/retention.
- Product quality: buttons/forms, no dead nav/fake data/hardcoded success, states,
  unambiguous statuses, responsive, accessibility/keyboard, design consistency,
  no cross-role leakage; review as first-time worker/hiring employer/returning user.
- Production/ops: env/secrets, migrations+rollback, backup + ACTUAL restore,
  error tracking/logs, monitoring/alerts, CI/CD gates, dependency/license scan,
  Docker build/deploy config, capacity/load, policies (privacy/terms/consent/
  cancellation/refund), support/incident procedures. No paid activation/deploy
  without Ajju.
- Implement remaining: all verified P0, feasible P1, partial launch requirements;
  regression per fix; full suite re-run; preserve user changes; two public roles.
- Reports: docs/FINAL_COMPLETENESS_AUDIT.md, FINAL_WORKFLOW_VALIDATION.md,
  FINAL_SECURITY_VALIDATION.md, FINAL_PRODUCTION_READINESS.md,
  FINAL_REGRESSION_REPORT.md, FINAL_RELEASE_CHECKLIST.md, FINAL_HANDOVER.md.
  Actual commands/results/failures/risks/screenshots/evidence.
- FINAL VERDICT exactly one: READY FOR RELEASE / READY WITH ACCEPTED RISKS /
  NOT READY / BLOCKED. Explain completed, fixed in mission, incomplete, Ajju
  approvals needed, Android verified?, backup restore tested?, security+performance
  passed?, worker+employer workflows passed? Never claim without evidence.
  Checkpoint on interruption, resume from it.

### MASTER MISSION ADDENDUM — Research, Mobile+Web Platform (Ajju, stricter wins)
- Independent research docs/research/: MARKET_RESEARCH, COMPETITOR_ANALYSIS,
  USER_PERSONAS (hypotheses labelled, never invented interviews), USER_JOURNEYS,
  TECHNOLOGY_RESEARCH, INDIA_BUSINESS_AND_LEGAL_RESEARCH, PRODUCT_OPPORTUNITY_ANALYSIS
  (sources, dates, confidence; reuse 2026-12-26 India research, update don't redo).
- Product definition docs/product/: MASTER_PRODUCT_REQUIREMENTS, PRODUCT_ROADMAP,
  FEATURE_PRIORITY_MATRIX, ACCEPTANCE_CRITERIA, REQUIREMENT_TRACEABILITY.
- Worker mobile Android-primary/iOS-compatible; employer mobile essential ops;
  employer web main business interface; worker web complete responsive; admin web
  protected least-privilege. MOBILE/WEB FEATURE MATRIX per feature x surfaces +
  API dependency + data access + offline + acceptance.
- Design docs/ui/: MOBILE_DESIGN_SPEC, WEB_DESIGN_SPEC (+ existing god-tier set).
- State machines documented separately: Swipe/Match/Application/Shortlist/Booking/
  Confirmed/Attendance/Completion/Payment/Review — never collapsed.
- Matching explainable, no unfair discrimination, cold-start/sparse/inaccurate handled.
- Offline/network: cached reads, idempotent retry, connection status, pending
  messages, sync status, secure tokens; critical ops backend-confirmed only.
- Business model research (employer fees/posting/commission/subscription/bulk/premium);
  workers never pay (standing decision); no real payments without approval.
- Final deliverables incl. docs/FINAL_PRODUCT_SPECIFICATION, FINAL_MOBILE_DELIVERY,
  FINAL_WEB_DELIVERY, FINAL_BACKEND_DELIVERY, FINAL_QA_REPORT, FINAL_SECURITY_REPORT,
  FINAL_PERFORMANCE_REPORT, FINAL_DEPLOYMENT_GUIDE, FINAL_HANDOVER.
- Acceptance gates 1-15 (independent worker/employer journeys, comms, attendance,
  payment traceability, secure admin, isolation, real data mobile+web, no broken
  nav/forms, workflows pass, Android build verified or blocked, web prod build,
  security+performance documented, backup+restore tested, deploy+rollback verified).
  Verdict READY / READY WITH ACCEPTED RISKS / NOT READY / BLOCKED with evidence.

### UI SCOPE CORRECTION (Ajju critique of reference boards, mandatory)
Boards are a showcase, NOT a complete spec. Do not build only 5-6 attractive screens.
SCREEN_INVENTORY must cover + implement all P0/P1:
Worker mobile: OTP/registration/onboarding, complete profile, skills/experience/
availability, filters+search, full shift details, application status, accepted match
+ standby status, booking reconfirmation, check-in/out, attendance history, earnings
+ payment history, notifications centre, help/report/block/account deletion.
Employer mobile: business registration+verification, create shift wizard, edit/pause/
cancel, applicant details, accept/reject, standby management, booking roster,
attendance management, chat, billing+payment status, notifications+settings.
Employer web: complete shift management, multi-step creation, applicant management,
worker comparison, calendar+scheduling, bulk hiring, bulk attendance, workforce,
invoices+GST documents, refunds+disputes, hiring analytics, verification+team settings.
Admin web: worker management, employer verification, shift moderation, fraud risk
queue, dispute management, payment+fee reconciliation, refund management,
reports+grievances, audit logs, admin permissions, platform configuration.
UI states per screen: Loading/Empty/Error/Success/Offline/Pending/Expired/Blocked + prior states.
Business rules visible in UI copy/flows: worker never charged; employer fee only on
attendance-confirmed filled shift default Rs199; phone/exact venue private pre-match;
never confirm beyond capacity (standby instead); employer pays wages directly, v1 no
platform wage routing — UI must not imply platform pays wages.
Final UI evidence: large organised product-design board, all major screens per
platform (worker mobile journey, employer mobile, worker web, employer web, admin
web) from ACTUAL implemented screenshots + complete screen inventory.
Beautiful home + incomplete workflows = FAIL.

### STANDING AUTONOMY DIRECTIVE (Ajju, final expectation)
Complete ownership. Ajju will not prompt step-by-step. Coordinator decides what
ShiftMatch needs to be industry-standard web+app: analyze end-to-end, discover gaps,
fix missing, research new features (add valuable with business value+priority, skip
unjustified with documented reasoning), improve UI, security/QA/performance,
optimize — proactively. Do not stop until product complete+tested or genuine Ajju
blocker (money, real SMS/payment activation, production deploy, destructive/
irreversible business decision, missing credentials). READY FOR RELEASE only with
actual evidence: commit hash, commands, real test output, screenshots, evidence paths.

### Phase 8 COMPLETION CRITERIA (Ajju)
Complete ONLY when Worker+Employer+Admin all screens connected to actual backend
(real API data, no mock/fake), all responsive mobile/tablet/desktop, workflows
tested (functional+regression evidence, screenshots). Then Phase 9->17 frozen
roadmap; Phase 11 QA, 12 Security, 13 Performance mandatory, never skipped.

### FEATURES BATCH (Ajju "saare ke saare bana", inside Phase 7/8/9 tasks)
1. No-show guarantee: standby auto-promote; unfilled -> fee waived + ledger + employer status.
2. Wage confirmation: worker confirms received/not (amount+time), dispute flow,
   "pays on time" employer badge on shift card. Record only, no wage routing.
3. Worker reliability score: attendance/punctuality/reconfirm/rating/cancels;
   employer sort/filter; feed priority; explainable, cold-start.
4. Urgent shift boost: extra pay, nearby eligible workers notified (sandbox push), card badge.
5. Repeat hire + buddy shifts: favourite re-invite team; buddy-apply together/solo choice.
6. Net-pay calculator: estimated travel distance/cost + net saving, labelled estimate.
Each: API+migration+UI+contract/RBAC/regression tests+evidence+screenshots.
