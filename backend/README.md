# ShiftMatch Backend

FastAPI + SQLAlchemy backend. Worker free hai, employer har attendance-confirmed
filled shift par fee deta hai (default ₹199, range ₹149–249). Wages app route
nahi karta — employer worker ko seedha UPI deta hai, app sirf matching fee ka
ledger rakhta hai.

## Chalao (local dev, SQLite)

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
cp .env.example .env
.venv/bin/uvicorn app.main:app --reload --port 8000
# API docs: http://localhost:8000/docs
```

Dev mode me MSG91 key nahi hai to OTP SMS nahi jaata — OTP
`POST /auth/otp/request` ke response me `dev_otp` field me aata hai aur log me
bhi dikhta hai. Production me `ENV=prod` + `MSG91_API_KEY` rakho, tab OTP sirf
SMS se jayega.

## Docker se (Postgres ke saath)

```bash
cd backend
docker compose up --build
```

## Production database (Postgres)

```bash
export DATABASE_URL=postgresql+psycopg://user:pass@host:5432/shiftmatch
.venv/bin/alembic upgrade head
ENV=prod .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
```

## Tests

```bash
.venv/bin/python -m pytest tests/ -q
```

## Env vars

| Var | Matlab | Default |
|---|---|---|
| `ENV` | `dev` ya `prod` | `dev` |
| `DATABASE_URL` | SQLite ya Postgres URL | `sqlite:///./shiftmatch.db` |
| `JWT_SECRET` | Token sign karne ki secret — prod me badlo | dev value |
| `ACCESS_TOKEN_MINUTES` | Access token life | 30 |
| `REFRESH_TOKEN_DAYS` | Refresh token life | 30 |
| `MSG91_API_KEY` / `MSG91_TEMPLATE_ID` | SMS OTP. Khali = dev mode, SMS nahi jaata | khali |
| `FEE_PER_FILLED_SHIFT_INR` | Employer fee per filled shift (149–249 hi chalega) | 199 |
| `CORS_ORIGINS` | Comma-separated origins | `*` |
| `ADMIN_PHONE` | Seed admin ka phone | khali = fictional dev admin |
| `MATCH_EXPIRY_HOURS` | Pending match expiry | 48 |
| `ATTENDANCE_CONTEST_HOURS` | Attendance contest window, fee hold ke saath (GAP-006) | 48 |
| `LATE_CANCEL_HOURS` | Booked cancel isse kam ghante pehle = late (GAP-005) | 12 |
| `RAZORPAY_KEY_ID` / `RAZORPAY_WEBHOOK_SECRET` | Sandbox payment/webhook HMAC | sandbox values |
| `PUSH_PROVIDER` | Push adapter | `fcm_stub` (sirf log) |
| `UPLOAD_DIR` | Photo upload folder (dev) | `uploads` |

## Structure

```
backend/
  app/
    main.py        # FastAPI app, CORS, logging, /health
    config.py      # env settings
    database.py    # SQLAlchemy engine/session
    models.py      # User, Shift, Match, Message, Fee, Notification, Dispute, Invoice...
    schemas.py     # request/response shapes
    security.py    # JWT + OTP hashing
    deps.py        # auth dependencies (current user, role check, admin)
    services.py    # scoring, SMS, stats, serializers, expiry/reminders, audit
    notify.py      # in-app notifications + preferences
    push.py        # push provider abstraction (FCM stub)
    payments.py    # payment provider abstraction (Razorpay sandbox)
    storage.py     # photo storage abstraction (local dev, S3 later)
    seed.py        # fictional demo data (idempotent, prod par refuse)
    routers/       # auth, users, shifts, matches, chat, fees, admin,
                   # notifications, disputes, payments
  alembic/         # migrations
  tests/           # pytest suite
```

Poora API contract: [`../docs/API_CONTRACT.md`](../docs/API_CONTRACT.md)

## Compatibility score (0–100)

Worker feed aur candidate ranking isi score se hoti hai (`app/services.py`):

- Skills overlap — 35 pts
- Area/distance — 25 pts (same area = pura; lat/lng hai to distance par)
- Pay vs worker ki expected rate — 20 pts
- Language match — 10 pts
- Reliability (show-up history) — 10 pts; naya worker = 7 neutral

## Seed data (demo)

```bash
.venv/bin/python -m app.seed
```

32 fictional workers, 12 employers, 56 shifts (Baner–Hinjewadi–Wakad +
Koregaon Park–Viman Nagar–Kharadi; promoter/usher/event_hospitality/cafe),
swipes/matches/messages/reviews/fees/disputes ke saath. Idempotent hai —
dobara chalane par duplicate nahi banta. `ENV=prod` par refuse karta hai.
Saare phone fictional `+91 98xxxxxxxx` style ke hain, `is_seed=True` mark hai.

## Admin

Admin khud register nahi hota. Seed script `ADMIN_PHONE` env wale number par
admin banata hai (khali ho to fictional `+919800009999`, sirf dev). Us number
se normal OTP login karo, phir:

- `GET /admin/metrics` — seed data default excluded (`?include_seed=true` demo ke liye); users, active workers/employers, published shifts,
  applications, match/booking conversion, cancellation/completion rate,
  fee revenue (total/paid/pending). Sab DB se live.
- `GET /admin/users?role=&search=`, `POST /admin/users/{id}/suspend|unsuspend`
  (suspended user ka token/refresh/OTP login sab blocked),
  `POST /admin/employers/{id}/verify`
- `GET /admin/shifts`, `POST /admin/shifts/{id}/moderate` (`hide|unhide|cancel`)
- Disputes: user `POST /disputes`, admin `GET /admin/disputes`,
  `POST /admin/disputes/{id}/resolve`
- Har admin action `GET /admin/audit-logs` me likhta hai.

## Notifications

In-app notifications DB me banti hain: naya candidate (employer), match
accepted / standby promoted / attendance (worker), fee bani (employer),
dispute resolved, reconfirm reminder. `GET /notifications`,
`GET /notifications/unread-count`, `POST /notifications/{id}/read`,
`POST /notifications/read-all`, preferences `GET/PATCH /notifications/preferences`.
Push ke liye FCM **stub** adapter hai (`app/push.py`) — sirf log hota hai,
asli push nahi jaata, koi key nahi hai. Asli FCM ke liye device-token table +
usi interface par HTTP adapter lagega.

## Payments (SANDBOX — asli paisa nahi chalta)

Fee ledger se invoice banta hai, payment Razorpay-**shaped** sandbox adapter
se hota hai (`app/payments.py`):

1. Fee bante hi invoice me group hoti hai; `GET /employer/invoices` sirf list
   hai (kabhi mutate nahi karta), loose fees ke liye
   `POST /employer/invoices/generate`. Initiate par amount freeze ho jaata
   hai — nayi fees naye invoice me (GAP-004).
2. `POST /employer/invoices/{id}/pay/initiate` — sandbox order
   (`order_sandbox_...`), `Idempotency-Key` header ya body key se idempotent.
3. `POST /payments/webhook/razorpay` — `X-Razorpay-Signature` HMAC-SHA256
   raw body par `RAZORPAY_WEBHOOK_SECRET` se verify hota hai;
   `X-Razorpay-Event-Id` se duplicate webhook ignore hota hai.
   Amount (paise) + currency invoice se exact match na ho to event quarantine
   + admin alert, invoice paid nahi hota. Paid/refund invoice terminal hai —
   baad ka failed/captured event ignore hota hai. `payment.captured` →
   invoice+fees paid, `payment.failed` → failed (dobara initiate chalega).
4. Refund: `POST /employer/invoices/{id}/refund/request` →
   admin `POST /admin/invoices/{id}/refund/approve` →
   `POST /admin/invoices/{id}/refund/process` → refunded, fees wapas owed.

Asli Razorpay lagana ho to isi interface par HTTP adapter + asli keys
env se; abhi koi real credential/payment nahi hai.

## Baaki features

- **Availability**: `GET/PUT /me/availability` (weekday ya date windows).
  Employer accept par worker ka overlapping confirmed shift hai to accept
  **block** hota hai (409, clear error) — warn nahi.
- **Scheduled jobs (GAP-007)**: match expiry + reconfirm reminders ek hi
  entrypoint se chalte hain — `python -m app.jobs`. Dono idempotent hain
  (double-run/missed-run safe). Deployment par cron lagao:
  ```cron
  */15 * * * * cd /path/to/backend && .venv/bin/python -m app.jobs >> /var/log/shiftmatch-jobs.log 2>&1
  ```
  Saari shift date/time logic **Asia/Kolkata (IST)** me hai (`app/timeutil.py`,
  GAP-001) — server UTC par ho tab bhi "aaj"/expiry IST se decide hota hai.
- **Chat**: read receipts (`POST /matches/{id}/messages/read`), unread count
  per match + `GET /chat/unread-count`, `client_msg_id` se duplicate-send
  protection (REST + WS dono). WS par galat/outsider token reject hota hai.
- **Photo**: `POST /me/photo` multipart, jpg/png/webp, max 2MB, dev me
  `backend/uploads/` (gitignored) + `/uploads` static route. Prod me
  `app/storage.py` interface par S3 adapter lagega.
- **Account deletion**: `DELETE /me` — PII anonymize, future matches cancel,
  saare refresh tokens revoke (Play Store requirement).
- **Concurrency**: accept par process lock + Postgres me shift row
  `SELECT ... FOR UPDATE` + lock ke andar re-count, taaki parallel accepts
  slots se zyada matched na karein (test file-based SQLite par hai).

## Kya stub hai / abhi nahi hai

- **SMS**: MSG91 key bina OTP sirf dev mode me log/response me aata hai. Asli
  SMS ke liye MSG91 account + DLT template lagega.
- **Payment**: sirf sandbox adapter hai, asli paisa/keys nahi. Upar dekho.
- **Push**: FCM stub, sirf log. In-app notifications asli hain.
- **Photo storage**: local disk (dev). S3 adapter baad me.
- **Scheduler**: `python -m app.jobs` entrypoint ready hai; deployment par
  upar wali cron line lagani hai (repo me cron daemon nahi hai).
