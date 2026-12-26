# ShiftMatch — API Traceability
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

| `Method Path` | Auth | Requirement |
| `POST /auth/otp/request` | public | AUTH-001 |
| `POST /auth/otp/verify` | public | AUTH-002 |
| `POST /auth/refresh` | refresh | AUTH-003 |
| `POST /auth/logout` | refresh | AUTH-004 |
| `GET/PATCH /me` | auth | WORKER-001/EMPLOYER-001 |
| `DELETE /me` | auth | AUTH-006 |
| `POST /me/photo` | auth | WORKER-002 |
| `GET/PUT /me/availability` | worker | WORKER-003 |
| `POST /shifts` | employer | SHIFT-001 |
| `GET /shifts` | worker | SHIFT-002 |
| `GET /shifts/mine` | employer | SHIFT-003 |
| `GET /shifts/{id}` | PUBLIC today G2 | SHIFT-004 |
| `PATCH /shifts/{id}` | owner | SHIFT-005 |
| `POST /shifts/{id}/cancel` | owner | SHIFT-006 |
| `POST /shifts/{id}/swipe` | worker | MATCH-001 |
| `GET /shifts/{id}/candidates` | owner | EMPLOYER-003 |
| `POST /matches/{id}/accept|reject|reconfirm|cancel|attendance|rating` | party/owner | MATCH-002/003,BOOKING-001/003/004 |
| `GET /matches/mine` | auth | MATCH-005 |
| `GET/POST /matches/{id}/messages` | matched pair | CHAT-001 |
| `POST /matches/{id}/messages/read` | matched pair | CHAT-003 |
| `GET /chat/unread-count` | auth | CHAT-003 |
| `WS /ws/matches/{id}?token=` | matched pair | CHAT-002 |
| `GET /employer/fees` | employer | EMPLOYER-002 |
| `GET /employer/invoices` | employer | PAYMENT-002 |
| `POST /employer/invoices/{id}/pay/initiate` | employer | PAYMENT-003 |
| `POST /employer/invoices/{id}/refund/request` | employer | PAYMENT-005 |
| `POST /payments/webhook/razorpay` | HMAC | PAYMENT-004 |
| `GET /notifications, /notifications/unread-count, preferences` | auth | NOTIF-001..003 |
| `POST /notifications/{id}/read, /read-all` | auth | NOTIF-002 |
| `POST /disputes` | auth | ADMIN-005 |
| `GET /admin/metrics|users|shifts|disputes|audit-logs` | admin | ADMIN-001..006 |
| `POST /admin/users/{id}/suspend|unsuspend, /admin/employers/{id}/verify, /admin/shifts/{id}/moderate, /admin/disputes/{id}/resolve, /admin/invoices/{id}/refund/approve|process` | admin | ADMIN-002..005,PAYMENT-005 |
| `GET /health, /docs (OpenAPI)` | public | — |
Full chain requirement→file→API→DB→test→status: [../TRACEABILITY_MATRIX.md](../TRACEABILITY_MATRIX.md).

## Phase 9 (2026-12-26)

| `Method Path` | Auth | Requirement |
|---|---|---|
| `POST /reports`, `GET /reports/mine` | user | SAFETY-001 (report) |
| `GET /admin/reports`, `POST /admin/reports/{id}/resolve` | admin | SAFETY-001 moderation |
| `POST/DELETE /users/{id}/block`, `GET /me/blocks` | user | SAFETY-002 (block; chat/swipe/feed/accept exclusion) |
| `POST/GET/DELETE /me/devices` | user | NOTIF-004 (push device tokens) |
| `POST /shifts/{id}/pause|resume` | owner | SHIFT-007 |
| `POST /matches/{id}/check-in|check-out` | worker | BOOKING-005 |
| `POST /shifts/{id}/bulk-accept` | owner | EMPLOYER-004 (atomic bulk accept) |
| `GET /admin/fraud-risk` | admin | ADMIN-007 (rule-based fraud queue) |
| `GET /admin/config`, `PUT /admin/config/{key}` | admin | ADMIN-008 (platform config: fee, contest window) |
| `PATCH /me {gstin}` + invoice GST breakup | employer | PAYMENT-006 (GST, CA review pending) |
| SMS MSG91 / Razorpay / FCM / S3 adapters | env-selected | INTEGRATION-001..004 (sandbox/mock; real activation = Ajju) |
| Feed `distance_km` (area centroid) | worker | SHIFT-002 (exact venue privacy pre-match) |
