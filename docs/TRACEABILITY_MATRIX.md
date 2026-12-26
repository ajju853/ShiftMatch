# ShiftMatch — Traceability Matrix
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Requirement → implementation file → API → DB → test → status. Files: backend/app/routers/*, services.py, models.py, schemas.py; frontend src/*.
| ID | Requirement | File | API | DB | Test | Status |
|---|---|---|---|---|---|---|
| AUTH-001 | Request OTP | backend/app (routers/services/models/schemas) | `POST /auth/otp/request` | otp_codes | test_auth.py | Implemented |
| AUTH-002 | Verify OTP / sign up | backend/app (routers/services/models/schemas) | `POST /auth/otp/verify` | users, otp_codes, refresh_tokens | test_auth.py | Implemented |
| AUTH-003 | Refresh session (rotation) | backend/app (routers/services/models/schemas) | `POST /auth/refresh` | refresh_tokens | test_auth.py | Implemented |
| AUTH-004 | Logout | backend/app (routers/services/models/schemas) | `POST /auth/logout` | refresh_tokens | test_auth.py | Implemented |
| AUTH-005 | Role & ownership authorisation | backend/app (routers/services/models/schemas) | `all protected routes` | users.role | test_auth/shifts/match_flow | Implemented (G2 gap) |
| AUTH-006 | Account deletion | backend/app (routers/services/models/schemas) | `DELETE /me` | users.deleted_at, refresh_tokens | test_phase2.py | Implemented (UI Planned Phase 4) |
| WORKER-001 | Worker profile | backend/app (routers/services/models/schemas) | `GET/PATCH /me` | users | test_auth.py | Implemented (G8) |
| WORKER-002 | Profile photo upload | backend/app (routers/services/models/schemas) | `POST /me/photo` | users.photo_url, uploads/ | test_phase2.py | Implemented (UI Planned) |
| WORKER-003 | Availability windows | backend/app (routers/services/models/schemas) | `GET/PUT /me/availability` | worker_availability | test_phase2.py | Implemented (UI Planned) |
| WORKER-004 | Reliability stats | backend/app (routers/services/models/schemas) | `GET /me, candidates` | matches, ratings | test_match_flow.py | Implemented |
| WORKER-005 | Worker never pays | backend/app (routers/services/models/schemas) | `—` | — | manual review | Implemented (policy) |
| EMPLOYER-001 | Employer profile | backend/app (routers/services/models/schemas) | `GET/PATCH /me` | users | test_auth.py | Implemented (G8) |
| EMPLOYER-002 | Fee ledger view | backend/app (routers/services/models/schemas) | `GET /employer/fees` | fees | test_match_flow.py | Implemented |
| EMPLOYER-003 | Candidates list | backend/app (routers/services/models/schemas) | `GET /shifts/{id}/candidates` | matches, users | test_match_flow.py | Implemented (G1 High) |
| EMPLOYER-004 | Repeat booking / favourites | backend/app (routers/services/models/schemas) | `—` | — | — | Planned |
| SHIFT-001 | Create shift | backend/app (routers/services/models/schemas) | `POST /shifts` | shifts | test_shifts.py | Implemented |
| SHIFT-002 | Worker feed (scored) | backend/app (routers/services/models/schemas) | `GET /shifts` | shifts, users | test_shifts.py | Implemented |
| SHIFT-003 | My shifts | backend/app (routers/services/models/schemas) | `GET /shifts/mine` | shifts | test_shifts.py | Implemented |
| SHIFT-004 | Shift detail | backend/app (routers/services/models/schemas) | `GET /shifts/{id}` | shifts | test_shifts.py | Implemented (G2) |
| SHIFT-005 | Patch shift | backend/app (routers/services/models/schemas) | `PATCH /shifts/{id}` | shifts | test_shifts.py | Implemented |
| SHIFT-006 | Cancel shift | backend/app (routers/services/models/schemas) | `POST /shifts/{id}/cancel` | shifts, matches | test_shifts.py | Implemented |
| MATCH-001 | Swipe like/pass/super-like | backend/app (routers/services/models/schemas) | `POST /shifts/{id}/swipe` | swipes, matches | test_match_flow.py | Implemented |
| MATCH-002 | Accept / standby | backend/app (routers/services/models/schemas) | `POST /matches/{id}/accept` | matches | test_match_flow/phase2 | Implemented (G7 residual) |
| MATCH-003 | Reject candidate | backend/app (routers/services/models/schemas) | `POST /matches/{id}/reject` | matches | test_match_flow.py | Implemented |
| MATCH-004 | Cancel match + promote standby | backend/app (routers/services/models/schemas) | `POST /matches/{id}/cancel` | matches | test_match_flow.py | Implemented |
| MATCH-005 | My matches | backend/app (routers/services/models/schemas) | `GET /matches/mine` | matches, shifts, messages | test_match_flow.py | Implemented |
| MATCH-006 | Match expiration | backend/app (routers/services/models/schemas) | `— (service)` | matches.status=expired | test_phase2.py | Implemented (scheduler Planned Phase 7) |
| MATCH-007 | Compatibility score | backend/app (routers/services/models/schemas) | `GET /shifts, candidates` | matches.score frozen at swipe | test_shifts.py | Implemented |
| BOOKING-001 | Reconfirm | backend/app (routers/services/models/schemas) | `POST /matches/{id}/reconfirm` | matches | test_match_flow.py | Implemented |
| BOOKING-002 | Availability conflict block | backend/app (routers/services/models/schemas) | `POST /matches/{id}/accept` | worker_availability, matches | test_phase2.py | Implemented |
| BOOKING-003 | Attendance | backend/app (routers/services/models/schemas) | `POST /matches/{id}/attendance` | matches, fees | test_match_flow.py | Implemented |
| BOOKING-004 | Ratings | backend/app (routers/services/models/schemas) | `POST /matches/{id}/rating` | ratings | test_match_flow.py | Implemented |
| BOOKING-005 | Reconfirm reminders | backend/app (routers/services/models/schemas) | `— (service)` | notifications | test_phase2.py | Implemented (scheduler Planned) |
| CHAT-001 | Chat history + send (REST) | backend/app (routers/services/models/schemas) | `GET/POST /matches/{id}/messages` | messages | test_chat.py | Implemented |
| CHAT-002 | Chat WebSocket | backend/app (routers/services/models/schemas) | `WS /ws/matches/{id}` | messages | test_chat.py | Implemented (G6) |
| CHAT-003 | Read receipts + unread | backend/app (routers/services/models/schemas) | `POST /matches/{id}/messages/read; GET /chat/unread-count` | messages.read_at | test_phase2.py | Implemented (UI partial) |
| CHAT-004 | Report/block in chat | backend/app (routers/services/models/schemas) | `—` | — | — | Planned |
| PAYMENT-001 | Fee creation | backend/app (routers/services/models/schemas) | `POST attendance (side effect)` | fees | test_match_flow.py | Implemented |
| PAYMENT-002 | Invoice grouping | backend/app (routers/services/models/schemas) | `GET /employer/invoices` | invoices, fees.invoice_id | test_phase2.py | Implemented (sandbox) |
| PAYMENT-003 | Pay initiate (sandbox) | backend/app (routers/services/models/schemas) | `POST /employer/invoices/{id}/pay/initiate` | payments, invoices | test_phase2.py | Implemented (sandbox) |
| PAYMENT-004 | Webhook verify + settle | backend/app (routers/services/models/schemas) | `POST /payments/webhook/razorpay` | webhook_events, payments, invoices, fees | test_phase2.py | Implemented (sandbox) |
| PAYMENT-005 | Refund state machine | backend/app (routers/services/models/schemas) | `POST /employer/invoices/{id}/refund/request; /admin/invoices/{id}/refund/approve|process` | invoices, fees, audit_logs | test_phase2.py | Implemented (sandbox) |
| PAYMENT-006 | Real Razorpay + wage non-routing | backend/app (routers/services/models/schemas) | `same endpoints` | same | — | Planned Phase 7 |
| ADMIN-001 | Admin role + metrics | backend/app (routers/services/models/schemas) | `GET /admin/metrics` | all tables (aggregates) | test_phase2.py | Implemented (UI Planned Phase 4) |
| ADMIN-002 | User management | backend/app (routers/services/models/schemas) | `GET /admin/users; POST /admin/users/{id}/suspend|unsuspend` | users.is_suspended | test_phase2.py | Implemented (UI Planned) |
| ADMIN-003 | Employer verification | backend/app (routers/services/models/schemas) | `POST /admin/employers/{id}/verify` | users.is_verified | test_phase2.py | Implemented (UI Planned) |
| ADMIN-004 | Shift moderation | backend/app (routers/services/models/schemas) | `GET /admin/shifts; POST /admin/shifts/{id}/moderate` | shifts.status | test_phase2.py | Implemented (UI Planned) |
| ADMIN-005 | Disputes | backend/app (routers/services/models/schemas) | `POST /disputes; GET /admin/disputes; POST /admin/disputes/{id}/resolve` | disputes | test_phase2.py | Implemented (UI Planned) |
| ADMIN-006 | Audit log | backend/app (routers/services/models/schemas) | `GET /admin/audit-logs` | audit_logs | test_phase2.py | Implemented (UI Planned) |
| NOTIF-001 | In-app notifications | backend/app (routers/services/models/schemas) | `GET /notifications` | notifications | test_phase2.py | Implemented (UI Planned Phase 4) |
| NOTIF-002 | Unread + mark read | backend/app (routers/services/models/schemas) | `GET /notifications/unread-count; POST /notifications/{id}/read; POST /notifications/read-all` | notifications.read_at | test_phase2.py | Implemented (UI Planned) |
| NOTIF-003 | Notification preferences | backend/app (routers/services/models/schemas) | `GET/PATCH /notifications/preferences` | notification_preferences | test_phase2.py | Implemented (UI Planned) |
| NOTIF-004 | Push delivery (FCM) | backend/app (routers/services/models/schemas) | `— (app/push.py stub)` | — (table Planned) | — | Partial (stub) |
