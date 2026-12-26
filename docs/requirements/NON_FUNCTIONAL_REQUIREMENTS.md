# ShiftMatch — Non-Functional Requirements
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

| ID | Requirement | Target / current | Status |
|---|---|---|---|
| NFR-001 Performance | Feed/candidates p95 | Target <500ms at launch scale; **not measured** — Phase 6 perf smoke on seeded DB | Planned measurement |
| NFR-002 Scalability | Single-instance FastAPI + Postgres prod / SQLite dev | Launch scale; WS in-process (multi-instance needs Redis/Valkey pub/sub) | Implemented (single instance) |
| NFR-003 Availability | Health endpoint, graceful errors | GET /health; no SLA claimed | Partial |
| NFR-004 Security | OWASP review, IDOR matrix, OTP abuse, rate limits | Controls in [../SECURITY_AND_PRIVACY.md](../SECURITY_AND_PRIVACY.md); gaps G1–G13; full review Phase 6 | Partial |
| NFR-005 Privacy | DPDP minimisation, deletion, no Aadhaar v1 | AUTH-006 implemented; notice/consent UI Phase 4/7 | Partial |
| NFR-006 Reliability | Idempotency: fee unique match, webhook event, client_msg_id, pay key | Implemented + tested | Implemented |
| NFR-007 Concurrency | Parallel accepts ≤ slots | Lock+FOR UPDATE+recount; test 5 accepts/2 slots; G7 renumber residual | Implemented |
| NFR-008 Maintainability | Migrations every DB change; explicit DTOs | Alembic present; DTO hardening Phase 3 (G1/G8/G9/G11) | Partial |
| NFR-009 Accessibility | Touch ≥44px, contrast AA tokens in theme.ts | Tokens defined; audit not done | Partial |
| NFR-010 Localisation | Hindi/Marathi key flows | Planned; English UI today | Planned |
| NFR-011 Observability | JSON logs; metrics endpoint | Admin metrics live; alerting/monitoring Phase 7 | Partial |
| NFR-012 Portability | Web today, Android Phase 5, iOS later | RN 0.73.4 + react-native-web | Partial |
No performance/availability numbers are claimed without measurement (TEST_RESULTS.md).
