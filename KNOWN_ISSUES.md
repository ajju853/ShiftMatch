# ShiftMatch — Known Issues / Defect Records

| ID | Severity | Issue | Repro | Root cause | Fix phase | Regression test |
|---|---|---|---|---|---|---|
| G1 FIXED Phase4 | High | Candidate list exposes worker phone before match | GET /shifts/{id}/candidates → worker.phone | CandidateOut embeds full UserOut | Phase 3 | contract test asserting no phone pre-match |
| G2 FIXED Phase4 | Medium | GET /shifts/{id} unauthenticated | curl without token → 200 | route has no auth dependency | Phase 3 | auth test |
| G3 FIXED Phase12 (SEC-01/02) | Medium | Dev JWT secret + CORS `*` defaults — prod now fail-closed, CORS credentials off | config.py defaults | dev convenience | Phase 6/7 | config test in prod env |
| G4 | Low | python-jose maintenance risk | requirements | library upkeep | Phase 6 | — |
| G5 PARTIAL Phase12 (in-memory limiter, more actions covered) | Medium | No rate limits beyond OTP | hammer endpoints | not implemented | Phase 6 | rate-limit test |
| G6 PARTIAL Phase12 (SEC-06/13) | Medium | WS token in query string (residual); mid-connection recheck FIXED | /ws/matches/{id}?token= | design choice | Phase 6 | WS auth tests exist; recheck test to add |
| G7 | Medium | Slot-accept race mitigated (lock+FOR UPDATE) but standby renumber gaps possible | parallel accepts | partial guard | Phase 6 | concurrency test exists (5 accepts/2 slots) |
| G8 FIXED Phase4 | Medium | Role-blind profile patch; arbitrary photo_url | PATCH /me | schema too permissive | Phase 3 | validation tests |
| G9 FIXED Phase4 | Low | Unknown input fields silently ignored | POST /shifts with extra field | Pydantic default extra=ignore | Phase 3 | contract test |
| G10 FIXED Phase4 | Low | Error responses have no machine error codes | any 4xx → {detail} | no error catalog yet | Phase 3 | contract tests |
| G11 FIXED Phase4 | Low | No eager loading → N+1 in list serializers | admin users/candidates lists | lazy relationships | Phase 3 | query-count check |
| G12 | Low | CI triggers on main/develop, default branch is master; backend pytest not in CI; Android job needs android/ | .github/workflows/ci.yml | stale config; GitHub App cannot push workflow files | Phase 7 (Ajju manual) | — |
| G13 | Low | Two design token systems (theme.ts vs premium.ts) | src/constants/ | parallel evolution | Phase 4 | tsc/lint |

Phase 12 security audit: docs/security/SECURITY_AUDIT_REPORT.md (SEC-01..14; Critical/High fixed, residuals listed there).

Bug hunt 2026-12-26: 44 found / 38 fixed / 6 Partial — docs/qa/BUG_HUNT_REPORT.md (BH-01 Critical signup OTP fixed; BH-39/40/43 Medium Partial).
