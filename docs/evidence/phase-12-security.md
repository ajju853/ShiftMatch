# Evidence — Phase 12 Security & Compliance

Date: 2026-12-26 · Branch: `feat/complete-product` · Base commit: `43a4d4a`
Verdict: **PASS_WITH_ACCEPTED_RISK** (no unresolved Critical/High).
Internal audit only — external pentest still required before production.

## Commands + real results
- `cd backend && .venv/bin/python -m pytest -q` → **437 passed** (baseline 412 + 25 new security tests), 2 warnings.
- `npx jest` → **85 passed, 7 skipped** (baseline unchanged).
- `npx tsc --noEmit` → clean.
- Migration `e5f6a7b8c9d0` exercised by the Phase 11 migration tests inside the full suite (base→head, downgrade→upgrade, drift check).
- SBOM: `backend/.venv/bin/python -m pip list --format=json` → `docs/security/sbom-python.json`; `npm ls --all --json` → `docs/security/sbom-npm.json`; licenses in `docs/security/LICENSES-{python,npm}.md`.
- Scanners honestly NOT run: pip-audit/bandit not installed; `npm audit` failed with registry `403 policy_denied`. Manual SAST + secret grep instead (results in audit report SEC-12). No scanner result is claimed.

## Deliverables
- `docs/security/SECURITY_AUDIT_REPORT.md` (SEC-01..14, severity/repro/impact/root cause/fix/test/status)
- `docs/security/THREAT_MODEL.md`, `OWASP_TRACEABILITY.md`, `SECURITY_REGRESSION_TESTS.md`
- `docs/security/sbom-python.json`, `sbom-npm.json`, `LICENSES-python.md`, `LICENSES-npm.md`
- Code fixes across config/deps/security/auth/main/chat/admin/safety/disputes/payments/shifts/matches/users/notify/push/sms/storage/jobs/ratelimit/locking/models + migration + compose/Dockerfile hardening.
- `backend/tests/test_phase12_security.py` (25 regression tests); 4 pre-existing tests updated for intentional behaviour changes (session revocation, jobs purge counts), rationale in-test.

## Notes
- Pre-existing uncommitted change to `docs/api/API_ERROR_CATALOG.md` was present before this phase and was not touched.
- No push/deploy/real credentials used. Commit is coordinator's step.
