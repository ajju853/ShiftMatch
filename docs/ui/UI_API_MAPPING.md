# ShiftMatch — UI ↔ API Mapping

> Screen → endpoint → fields shown → visibility rule. Endpoints verified in
> `backend/app/routers/*.py`; DTOs in `schemas.py`. Base: local `http://localhost:8000`
> (`src/constants/config.ts`), Bearer access token, 401→refresh once→login.
> Pagination: `limit/offset` + `X-Total-Count` where noted. Frontend types in
> `src/types/api.ts` are stale (R4) — Phase 8 regenerates from these DTOs.

## Auth / profile

| Screen | Endpoint | Fields shown | Visibility rule |
|---|---|---|---|
| SCR-001 | `POST /auth/otp/request` | message; `dev_otp` dev-only, never prod UI | Public; rate-limited |
| SCR-002/003 | `POST /auth/otp/verify` (+role if new) | tokens (stored Keychain), `is_new_user`, `user` | Own only |
| SCR-043 | `GET /me`, `POST /auth/refresh` | role → shell | Own; suspended 403 → SCR-026 |
| SCR-016/004 | `GET/PATCH /me` | name, city, area, photo, skills, languages, expected rate (W), business (E), rating/show-up/completed, is_verified | Own full; cross-role patch 422 |
| SCR-016 photo | `POST /me/photo` | updated `photo_url` | Own; jpg/png/webp ≤2MB |
| SCR-010 | `GET/PUT /me/availability` | weekday/date windows ≤50 | Worker own only |
| SCR-024 | `DELETE /me` | confirmation message | Own; anonymise + revoke |
| Logout | `POST /auth/logout` | — | Refresh token revoked |

## Worker / employer marketplace

| Screen | Endpoint | Fields shown | Visibility rule |
|---|---|---|---|
| SCR-005/007 | `GET /shifts?category&area&lat&lng&limit=50/200&offset` | ShiftOut + `score`, employer business/name/photo/verified, slots_filled | Worker; open+today+own city; exact lat/lng → area-level target (R3) |
| SCR-006 | `GET /shifts/{id}` | ShiftOut full | Auth; hidden/cancelled 404 non-owner |
| SCR-005/006 | `POST /shifts/{id}/swipe` | action, match_id, match_status | Worker own swipe |
| SCR-008 | `GET /matches/mine?limit=100/500` | MatchOut: status, score, standby_position, embedded shift, counterpart name/photo/business, `counterpart_phone`, unread_count | Party only; phone post-accept only |
| SCR-008 | `POST /matches/{id}/reconfirm|cancel` | updated MatchOut | Worker reconfirm; party cancel |
| SCR-012 | `GET /shifts/mine?limit=100/500` | own ShiftOut list | Employer own |
| SCR-013 | `POST /shifts`, `PATCH /shifts/{id}`, `POST /shifts/{id}/cancel` | ShiftOut | Employer own; patch subset only |
| SCR-012/027 | `GET /shifts/{id}/candidates?limit=100/500` | CandidateOut: WorkerPublicOut (name/photo/skills/languages/area/rating/show-up/completed), score, super_like, standby | Owner only; **no phone/rate** |
| SCR-012 | `POST /matches/{id}/accept|reject|attendance` | MatchOut | Employer owner; attendance creates fee if attended |
| SCR-022 | `POST /matches/{id}/rating` | RatingOut | Party, post-attended; comment write-only |
| SCR-009 | `GET/POST /matches/{id}/messages?limit=500/1000`, `POST .../read`, `GET /chat/unread-count`, WS `/ws/matches/{id}?token=` | MessageOut body/sender/read_at/client_msg_id | Matched pair, matched/confirmed/attended only |

## Money / notifications / disputes

| Screen | Endpoint | Fields shown | Visibility rule |
|---|---|---|---|
| SCR-014 | `GET /employer/fees` | total_owed/paid, FeeOut rows | Employer own; unbounded — paginate (R5); worker never |
| SCR-015 | `GET /employer/invoices` | InvoiceOut amount/status/fee_ids/paid_at | Employer own (404 others) |
| SCR-015 | `POST /employer/invoices/{id}/pay/initiate` | order id, amount_paise, sandbox flag, key_id | Employer own; Idempotency-Key reused on retry |
| SCR-015 | `POST /employer/invoices/{id}/refund/request` | InvoiceOut refund_requested | Employer own, paid only |
| — | `POST /payments/webhook/razorpay` | never UI | HMAC webhook only |
| SCR-017 | `GET /notifications?limit=50/200`, `GET /notifications/unread-count`, `POST /notifications/{id}/read|read-all` | type/title/body/data(ids)/read_at | Own only |
| SCR-018 | `GET/PATCH /notifications/preferences` | 6 toggles | Own only |
| SCR-020 | `POST /disputes`, `GET /disputes/mine?limit=100/500` | DisputeOut + resolution | Reporter own |

## Admin (SCR-030…037; PA today, sub-role scoping designed)

| Screen | Endpoint | Fields shown | Visibility rule |
|---|---|---|---|
| SCR-030 | `GET /admin/metrics` | AdminMetricsOut KPIs | Admin; sub-role scoped variants designed |
| SCR-031/032/033 | `GET /admin/users?role&search&limit=100/500` | AdminUserOut = UserOut + is_seed/created_at (**incl. phone+rate today — R1**) | Admin; masked DTOs per sub-role designed |
| SCR-032 | `POST /admin/users/{id}/suspend|unsuspend` | AdminUserOut | Admin; admins immune; audited |
| SCR-033 | `POST /admin/employers/{id}/verify` | AdminUserOut | Admin; employers only; audited |
| SCR-034 | `GET /admin/shifts?status&limit`, `POST /admin/shifts/{id}/moderate` | ShiftOut; hide/unhide/cancel+reason | Admin; audited |
| SCR-035 | `GET /admin/disputes?limit`, `POST /admin/disputes/{id}/resolve` | DisputeOut full | Admin/SUP designed; audited |
| SCR-036 | `GET /admin/invoices?limit`, `POST /admin/invoices/{id}/refund/approve|process` | InvoiceOut | Admin/FIN designed; audited |
| SCR-037 | `GET /admin/audit-logs?limit=100/500` | admin_id/action/target/details/created | Admin; mask phone in details (R2) |
| — | `GET /health` | status/env | Public; ops only, no UI |

## Gaps (UI needs, no endpoint)

Earnings aggregate (SCR-011) · rating comment list (SCR-022) · report/block
(SCR-029) · support tickets (SCR-021) · admin single-user GET, audit filters,
metrics date-range/exports (SCR-032/037/038) · feed date/pay filters (SCR-007) ·
matches status filter param · fees/invoices pagination · sub-role scopes
(SCR-039…042). Each is labelled Backend change required in its screen spec; UI must
not fake these with client-side derivation presented as server truth (earnings
derivation exception documented in SCR-011 with honest copy).
