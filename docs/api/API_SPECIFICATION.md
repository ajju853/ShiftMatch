# ShiftMatch — API Specification
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Base local http://localhost:8000, JSON, dates YYYY-MM-DD, times HH:MM:SS (IST), Bearer JWT except public rows. Full examples [API_REQUEST_RESPONSE](API_REQUEST_RESPONSE.md); validation [API_VALIDATION_RULES](API_VALIDATION_RULES.md).
| Method | Path | Auth | Requirement |
|---|---|---|---|
| POST | `/auth/otp/request` | public | AUTH-001 |
| POST | `/auth/otp/verify` | public | AUTH-002 |
| POST | `/auth/refresh` | refresh | AUTH-003 |
| POST | `/auth/logout` | refresh | AUTH-004 |
| GET/PATCH | `/me` | auth | WORKER-001/EMPLOYER-001 |
| DELETE | `/me` | auth | AUTH-006 |
| POST | `/me/photo` | auth | WORKER-002 |
| GET/PUT | `/me/availability` | worker | WORKER-003 |
| POST | `/shifts` | employer | SHIFT-001 |
| GET | `/shifts` | worker | SHIFT-002 |
| GET | `/shifts/mine` | employer | SHIFT-003 |
| GET | `/shifts/{id}` | PUBLIC today G2 | SHIFT-004 |
| PATCH | `/shifts/{id}` | owner | SHIFT-005 |
| POST | `/shifts/{id}/cancel` | owner | SHIFT-006 |
| POST | `/shifts/{id}/swipe` | worker | MATCH-001 |
| GET | `/shifts/{id}/candidates` | owner | EMPLOYER-003 |
| POST | `/matches/{id}/accept|reject|reconfirm|cancel|attendance|rating` | party/owner | MATCH-002/003,BOOKING-001/003/004 |
| GET | `/matches/mine` | auth | MATCH-005 |
| GET/POST | `/matches/{id}/messages` | matched pair | CHAT-001 |
| POST | `/matches/{id}/messages/read` | matched pair | CHAT-003 |
| GET | `/chat/unread-count` | auth | CHAT-003 |
| WS | `/ws/matches/{id}?token=` | matched pair | CHAT-002 |
| GET | `/employer/fees` | employer | EMPLOYER-002 |
| GET | `/employer/invoices` | employer | PAYMENT-002 |
| POST | `/employer/invoices/{id}/pay/initiate` | employer | PAYMENT-003 |
| POST | `/employer/invoices/{id}/refund/request` | employer | PAYMENT-005 |
| POST | `/payments/webhook/razorpay` | HMAC | PAYMENT-004 |
| GET | `/notifications, /notifications/unread-count, preferences` | auth | NOTIF-001..003 |
| POST | `/notifications/{id}/read, /read-all` | auth | NOTIF-002 |
| POST | `/disputes` | auth | ADMIN-005 |
| GET | `/admin/metrics|users|shifts|disputes|audit-logs` | admin | ADMIN-001..006 |
| POST | `/admin/users/{id}/suspend|unsuspend, /admin/employers/{id}/verify, /admin/shifts/{id}/moderate, /admin/disputes/{id}/resolve, /admin/invoices/{id}/refund/approve|process` | admin | ADMIN-002..005,PAYMENT-005 |
| GET | `/health, /docs (OpenAPI)` | public | — |
Match states, enums, score: [../requirements/BUSINESS_RULES.md](../requirements/BUSINESS_RULES.md), [../algorithms/ALGORITHM_DESIGN.md](../algorithms/ALGORITHM_DESIGN.md).

## Phase 9 additions (2026-12-26) — integrations + P1 APIs

Full detail: [../integrations/PHASE9_INTEGRATIONS.md](../integrations/PHASE9_INTEGRATIONS.md).
New error codes: `USER_BLOCKED`, `SHIFT_PAUSED`, `CHECKIN_INVALID_STATE`,
`REPORT_ALREADY_OPEN` (plus existing `SHIFT_CAPACITY_FULL` now used by bulk accept).

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/reports` | user | report user; duplicate open same reason → 409 |
| GET | `/reports/mine` | user | own reports |
| GET | `/admin/reports` | admin | moderation queue (`?status=`) |
| POST | `/admin/reports/{id}/resolve` | admin | reviewed/dismissed/actioned, audit |
| POST/DELETE | `/users/{id}/block` | user | block/unblock (idempotent) |
| GET | `/me/blocks` | user | blocked list |
| POST/GET/DELETE | `/me/devices` | user | push device tokens (last4 only in responses) |
| POST | `/shifts/{id}/pause` · `/shifts/{id}/resume` | owner employer | paused hides from feed, blocks swipe/accept |
| POST | `/matches/{id}/check-in` · `/matches/{id}/check-out` | worker | shift-day only; coarse location only with consent |
| POST | `/shifts/{id}/bulk-accept` | owner employer | atomic, capacity-checked |
| GET | `/admin/fraud-risk` | admin | rule-based risk queue |
| GET | `/admin/config` · PUT `/admin/config/{key}` | admin | fee amount, contest window hours |

DTO changes: `UserOut.gstin`; `ShiftOut.distance_km` (area-centroid, feed
with `?lat=&lng=`; exact `lat/lng` null pre-match for workers);
`MatchOut.checked_in_at/checked_out_at/checkin_lat/checkin_lng`;
`NotificationOut.push_status/push_error`; `InvoiceOut` GST breakup
(`gstin, taxable_amount_inr, gst_rate_percent, gst_amount_inr,
total_amount_inr, gst_note`); `PayInitiateOut.taxable_amount_inr,
gst_amount_inr` (`amount_inr` = GST-inclusive payable).
Shift status enum adds `paused`.
