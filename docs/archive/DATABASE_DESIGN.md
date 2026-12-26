# ShiftMatch — Database Design

Source of truth: `backend/app/models.py`. PostgreSQL in production, SQLite in dev.
IDs are UUID strings (String(36)); timestamps timezone-aware UTC; shift date/time are
local (IST) date + time columns. Diagram: ER_DIAGRAM.md.

## Tables

### users
One table, `role` enum worker|employer (admin In progress). `phone` unique + indexed
(+91…). Profile: name, city, area, photo_url; worker: skills JSON, languages JSON,
expected_day_rate_inr; employer: business_name, business_type. created_at.
Note: skills/languages are JSON lists — flexible for v1, not queryable; normalise only
if skill-based SQL filtering is needed.

### otp_codes
phone (indexed), code_hash (SHA-256 of secret:phone:code), expires_at, attempts,
consumed, created_at. Latest unconsumed code per phone is authoritative.

### refresh_tokens
user_id FK indexed, jti_hash unique+indexed, expires_at, revoked, created_at.
Rotation revokes the presented token; logout revokes.

### shifts
employer_id FK indexed; title; category enum (promoter, usher, event_hospitality,
cafe, warehouse, retail, other); description; date indexed; start/end time; city
indexed; area; lat/lng nullable; pay_inr (worker pay, employer-paid directly);
slots default 1; required_skills JSON; language; status open|cancelled; created_at.

### swipes
worker_id + shift_id FKs indexed, **unique(worker_id, shift_id)**; action
like|pass|super_like; created/updated_at.

### matches
shift_id, worker_id, employer_id FKs indexed; **unique(worker_id, shift_id)**;
status enum (pending_employer, matched, confirmed, standby, attended, no_show,
cancelled, rejected, withdrawn); score float (at swipe time); super_like bool;
standby_position nullable; reconfirmed_at; attendance_at; created/updated_at.

### messages
match_id FK indexed; sender_id FK; body text (≤2000 enforced at schema/WS);
created_at. Read receipts In progress (will add read_at or per-user cursor).

### fees
match_id FK **unique** (one fee per match — idempotency anchor); shift_id, employer_id
indexed; worker_id; amount_inr; status owed|paid|waived; created_at.
Payments sandbox In progress will add payment reference/status fields via migration.

### ratings
match_id indexed, rater_id, ratee_id indexed; **unique(match_id, rater_id)**;
stars int 1–5 (schema); comment nullable; created_at.

## Derived values (not stored)
rating_avg/count, show_up_rate, shifts_completed (services.user_stats);
slots_filled = matched+confirmed+attended count (services.slots_filled).
Compatibility score stored on match at swipe; feed score computed live.

## Integrity gaps / planned changes
- No FK on-delete behaviour specified; account deletion (FR-028) must define
  cascade/anonymise per table (fees retained, messages anonymised — policy TBD).
- No check constraints for pay/slots/stars at DB level (Pydantic only).
- Accept/slot race needs transactional guard (BR-006); standby renumber on
  reject/cancel (BR-007).
- Availability (FR-024), notifications (FR-022), admin role (FR-021), photo metadata
  (FR-027) will add tables/columns via Alembic migrations — document here when merged.
- Indexes to add when data grows: matches(shift_id,status), shifts(city,date,status),
  messages(match_id,created_at), fees(employer_id,status).
