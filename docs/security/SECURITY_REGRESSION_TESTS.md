# Security Regression Tests — Phase 12

Suite: `backend/tests/test_phase12_security.py` (25 tests). Run:
`cd backend && .venv/bin/python -m pytest tests/test_phase12_security.py -q`

| Finding | Test(s) |
|---|---|
| SEC-01 prod defaults | `test_sec01_prod_refuses_dev_defaults` |
| SEC-02 headers/CORS/body cap | `test_sec02_security_headers_cors_and_body_cap` |
| SEC-03 JWT forgery | `test_sec03_jwt_forgery_variants_rejected` (iss/aud/alg-none/wrong-secret/expired/type confusion) |
| SEC-03 logout | `test_sec03_logout_revokes_access_and_refresh` |
| SEC-03 refresh reuse | `test_sec03_refresh_reuse_revokes_family` |
| SEC-03 suspend | `test_sec03_suspend_revokes_sessions_permanently` |
| SEC-04 OTP | `test_sec04_otp_superseded_and_consumed_on_failure`, `test_sec04_otp_request_no_enumeration_and_ip_limit` |
| SEC-05 mass assignment | `test_sec05_mass_assignment_and_role_escalation` |
| SEC-06 WS | `test_sec06_ws_recheck_and_frame_guards` |
| SEC-07 IDOR matrix | `test_sec07_idor_matrix` (worker/employer/admin/chat/payment/notification) |
| SEC-07 state guards | `test_sec07_moderate_terminal_and_report_reresolve`, `test_sec07_dispute_report_reference_validation` |
| SEC-08 exposure | `test_sec08_sensitive_field_exposure`, `test_sec08_conflict_error_does_not_leak_other_booking`, `test_sec08_fee_waive_not_notified_to_worker`, `test_sec08_notification_data_allowlist` |
| SEC-09 device | `test_sec09_device_token_transfer` |
| SEC-10 webhook | `test_sec10_webhook_malformed_shapes_never_500` |
| SEC-11 upload/injection | `test_sec11_upload_polyglot_and_magic`, `test_sec11_injection_and_stored_xss_inert`, `test_sec11_shift_venue_locked_after_confirm` |
| SEC-14 DPDP | `test_sec14_export_consent_and_erasure`, `test_sec14_suspended_user_can_export_and_delete`, `test_sec14_retention_purge` |

Pre-existing coverage relied on: Phase 11 fuzz/IDOR/concurrency (244 fuzz
cases), contract tests (secret-field scanner), chat WS auth tests, webhook
idempotency tests, photo EXIF tests. Behaviour changes that intentionally
broke old expectations (updated with rationale in-test): pre-suspension
tokens no longer revive after unsuspend (3 tests); jobs result gained
purge counts (1 test).
