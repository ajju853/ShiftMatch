# ShiftMatch Phase 9 — Third-Party Integrations + P1 APIs

Date: 2026-12-26 · Branch `feat/complete-product`
Status: **sandbox/mock adapters implemented + tested. No real provider is
activated, no real credentials, no money moved.** Real activation steps
below are Ajju's (accounts/KYC/spend approvals).

## 1. SMS — MSG91 (`backend/app/sms.py`)

- `DevSmsAdapter` (default, no key): logs OTP, sends nothing; `dev_otp`
  appears in the OTP response only in `ENV=dev` with this adapter.
- `Msg91Adapter`: `POST https://control.msg91.com/api/v5/otp` with
  `template_id`, `mobile` (no `+`), `otp` params and `authkey` header.
- Selection: `SMS_PROVIDER=auto|dev|msg91` (auto = msg91 iff a key is set).
- Env: `MSG91_AUTH_KEY` (legacy alias `MSG91_API_KEY`),
  `MSG91_OTP_TEMPLATE_ID` (DLT template; legacy alias `MSG91_TEMPLATE_ID`),
  `MSG91_SENDER_ID`.
- OTP send path (`POST /auth/otp/request`) goes through the abstraction.
- **Real activation (Ajju):** MSG91 account → DLT registration (entity,
  header/sender id, OTP template approval) → set env above +
  `SMS_PROVIDER=msg91` + `ENV=prod` → send one OTP to own number → verify
  delivery + that `dev_otp` is null. Small per-SMS spend applies.

## 2. Payments — Razorpay (`backend/app/payments.py`)

- `RazorpaySandboxAdapter` (default): Razorpay-shaped orders
  (`order_sandbox_…`, paise, `key_id`), webhook HMAC-SHA256, refunds.
  Verified complete against checkout flow: initiate → order shape →
  webhook amount/currency verify → quarantine/terminal guards → paid.
- `RazorpayAdapter`: real HTTP shape — `POST /v1/orders` (amount paise,
  INR, receipt, `payment_capture=1`), `POST /v1/payments/{id}/refund`,
  HTTP Basic auth. Selected only with `PAYMENT_PROVIDER=razorpay`.
- Env: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
- **Real activation (Ajju):** Razorpay account + KYC → test-mode keys first
  → set env + webhook URL `POST /payments/webhook/razorpay` in dashboard →
  one test payment end-to-end → only then live keys. GST-inclusive payable
  amount is what gets charged (see §6).

## 3. Push — FCM (`backend/app/push.py`, `app/notify.py`)

- `FCMStubAdapter` (default): logs only.
- `FCMAdapter`: legacy HTTP shape `POST https://fcm.googleapis.com/fcm/send`,
  `Authorization: key=<FCM_SERVER_KEY>`, notification + string data payload.
  Selected with `PUSH_PROVIDER=fcm`. Env: `FCM_SERVER_KEY`, `FCM_PROJECT_ID`.
- Device tokens: `POST /me/devices {token, platform}` (201, upsert),
  `GET /me/devices` (token_last4 only — full token never returned),
  `DELETE /me/devices {token}`.
- Dispatch: every in-app notification tries push to all the user's devices
  (respecting `push_enabled`). Failure is recorded, never fatal:
  `notifications.push_status` (`sent|failed|no_device|disabled|not_attempted`),
  `push_error`, and per-device `failure_count`/`last_error`.
- **Real activation (Ajju):** Firebase project → Android app + google-services
  config in the app → server key / service account. Note: Google deprecated
  the legacy HTTP API in favour of HTTP v1 (OAuth2 service account); before
  production, swap the adapter's transport to HTTP v1 — the interface
  (`send_to_token`) and dispatch/recording stay the same.

## 4. Storage (`backend/app/storage.py`)

- `LocalStorageAdapter` (default dev): `backend/uploads/`, `/uploads` route.
- `S3StorageAdapter`: SigV4-signed PUT, AWS S3 or S3-compatible endpoint.
  Selected with `STORAGE_PROVIDER=s3`. Env: `S3_BUCKET`, `S3_REGION`
  (default `ap-south-1`), `S3_ENDPOINT` (optional), `S3_ACCESS_KEY_ID`,
  `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL` (optional CDN prefix).
- Photo upload (`POST /me/photo`): magic-byte validation against declared
  type + EXIF/XMP/text metadata stripped before save (pure-Python:
  JPEG APP1, PNG eXIf/tEXt/iTXt/zTXt, WebP EXIF/XMP chunks). Pillow is not
  installed and not required; the byte-level stripper is unit-tested.
- **Real activation (Ajju):** bucket (private + CDN or public-read policy
  decision), IAM keys with put-only scope, set env, upload one photo,
  verify URL + no EXIF.

## 5. Maps / geolocation (`backend/app/geo.py`)

- `haversine_km`, Pune area centroids (~27 corridors, approximate
  neighbourhood centres), `centroid_for_area` (exact then substring match),
  `distance_to_area_km`, `coarse_coord` (~111 m rounding).
- Feed: `GET /shifts?lat=&lng=` adds `distance_km` = distance to the
  **area centroid**, never to the exact venue. Half a coordinate pair → 422.
- Privacy: exact shift `lat/lng` are null pre-match for workers; visible to
  owning employer, admin, and accepted worker (via `MatchOut.shift`).
- No maps provider/key needed for v1. Directions/geocoding = later phase.

## 6. P1 APIs (from UI report planned list)

| API | Auth | Notes |
|---|---|---|
| `POST /reports` `{reported_user_id, reason, description?, match_id?, shift_id?}` | any user | reasons: harassment/spam/fraud/no_show_pattern/payment_issue/safety/other; duplicate open same reason → 409 `REPORT_ALREADY_OPEN`; self-report 422 |
| `GET /reports/mine` | reporter | own reports |
| `GET /admin/reports?status=` · `POST /admin/reports/{id}/resolve` | admin | status reviewed/dismissed/actioned, audit-logged |
| `POST /users/{id}/block` · `DELETE /users/{id}/block` · `GET /me/blocks` | any user | idempotent block; admin cannot be blocked |
| Block effects | — | either direction: chat (REST+WS) 403 `USER_BLOCKED`, swipe 403, feed excludes employer, candidates exclude worker, accept/bulk-accept 403, standby promotion skips |
| `POST /shifts/{id}/pause` · `POST /shifts/{id}/resume` | owning employer | status `paused`: feed/swipe/accept/bulk blocked (`SHIFT_PAUSED`); applications/bookings retained; workers notified; cancel/edit allowed while paused |
| `POST /matches/{id}/check-in` `{lat?,lng?,location_consent?}` | worker | shift date (IST) only, matched/confirmed; coarse location stored only with consent (location without consent → 422); employer notified + sees `checked_in_at` in MatchOut |
| `POST /matches/{id}/check-out` | worker | after check-in, once; employer notified |
| GST profile | employer | `PATCH /me {gstin}` (15-char GSTIN validated, uppercased); worker setting it → 422 |
| GST invoice | employer | invoice: `amount_inr`/`taxable_amount_inr` = platform fee, `gstin` snapshot, `gst_rate_percent` 18 when GSTIN present else 0, `gst_amount_inr` (rounded ₹), `total_amount_inr` payable, `gst_note` flags CA review. Payment initiation + webhook verify use the GST-inclusive total |
| `POST /shifts/{id}/bulk-accept` `{match_ids[]}` | owning employer | atomic: all validated first (pending, eligible, unblocked, no overlap); over capacity → 409 `SHIFT_CAPACITY_FULL`, nothing accepted |
| `GET /admin/fraud-risk` | admin | rule-based queue, see below |
| `GET /admin/config` · `PUT /admin/config/{key} {value}` | admin | keys `fee_per_filled_shift_inr` (149–249), `attendance_contest_hours` (1–720); DB value wins over env default; fee + contest logic read it live; audit-logged |

**GST — CA review required before real invoicing:** 18% on platform fee when
the employer has a GSTIN is a provisional implementation. Open questions for
a CA: place of supply / CGST+SGST vs IGST split, whether GST applies also
without employer GSTIN (B2C), invoice numbering/series, HSN/SAC code,
e-invoicing threshold, and whether the fee is GST-inclusive in pricing.
`gst_note` on every GST invoice states this.

**Fraud risk rules** (review queue only, no auto-action; score = weighted
sum capped 100): `shared_device` 40 (same push token ≥2 accounts),
`multiple_reports` 30 (≥2 open reports), `high_cancellation` 25 (≥3 cancels
and ≥2 late), `high_no_show` 25 (no-show rate ≥50% over ≥3 outcomes),
`otp_abuse` 20 (≥10 OTP requests/24h for the phone),
`phone_prefix_cluster` 15 (≥3 accounts sharing +91 + first 5 digits — weak
signal, tune or drop with real data). Phone is masked in the response.

## 7. DB migration

`c9d1e7a42b10` (down: `b7c4d2e91a05`): `shiftstatus += paused`,
`users.gstin`, match check-in columns, invoice GST columns (existing
invoices backfilled `total = amount`), notification push record, tables
`user_reports`, `user_blocks`, `device_tokens`, `platform_config`.
Verified upgrade → downgrade → upgrade on fresh SQLite. Postgres enum
addition uses `ADD VALUE IF NOT EXISTS`; downgrade cannot remove the enum
value (documented in the migration).

## 8. Traceability

UI planned list → now implemented: check-in/out (D-CHECKIN), report/block
(D-REPORT-BLOCK), pause shift (D-PAUSE), GST invoice (D-GST), bulk accept,
fraud queue (D-FRAUD), platform config, push devices (D-PUSH backend side).
Still planned: employer team roles, admin sub-roles, native photo picker.
Tests: `backend/tests/test_phase9.py` (27 tests) + contract specs updated
in `test_contracts.py` for expanded DTOs (User.gstin, Shift.distance_km,
Match check-in fields, Notification push record, Invoice GST fields,
PayInitiate GST fields).
