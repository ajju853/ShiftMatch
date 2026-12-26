# ShiftMatch — Task Backlog
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

## Phase 3 API hardening
DTOs no ORM leak; G1 phone pre-match, G2 auth shift detail, G8 role patch/photo_url, G9 extra=forbid, G10 error codes, G11 eager loading; /api/v1 ADR; contract tests.
## Phase 4 Frontend + admin
Admin screens (metrics/users/employers/verification/shifts/disputes/payments/audit), notifications UI+badge, availability editor, date/time picker, photo UI, settings/deletion/privacy, G13 token winner. Gate tsc/lint/Jest/web build/E2E smoke.
## Phase 5 Android
Generate android/ RN 0.73.4 template, icon placeholder, permissions, cleartext dev doc, signing doc; debug APK only if SDK present else Windows steps + blocker.
## Phase 6 Security + QA
OWASP review G3–G7, IDOR matrix, concurrency, WS recheck, perf smoke measured.
## Phase 7 Production prep
VPS+Postgres+TLS compose, backups, monitoring, cron, Play checklist, MSG91 DLT + Razorpay onboarding (Ajju), CI fix manual (G12).
## Phase 8 Final verification
Full regression, traceability final, delivery classification, push/PR only after Ajju approval.
## Later
Hindi/Marathi UI, report/block, repeat booking/favourites, skill taxonomy, real FCM device tokens, S3 storage, PyJWT.
