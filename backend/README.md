# ShiftMatch Backend (Phase 1)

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

## Structure

```
backend/
  app/
    main.py        # FastAPI app, CORS, logging, /health
    config.py      # env settings
    database.py    # SQLAlchemy engine/session
    models.py      # User, Shift, Swipe, Match, Message, Fee, Rating, OTP, RefreshToken
    schemas.py     # request/response shapes
    security.py    # JWT + OTP hashing
    deps.py        # auth dependencies (current user, role check)
    services.py    # compatibility scoring, SMS, stats, serializers
    routers/       # auth, users, shifts, matches, chat (REST+WS), fees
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

## Kya stub hai / abhi nahi hai

- **SMS**: MSG91 key bina OTP sirf dev mode me log/response me aata hai. Asli
  SMS ke liye MSG91 account + DLT template lagega.
- **Payment**: fee ka sirf ledger hai (`GET /employer/fees`). Payment gateway
  (Razorpay/UPI collect) Phase 2/3 me aayega.
- **Push notifications**: abhi nahi hain.
- **Photo upload**: `photo_url` field hai, upload endpoint nahi hai.
