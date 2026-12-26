# ShiftMatch — Data Dictionary
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Source: backend/app/models.py read 2026-12-26. Types: String(36) UUID PKs unless noted; Date/Time/DateTime(tz); JSON lists/dicts; enums stored as values.
## users
id PK, phone UQ idx, role worker|employer|admin, name, city, area, photo_url, skills JSON, languages JSON, expected_day_rate_inr, business_name, business_type, is_suspended, suspended_at, is_verified, is_seed, deleted_at, created_at

## otp_codes
id PK, phone idx, code_hash, expires_at, attempts, consumed, created_at

## refresh_tokens
id PK, user_id FK idx, jti_hash UQ idx, expires_at, revoked, created_at

## shifts
id PK, employer_id FK idx, title, category enum, description, date idx, start/end_time, city idx, area, lat, lng, pay_inr, slots, required_skills JSON, language, status open|cancelled|hidden, seed_key UQ, created_at

## swipes
id PK, worker_id FK idx, shift_id FK idx, action like|pass|super_like, created/updated; UQ(worker,shift)

## matches
id PK, shift/worker/employer FK idx, status enum(10), score, super_like, standby_position, reconfirmed_at, attendance_at, created/updated; UQ(worker,shift)

## messages
id PK, match_id FK idx, sender_id FK, body, client_msg_id, read_at, created_at; UQ(match,sender,client_msg_id)

## fees
id PK, match_id FK UQ, shift/employer FK idx, worker_id FK, amount_inr, invoice_id FK idx, status owed|paid|waived, created_at

## ratings
id PK, match_id FK idx, rater_id FK, ratee_id FK idx, stars, comment, created_at; UQ(match,rater)

## notifications
id PK, user_id FK idx, type idx, title, body, data JSON, read_at, created_at

## notification_preferences
user_id PK/FK, push_enabled, new_candidate, match_updates, reminders, fee_alerts, dispute_alerts, updated_at

## worker_availability
id PK, worker_id FK idx, weekday?, date?, start/end_time, created_at

## disputes
id PK, reporter_id FK idx, match_id FK idx?, shift_id FK?, subject, description, status open|resolved|rejected, resolution, resolved_by FK, resolved_at, created_at

## audit_logs
id PK, admin_id FK idx, action idx, target_type, target_id idx, details JSON, created_at (append-only)

## invoices
id PK, employer_id FK idx, amount_inr, status enum(7), provider, provider_order_id idx, refund_reason, paid_at, created/updated

## payments
id PK, invoice_id FK idx, provider, provider_order_id idx, provider_payment_id, amount_inr, status pending|paid|failed|refunded, idempotency_key UQ, raw JSON, created/updated

## webhook_events
id PK, provider, event_id, event_type, payload JSON, processed_at; UQ(provider,event_id)

Enums: Role worker|employer|admin · ShiftCategory promoter|usher|event_hospitality|cafe|warehouse|retail|other · ShiftStatus open|cancelled|hidden · SwipeAction like|pass|super_like · MatchStatus pending_employer|matched|confirmed|standby|attended|no_show|cancelled|rejected|withdrawn|expired · FeeStatus owed|paid|waived · DisputeStatus open|resolved|rejected · InvoiceStatus unpaid|pending|paid|failed|refund_requested|refund_approved|refunded · PaymentStatus pending|paid|failed|refunded.
