# ShiftMatch API Contract (v1)

Base URL local: `http://localhost:8000`. Interactive docs: `/docs`.
**Versioning (ADR-014):** ye unversioned API hi **v1** hai. Additive changes v1 me
rahenge; pehla breaking change `/api/v2` prefix ke saath aayega, v1 ek release
cycle tak chalega. Contract freeze gate: `backend/tests/test_contracts.py`.
Sab request/response JSON hain. Dates `YYYY-MM-DD`, times `HH:MM:SS`.

**Timezone convention (GAP-001):** shift `date`/`start_time`/`end_time` hamesha
**Asia/Kolkata (IST) wall-clock** hain — employer ne jo type kiya wahi wapas
milta hai, `ShiftOut.timezone == "Asia/Kolkata"`. "Aaj", expiry, reconfirm
window, attendance date — sab IST calendar se decide hote hain, server ka TZ
UTC ho tab bhi. Audit timestamps (`created_at` aadi) UTC-aware ISO hain.

## Auth

Phone OTP only, password nahi hai.

1. `POST /auth/otp/request` — `{ "phone": "+919876543210" }`
   → `{ "message": "OTP sent", "dev_otp": "123456" }` (`dev_otp` sirf dev mode me, prod me `null`).
   Rate limit: 10 minute me max 3 request, warna `429`.
2. `POST /auth/otp/verify` — `{ "phone": "...", "code": "123456", "role": "worker" }`
   Naye user ke liye `role` (`worker` | `employer`) zaroori hai, purane user ke liye ignore hota hai.
   → `{ "access_token": "...", "refresh_token": "...", "token_type": "bearer", "is_new_user": true, "user": {...} }`
   Galat OTP par `400`, 5 galat try ke baad `429`, OTP 5 minute me expire.
3. `POST /auth/refresh` — `{ "refresh_token": "..." }` → naye tokens. Purana refresh
   token rotation ke kaaran dobara nahi chalega.
4. `POST /auth/logout` — `{ "refresh_token": "..." }` → refresh token revoke.

### Token storage (frontend ke liye zaroori)

Purane frontend me bug tha: access aur refresh token ek hi Keychain entry me
save hote the, doosra pehle ko overwrite kar deta tha. **Hamesha alag keys rakho:**

- `shiftmatch.access_token`
- `shiftmatch.refresh_token`

Har API call me header: `Authorization: Bearer <access_token>`.
`401` aaye to ek baar `/auth/refresh` try karo, phir bhi fail ho to login screen.

## Profile

- `GET /me` → apna profile + `rating_avg`, `rating_count`, `show_up_rate`, `shifts_completed`.
- `PATCH /me` — worker: `name, city, area, skills[], languages[], expected_day_rate_inr`;
  employer: `name, business_name, business_type, city, area`. Cross-role field
  bhejne par `422 VALIDATION_ERROR` (ignore nahi hota). `photo_url` PATCH se set
  **nahi** hota — sirf `POST /me/photo` (jpg/png/webp, max 2MB, 20/hour limit).
  Unknown field kahin bhi bhejo to `422` (sab input DTOs par extra=forbid).

## Shifts

- `POST /shifts` (employer) — body:
  ```json
  { "title": "Mall brand promoter", "category": "promoter", "description": "...",
    "date": "2026-12-28", "start_time": "10:00:00", "end_time": "18:00:00",
    "city": "Pune", "area": "Baner", "lat": 18.56, "lng": 73.78,
    "pay_inr": 1500, "slots": 2, "required_skills": ["promoter"], "language": "hindi" }
  ```
  Category: `promoter | usher | event_hospitality | cafe | warehouse | retail | other`.
- `GET /shifts` (worker feed) — sirf open, aaj/aage ki, worker ke sheher ki shifts,
  compatibility `score` (0–100) ke hisaab se ranked. Query: `category`, `area`, `lat`, `lng`, `limit`, `offset`.
- `GET /shifts/mine` (employer) — apni saari shifts.
- `GET /shifts/{id}` — **auth zaroori** (`401` bina token). Hidden/cancelled shift
  non-owner/non-admin ko `404` (existence leak nahi); owner/admin ko dikhta hai.
- `PATCH /shifts/{id}` (owner employer) — title/category/description/date/
  start_time/end_time/city/area/lat/lng/pay/slots/skills/language, **guarded
  (GAP-002)**: cancelled/hidden/past shift immutable (`409 SHIFT_NOT_EDITABLE`);
  merged end>start + date past nahi (`SHIFT_IN_PAST`), date/time badle to naya
  start IST future me; applications ke baad pay ghat nahi sakta
  (`409 PAY_DECREASE_NOT_ALLOWED`, badh sakta hai); confirmed booking ho to
  date/time/city/area locked (`409 SHIFT_SCHEDULE_LOCKED`); slots filled se
  neeche nahi (`409 SLOTS_BELOW_FILLED`); material change par affected workers
  ko `shift_updated` notification. Slots badhne par standby promotion chalta hai.
- `POST /shifts/{id}/cancel` (owner) — body **zaroori**: `{ "reason": "<code>",
  "note": "..." }` (GAP-005, codes neeche). Shift + pending/matched/confirmed/
  standby matches cancel; **har affected worker ko `shift_cancelled`
  notification hamesha** jaati hai; booked shift late cancel (start se
  `LATE_CANCEL_HOURS`, default 12h, ke andar) employer ke
  `late_cancellation_count` par record hota hai.

## Swipe aur Match

- `POST /shifts/{id}/swipe` (worker) — `{ "action": "like" | "pass" | "super_like" }`
  → `{ "shift_id", "action", "match_id", "match_status" }`.
  Like/super-like se match banta hai (`pending_employer`). Pass karne se pending
  match `withdrawn` ho jaata hai. Dobara like karne se wahi match phir khul jaata hai.
- `GET /shifts/{id}/candidates?limit&offset` (owner employer) — like karne wale
  workers, super-like pehle, phir score. Candidate `worker` sirf public profile
  hai: `id, name, photo_url, skills, languages, area, rating_avg, rating_count,
  show_up_rate, shifts_completed` — **phone aur expected rate match se pehle
  kabhi nahi** (ADR-015). Total `X-Total-Count` header me.
- `POST /matches/{id}/accept` (employer) — slot khaali hai to `matched`, slots
  full hain to `standby` (`standby_position` ke saath). Guards (GAP-003):
  cancelled/hidden shift `409 SHIFT_NOT_OPEN`, khatm ho chuki shift
  `409 SHIFT_IN_PAST`, suspended/deleted worker `409 WORKER_UNAVAILABLE`,
  overlapping confirmed shift `409 AVAILABILITY_CONFLICT`.
  Standby promotion (slot khaali hone par) wahi guards lagata hai: conflicted/
  suspended standby worker **skip** hota hai (position bana rehta hai,
  `standby_skipped` notification), agla eligible promote hota hai; positions
  hamesha dense `1..n` rehti hain (reject/cancel/pass ke baad bhi).
  Swipe `pass` pending **aur standby** application withdraw karta hai;
  cancel ke baad dobara like nayi application kholta hai.
- `POST /matches/{id}/reject` (employer) — pending/standby match reject.
- `POST /matches/{id}/reconfirm` (worker) — `matched` → `confirmed`.
  Window: shift se 3 din pehle se shift wale din tak.
- `POST /matches/{id}/cancel` (worker ya employer) — body **zaroori**:
  `{ "reason": "<code>", "note": "..." }`. **Cancellation policy (GAP-005):**
  pending/standby kabhi bhi; matched/confirmed shift khatm hone se pehle;
  attendance ke baad nahi. Start se 12h (config) ke andar booked cancel =
  **late**, canceller ke `cancellation_count`/`late_cancellation_count`
  (profile me dikhte hain) par record — auto-ban nahi, admin review ke liye.
  Counterpart ko `match_cancelled` notification **hamesha** (preference off
  ho tab bhi). Active slot khaali hua to standby promotion (upar wale guards).
  Reason codes: `schedule_conflict | personal_emergency | illness |
  travel_issue | venue_changed | event_cancelled | staffing_no_longer_needed |
  worker_unavailable | employer_request | policy_violation | other`
  (`other` par `note` bhi zaroori, warna `422 CANCELLATION_REASON_REQUIRED`).
  Admin shift-cancel (`POST /admin/shifts/{id}/moderate` `action:"cancel"`)
  par `cancellation_reason` zaroori hai; employer + saare workers notified.
- `POST /matches/{id}/attendance` (employer) — `{ "attended": true }`.
  Shift wale din (IST) ya uske baad hi chalega. `attended: true` → status
  `attended` aur employer ki fee ledger me ₹199 (configurable 149–249) jud
  jaata hai — fee turant `owed` hai par **contestable** (neeche).
  `false` → `no_show`, fee nahi banti, worker ki show-up rate girti hai.
  Worker ko `attendance_marked` notification contest deadline ke saath jaati hai.
- `POST /matches/{id}/attendance/contest` (worker) — `{ "description": "..." }`.
  Attendance mark hone ke `ATTENDANCE_CONTEST_HOURS` (default 48h) ke andar
  worker attended/no-show dono contest kar sakta hai (GAP-006). Dispute
  (`type:"attendance_contest"`, `fee_id` ke saath) banta hai aur fee **`held`**
  ho jaati hai: invoice se hat ti hai, collectible nahi, jab tak admin resolve
  na kare. Window band ho to `409 CONTEST_WINDOW_CLOSED`.
  Admin resolve (`POST /admin/disputes/{id}/resolve`) par `fee_action:
  "waive_fee"` fee maaf karta hai, warna fee wapas `owed`/`paid`;
  `corrected_attendance: true|false` record sudhaarta hai (no-show→attended
  par fee banti hai, attended→no-show par fee waive).
- `POST /admin/fees/{fee_id}/waive` (admin) — `{ "reason": "..." }` zaroori,
  audit log (`fee.waive`) + dono party ko notification. Paid fee waive nahi
  hoti (`409 FEE_NOT_WAIVABLE`, refund flow use karo). `GET /admin/fees?status=`
  fee list (held fees dekhne ke liye).
- `GET /matches/mine?limit&offset` — apne matches (shift detail ke saath), dono
  role. `counterpart_phone` sirf accept ke baad (`matched/confirmed/attended/
  no_show`) bharta hai, warna `null`. List endpoints par total `X-Total-Count`
  header me aata hai, body bare array hi rehti hai (ADR-016).

Match states: `pending_employer → matched → confirmed → attended | no_show`,
beech me `standby`, aur `rejected | withdrawn | cancelled`.

## Chat (sirf matched pair)

Chat tabhi khulta hai jab employer accept kar chuka ho (`matched`/`confirmed`/`attended`).
Pending/rejected/cancelled par `403`.

- `GET /matches/{id}/messages` — purane messages, time order me.
- `POST /matches/{id}/messages` — `{ "body": "Namaste" }`
- WebSocket: `ws://host/ws/matches/{match_id}?token=<access_token>`
  Bhejo `{"body": "hello"}`, sab connected peers ko
  `{"id", "match_id", "sender_id", "body", "created_at"}` milega. Message DB me save hota hai.

## Fees aur invoices (employer)

- `GET /employer/fees` → `{ "total_owed_inr", "total_paid_inr",
  "total_held_inr", "total_waived_inr", "fees": [...] }`. Fee status:
  `owed | held | paid | waived` (`held` = contest par, collectible nahi).
- `GET /employer/invoices` — list. **GET kabhi mutate nahi karta (GAP-004):**
  grouping fee-creation par hoti hai ya `POST /employer/invoices/generate` se.
- `POST /employer/invoices/{id}/pay/initiate` — sandbox order; initiate hote
  hi invoice **amount freeze**: nayi fees is invoice me nahi judti, naye
  invoice me jaati hain. `Idempotency-Key` header/body se idempotent.
- `POST /payments/webhook/razorpay` — HMAC verify + event dedupe + **amount
  (paise, exact) aur currency (`INR`) invoice se match** zaroori; mismatch par
  event **quarantine** (`status:"quarantined_amount_mismatch"`, invoice paid
  nahi hota, admins ko `payment_quarantined` alert). **Terminal guard:**
  paid/refund/void invoice ko baad ka event nahi badalta
  (`ignored_terminal_state` — failed-after-paid, captured-after-refund).
  Failed invoice nayi initiation se retry ho sakta hai. Fee hold/waive par
  pending invoice `void` ho jaata hai, baaki fees naye invoice me group hoti hain.
- Refund: `POST /employer/invoices/{id}/refund/request` → admin approve/process.
- `GET /admin/metrics?include_seed=false` — seed data **default excluded**
  (GAP-024); demo numbers ke liye `include_seed=true`.

## Ratings

- `POST /matches/{id}/rating` — `{ "stars": 1-5, "comment": "..." }`.
  Sirf `attended` shift ke baad, dono side ek-ek baar. Average profile me dikhta hai.

## Errors

Har error body: `{ "error": { "code": "...", "message": "...", "details": {...} },
"detail": "..." }` (`detail` purane frontend ke liye compat me rakha hai,
ADR-013; naye client `error.code` padhen). Codes: `VALIDATION_ERROR` (400/405/
413/422), `AUTHENTICATION_REQUIRED` (401), `PERMISSION_DENIED` (403),
`RESOURCE_NOT_FOUND` (404), `RESOURCE_CONFLICT` (409), `AVAILABILITY_CONFLICT`
(409 overlapping shift), `BOOKING_INVALID_STATE` (400 galat match state),
`MATCH_EXPIRED` (400), `PAYMENT_VERIFICATION_FAILED` (400 webhook signature),
`RATE_LIMIT_EXCEEDED` (429: OTP 3/10min, swipe 120/min, chat 60/min, photo
20/hour), `INTERNAL_SERVER_ERROR` (500), aur Phase 4B specific codes:
`SHIFT_NOT_EDITABLE`/`SHIFT_NOT_OPEN`/`SHIFT_IN_PAST`/`PAY_DECREASE_NOT_ALLOWED`/
`SLOTS_BELOW_FILLED`/`SHIFT_SCHEDULE_LOCKED`/`WORKER_UNAVAILABLE` (409/400),
`CANCELLATION_REASON_REQUIRED` (422), `CONTEST_WINDOW_CLOSED` (409),
`FEE_NOT_WAIVABLE` (409). `SHIFT_CAPACITY_FULL` reserved hai
(accept standby me jaata hai). Poora catalog: `docs/api/API_ERROR_CATALOG.md`.

## Health

- `GET /health` → `{ "status": "ok", "env": "dev" }`
