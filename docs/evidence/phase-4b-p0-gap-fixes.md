# Evidence — Phase 4B P0 Gap Fixes (2026-12-26)
Gate A: GAP-001 IST timezone everywhere (timeutil), GAP-002 shift PATCH guards,
GAP-003 accept/promotion guards + standby conflict skip + dense renumber,
GAP-004 webhook amount/currency verify + quarantine + terminal guard + frozen invoice,
GAP-005 cancellation reason required + counterpart always notified + late-cancel counters,
GAP-006 attendance contest window + fee hold/waive + admin waive endpoint,
GAP-007 scheduler `python -m app.jobs`, GAP-024 metrics exclude seed.
Gate B: pytest 89 passed (58+31 new); coordinator re-run TZ=UTC: 89 passed 15.49s.
Migration b7c4d2e91a05 upgrade/downgrade/upgrade verified (team, scratch SQLite).
Gate C: contract changes documented in docs/API_CONTRACT.md (cancel reason required,
webhook currency required, GET invoices non-mutating, metrics seed exclusion).
Gate D: no new N+1 introduced (bulk helpers reused). Gate E: existing tests updated
only for intentional contract changes. Gate F: this file.
Decision: PASS. Deferred: GAP-018 availability enforcement, GAP-017 promotion window,
late-cancel fee policy (Ajju approval), cron daemon install (deployment).
