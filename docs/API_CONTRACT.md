# ShiftMatch API Contract (v1)

Base URL local: `http://localhost:8000`. Interactive docs: `/docs`.
Sab request/response JSON hain. Dates `YYYY-MM-DD`, times `HH:MM:SS` (IST samjho).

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
- `PATCH /me` — worker: `name, city, area, skills[], languages[], expected_day_rate_inr, photo_url`;
  employer: `name, business_name, business_type, city, area`. Jo field bhejoge wahi update hoga.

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
- `GET /shifts/{id}` — ek shift (`slots_filled` ke saath).
- `PATCH /shifts/{id}` (owner employer) — title/description/pay/slots/skills/language.
- `POST /shifts/{id}/cancel` (owner) — shift + uske pending/matched matches cancel.

## Swipe aur Match

- `POST /shifts/{id}/swipe` (worker) — `{ "action": "like" | "pass" | "super_like" }`
  → `{ "shift_id", "action", "match_id", "match_status" }`.
  Like/super-like se match banta hai (`pending_employer`). Pass karne se pending
  match `withdrawn` ho jaata hai. Dobara like karne se wahi match phir khul jaata hai.
- `GET /shifts/{id}/candidates` (owner employer) — like karne wale workers,
  super-like pehle, phir score ke hisaab se. Har candidate me worker profile +
  rating + show-up rate.
- `POST /matches/{id}/accept` (employer) — slot khaali hai to `matched`, slots
  full hain to `standby` (`standby_position` ke saath).
- `POST /matches/{id}/reject` (employer) — pending/standby match reject.
- `POST /matches/{id}/reconfirm` (worker) — `matched` → `confirmed`.
  Window: shift se 3 din pehle se shift wale din tak.
- `POST /matches/{id}/cancel` (worker ya employer) — cancel; active slot khaali
  hua to standby ka pehla worker auto-promote (`matched`) ho jaata hai.
- `POST /matches/{id}/attendance` (employer) — `{ "attended": true }`.
  Shift wale din ya uske baad hi chalega. `attended: true` → status `attended`
  aur employer ki fee ledger me ₹199 (configurable 149–249) jud jaata hai.
  `false` → `no_show`, fee nahi banti, worker ki show-up rate girti hai.
- `GET /matches/mine` — apne saare matches (shift detail ke saath), dono role ke liye.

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

## Fees (employer)

- `GET /employer/fees` → `{ "total_owed_inr", "total_paid_inr", "fees": [...] }`.
  V1 me payment gateway nahi hai — ye sirf ledger hai, paisa offline/UPI se
  collect karke status manually `paid` karna hoga (admin tooling Phase 2).

## Ratings

- `POST /matches/{id}/rating` — `{ "stars": 1-5, "comment": "..." }`.
  Sirf `attended` shift ke baad, dono side ek-ek baar. Average profile me dikhta hai.

## Errors

- `400` galat state/request (message me wajah), `401` token missing/expired,
  `403` role ya ownership mismatch, `404` nahi mila, `422` validation,
  `429` OTP rate limit. Body: `{ "detail": "..." }`.

## Health

- `GET /health` → `{ "status": "ok", "env": "dev" }`
