# ShiftMatch — Traceability Matrix

Requirement → implementation → API → DB → test → result (2026-12-26).
Results from TEST_RESULTS.md; "—" = no dedicated test yet.

| Req | Implementation file(s) | API | DB table(s) | Test | Result |
|---|---|---|---|---|---|
| FR-001 OTP request | backend/app/routers/auth.py, services.py (MSG91), security.py | POST /auth/otp/request | otp_codes | tests/test_auth.py rate-limit/invalid-phone | Pass (24/24 suite) |
| FR-002 OTP verify/signup | routers/auth.py, schemas.py | POST /auth/otp/verify | users, otp_codes, refresh_tokens | test_auth.py login/no-role/wrong-OTP | Pass |
| FR-003 Session refresh/logout | routers/auth.py, security.py, src/services/storage.ts | POST /auth/refresh, /auth/logout | refresh_tokens | test_auth.py rotation/logout; __tests__/storage.test.ts | Pass (Jest 4/4) |
| FR-004 Profile | routers/users.py, services.py stats, src/screens/worker/ProfileScreen.tsx | GET/PATCH /me | users, ratings, matches | test_auth.py /me; test_match_flow stats | Pass |
| FR-005 Create shift | routers/shifts.py, src/screens/employer/CreateShiftScreen.tsx | POST /shifts | shifts | test_shifts.py create/403/past | Pass |
| FR-006 Worker feed + score | routers/shifts.py, services.compatibility_score, PremiumWorkerDashboard.tsx | GET /shifts | shifts, users | test_shifts.py feed/ranking/city | Pass |
| FR-007 Swipe | routers/shifts.py, PremiumSwipeDeck | POST /shifts/{id}/swipe | swipes, matches | test_match_flow pass/withdraw/re-like | Pass |
| FR-008 Candidates | routers/shifts.py, EmployerDashboard.tsx | GET /shifts/{id}/candidates | matches, users | test_match_flow candidates; test_shifts owner 403 | Pass |
| FR-009 Accept/standby | routers/matches.py | POST /matches/{id}/accept | matches | test_match_flow standby | Pass |
| FR-010 Reject | routers/matches.py | POST /matches/{id}/reject | matches | test_match_flow reject | Pass |
| FR-011 Reconfirm | routers/matches.py, WorkerMatches.tsx | POST /matches/{id}/reconfirm | matches | test_match_flow full flow | Pass |
| FR-012 Cancel + promote | routers/matches.py _promote_standby | POST /matches/{id}/cancel | matches | test_match_flow promotion | Pass |
| FR-013 Attendance + fee | routers/matches.py, config fee range | POST /matches/{id}/attendance | matches, fees | test_match_flow fee ₹199 / no-show no-fee / early 400 | Pass |
| FR-014 Fee ledger | routers/fees.py, FeesScreen.tsx | GET /employer/fees | fees | test_match_flow fees totals | Pass |
| FR-015 Chat REST | routers/chat.py, ChatScreen.tsx, store/chatStore.ts | GET/POST /matches/{id}/messages | messages | test_chat.py gate/outsider | Pass |
| FR-016 Chat WebSocket | routers/chat.py ws_router, src/services/websocket.ts | WS /ws/matches/{id} | messages | test_chat.py WS echo/bad token | Pass |
| FR-017 Ratings | routers/matches.py | POST /matches/{id}/rating | ratings | test_match_flow both-sides/once | Pass |
| FR-018 Shift patch/cancel | routers/shifts.py | PATCH /shifts/{id}, POST /shifts/{id}/cancel | shifts, matches | test_shifts.py owner-only; feed excludes cancelled | Pass |
| FR-019 My lists | routers/shifts.py, routers/matches.py | GET /shifts/mine, /matches/mine | shifts, matches | test_match_flow promotion via /matches/mine | Pass |
| FR-020 Health/OpenAPI | backend/app/main.py | GET /health, /docs | — | smoke-test.mjs (19/19 overall) | Pass |
| FR-021 Admin | In progress (backend + dashboard) | TBD | users.role + TBD | — | In progress |
| FR-022 Notifications | In progress | TBD | TBD | — | In progress |
| FR-023 Payments sandbox | In progress | TBD (Razorpay) | fees + TBD | — | In progress |
| FR-024 Availability/conflicts | In progress | TBD | TBD | — | In progress |
| FR-025 Match expiration | In progress | job/TBD | matches, shifts | — | In progress |
| FR-026 Read receipts | In progress | TBD | messages + TBD | — | In progress |
| FR-027 Photo upload | In progress | TBD | users.photo_url | — | In progress |
| FR-028 Account deletion | In progress | TBD | all user tables | — | In progress |
| FR-029 Seed data | In progress | dev script | all | — | In progress |
| FR-030 Android | In progress | — | — | device QA pending | In progress |
| FR-031 Hindi/Marathi UI | Planned | — | — | — | Planned |
| FR-032 Report/block | Planned | TBD | TBD | — | Planned |
| FR-033 Employer verification | Planned | TBD | users + TBD | — | Planned |
| FR-034 Repeat booking | Planned | TBD | matches | — | Planned |
| FR-035 Real SMS/prod config | services.py MSG91 (integration done) | POST /auth/otp/request | otp_codes | manual prod check pending | Partial |
