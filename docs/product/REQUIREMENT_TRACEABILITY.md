# ShiftMatch — Requirement Traceability

Date: 2026-12-26 · Source: repo `docs/requirements/FUNCTIONAL_REQUIREMENTS.md` (53 FR IDs) as read 2026-12-26. Status column reproduces that doc (backend 45 tests at its writing); coordinator reports 89 tests and newer code (e.g. fee held/waived) — **re-verify every Status against current code/tests before relying on it (GAP-042)**. Gap column maps launch work.

| FR ID | Requirement | Priority | API | DB | Tests (doc) | Status (doc) | Gap / launch note |
|---|---|---|---|---|---|---|---|
| AUTH-001 | Request OTP | P0 | POST /auth/otp/request | otp_codes | test_auth.py | Implemented | — |
| AUTH-002 | Verify OTP / sign up | P0 | POST /auth/otp/verify | users, otp_codes, refresh_tokens | test_auth.py | Implemented | — |
| AUTH-003 | Refresh session (rotation) | P0 | POST /auth/refresh | refresh_tokens | test_auth.py | Implemented | — |
| AUTH-004 | Logout | P0 | POST /auth/logout | refresh_tokens | test_auth.py | Implemented | — |
| AUTH-005 | Role & ownership authorisation | P0 | all protected routes | users.role | test_auth/shifts/match_flow | Implemented (G2 gap) | — |
| AUTH-006 | Account deletion | P0 | DELETE /me | users.deleted_at, refresh_tokens | test_phase2.py | Implemented (UI Planned Phase 4) | GAP-033 export/web deletion |
| WORKER-001 | Worker profile | P0 | GET/PATCH /me | users | test_auth.py | Implemented (G8) | — |
| WORKER-002 | Profile photo upload | P1 | POST /me/photo | users.photo_url, uploads/ | test_phase2.py | Implemented (UI Planned) | GAP-026 storage/EXIF |
| WORKER-003 | Availability windows | P1 | GET/PUT /me/availability | worker_availability | test_phase2.py | Implemented (UI Planned) | GAP-018 availability used |
| WORKER-004 | Reliability stats | P0 | GET /me, candidates | matches, ratings | test_match_flow.py | Implemented | — |
| WORKER-005 | Worker never pays | P0 | — | — | manual review | Implemented (policy) | — |
| EMPLOYER-001 | Employer profile | P0 | GET/PATCH /me | users | test_auth.py | Implemented (G8) | — |
| EMPLOYER-002 | Fee ledger view | P0 | GET /employer/fees | fees | test_match_flow.py | Implemented | — |
| EMPLOYER-003 | Candidates list | P0 | GET /shifts/{id}/candidates | matches, users | test_match_flow.py | Implemented (G1 High) | GAP-011/037 badges/privacy |
| EMPLOYER-004 | Repeat booking / favourites | P2 | — | — | — | Planned | GAP-019 P1 |
| SHIFT-001 | Create shift | P0 | POST /shifts | shifts | test_shifts.py | Implemented | — |
| SHIFT-002 | Worker feed (scored) | P0 | GET /shifts | shifts, users | test_shifts.py | Implemented | GAP-013 filters |
| SHIFT-003 | My shifts | P0 | GET /shifts/mine | shifts | test_shifts.py | Implemented | — |
| SHIFT-004 | Shift detail | P0 | GET /shifts/{id} | shifts | test_shifts.py | Implemented (G2) | — |
| SHIFT-005 | Patch shift | P1 | PATCH /shifts/{id} | shifts | test_shifts.py | Implemented | GAP-002 P0 |
| SHIFT-006 | Cancel shift | P0 | POST /shifts/{id}/cancel | shifts, matches | test_shifts.py | Implemented | GAP-005 notify |
| MATCH-001 | Swipe like/pass/super-like | P0 | POST /shifts/{id}/swipe | swipes, matches | test_match_flow.py | Implemented | — |
| MATCH-002 | Accept / standby | P0 | POST /matches/{id}/accept | matches | test_match_flow/phase2 | Implemented (G7 residual) | GAP-003 P0 |
| MATCH-003 | Reject candidate | P0 | POST /matches/{id}/reject | matches | test_match_flow.py | Implemented | — |
| MATCH-004 | Cancel match + promote standby | P0 | POST /matches/{id}/cancel | matches | test_match_flow.py | Implemented | GAP-005/017 |
| MATCH-005 | My matches | P0 | GET /matches/mine | matches, shifts, messages | test_match_flow.py | Implemented | — |
| MATCH-006 | Match expiration | P1 | — (service) | matches.status=expired | test_phase2.py | Implemented (scheduler Planned Phase 7) | GAP-007 scheduler |
| MATCH-007 | Compatibility score | P0 | GET /shifts, candidates | matches.score frozen at swipe | test_shifts.py | Implemented | — |
| BOOKING-001 | Reconfirm | P0 | POST /matches/{id}/reconfirm | matches | test_match_flow.py | Implemented | — |
| BOOKING-002 | Availability conflict block | P0 | POST /matches/{id}/accept | worker_availability, matches | test_phase2.py | Implemented | — |
| BOOKING-003 | Attendance | P0 | POST /matches/{id}/attendance | matches, fees | test_match_flow.py | Implemented | GAP-006 contest/hold |
| BOOKING-004 | Ratings | P1 | POST /matches/{id}/rating | ratings | test_match_flow.py | Implemented | — |
| BOOKING-005 | Reconfirm reminders | P1 | — (service) | notifications | test_phase2.py | Implemented (scheduler Planned) | GAP-007 scheduler |
| CHAT-001 | Chat history + send (REST) | P0 | GET/POST /matches/{id}/messages | messages | test_chat.py | Implemented | — |
| CHAT-002 | Chat WebSocket | P0 | WS /ws/matches/{id} | messages | test_chat.py | Implemented (G6) | — |
| CHAT-003 | Read receipts + unread | P1 | POST /matches/{id}/messages/read; GET /chat/unread-count | messages.read_at | test_phase2.py | Implemented (UI partial) | — |
| CHAT-004 | Report/block in chat | P1 | — | — | — | Planned | GAP-010 P1 |
| PAYMENT-001 | Fee creation | P0 | POST attendance (side effect) | fees | test_match_flow.py | Implemented | — |
| PAYMENT-002 | Invoice grouping | P0 | GET /employer/invoices | invoices, fees.invoice_id | test_phase2.py | Implemented (sandbox) | — |
| PAYMENT-003 | Pay initiate (sandbox) | P0 | POST /employer/invoices/{id}/pay/initiate | payments, invoices | test_phase2.py | Implemented (sandbox) | — |
| PAYMENT-004 | Webhook verify + settle | P0 | POST /payments/webhook/razorpay | webhook_events, payments, invoices, fees | test_phase2.py | Implemented (sandbox) | GAP-004 P0 guards |
| PAYMENT-005 | Refund state machine | P1 | POST /employer/invoices/{id}/refund/request; /admin/invoices/{id}/refund/approve|process | invoices, fees, audit_logs | test_phase2.py | Implemented (sandbox) | GAP-022 partial/credit note |
| PAYMENT-006 | Real Razorpay + wage non-routing | P1 | same endpoints | same | — | Planned Phase 7 | GAP-034 live, Ajju approval |
| ADMIN-001 | Admin role + metrics | P0 | GET /admin/metrics | all tables (aggregates) | test_phase2.py | Implemented (UI Planned Phase 4) | GAP-024 funnel/seed |
| ADMIN-002 | User management | P0 | GET /admin/users; POST /admin/users/{id}/suspend|unsuspend | users.is_suspended | test_phase2.py | Implemented (UI Planned) | — |
| ADMIN-003 | Employer verification | P1 | POST /admin/employers/{id}/verify | users.is_verified | test_phase2.py | Implemented (UI Planned) | GAP-011 gating |
| ADMIN-004 | Shift moderation | P0 | GET /admin/shifts; POST /admin/shifts/{id}/moderate | shifts.status | test_phase2.py | Implemented (UI Planned) | — |
| ADMIN-005 | Disputes | P0 | POST /disputes; GET /admin/disputes; POST /admin/disputes/{id}/resolve | disputes | test_phase2.py | Implemented (UI Planned) | GAP-023 typed/hold |
| ADMIN-006 | Audit log | P0 | GET /admin/audit-logs | audit_logs | test_phase2.py | Implemented (UI Planned) | — |
| NOTIF-001 | In-app notifications | P0 | GET /notifications | notifications | test_phase2.py | Implemented (UI Planned Phase 4) | — |
| NOTIF-002 | Unread + mark read | P1 | GET /notifications/unread-count; POST /notifications/{id}/read; POST /notifications/read-all | notifications.read_at | test_phase2.py | Implemented (UI Planned) | — |
| NOTIF-003 | Notification preferences | P1 | GET/PATCH /notifications/preferences | notification_preferences | test_phase2.py | Implemented (UI Planned) | — |
| NOTIF-004 | Push delivery (FCM) | P1 | — (app/push.py stub) | — (table Planned) | — | Partial (stub) | GAP-008/034 FCM+outbox |

## Cross-cutting trace
P0: GAP-001..006 → ACCEPTANCE_CRITERIA.md + STATE_MACHINES.md. P1: GAP-007..013,015..019,021..024,026..029,031..035,037,038,040..042 → FEATURE_PRIORITY_MATRIX.md. P2/P3: GAP-014,020,025,030,036,039 → PRODUCT_ROADMAP.md Stages 3-4/deferred. Personas/journeys: USER_PERSONAS.md trace summary, USER_JOURNEYS.md J1-J7. Surfaces: MOBILE_WEB_FEATURE_MATRIX.md.

## Verification rule
Traceability is complete only when each FR row links to current code path + executed test result + contract evidence. This staging doc does not assert that verification; coordinator must fill evidence links at phase gates.
