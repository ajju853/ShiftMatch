# ShiftMatch — System Architecture

Implemented architecture (2026-12-26). Planned pieces marked.

```mermaid
flowchart LR
  subgraph Client
    RN[React Native 0.73.4 + TS\nsrc/ Zustand stores]
    WEB[react-native-web\nWebpack build]
  end
  RN -->|HTTPS REST, Bearer JWT| API
  WEB -->|HTTPS REST| API
  RN -->|WSS /ws/matches/{id}?token=| API
  subgraph Backend["backend/ FastAPI (single service)"]
    API[app/main.py\nrouters: auth users shifts\nmatches chat fees]
    SVC[app/services.py\nscoring, stats, SMS]
    SEC[app/security.py\nJWT, OTP hashing]
  end
  API --> DB[(PostgreSQL prod\nSQLite dev)]
  SVC -->|OTP SMS| MSG91[MSG91 - key pending]
  API -.->|Planned| FCM[FCM push]
  API -.->|In progress sandbox| RZP[Razorpay - employer fees]
  ADMIN[Admin dashboard\nIn progress] -.-> API
```

## Components

- **Frontend** (`src/`): screens (auth/worker/employer/common), custom TabContainer
  navigation (Worker: Discover/Matches/Chat/Profile; Employer: My Shifts/Chat/Fees/
  Profile), Zustand stores (auth, swipe, match, chat, employer), typed API client
  (`src/api/`), token storage in Keychain under separate services
  (`shiftmatch.access_token` / `shiftmatch.refresh_token` — the old overwrite bug),
  web mocks for AsyncStorage/Keychain. API base URL in `src/constants/config.ts`
  (localhost / 10.0.2.2 emulator / LAN IP; prod placeholder https://api.shiftmatch.com).
- **Backend** (`backend/app/`): FastAPI + SQLAlchemy (sync), Pydantic schemas, routers
  per domain, services for scoring/stats/SMS, deps for auth/role checks. JSON logging,
  CORS middleware, `/health`, OpenAPI at `/docs`. Alembic migrations; Docker image runs
  `alembic upgrade head` then Uvicorn; docker-compose adds Postgres 16.
- **Data**: one `users` table with role; shifts, swipes, matches, messages, fees,
  ratings, otp_codes, refresh_tokens (DATABASE_DESIGN.md, ER_DIAGRAM.md).

## Key flows

Auth: OTP request (rate-limited, hashed) → verify (role for new users) → JWT access
(30 min) + rotating refresh (30 days, jti hash stored, revoked on rotation/logout).
Feed: SQL filter (open, date, city, category, area) → Python scoring → sort → page.
Match lifecycle: state machine in COMPLETE_PRD §3, enforced in routers/matches.py and
routers/shifts.py. Chat: REST for history/send, WebSocket for live fan-out to in-memory
per-match connection sets, every message persisted.

## Scaling limits (known, accepted for launch)

Single API instance (WS registry in memory); feed scoring in Python with N+1 stats;
no cache/queue; sync SQLAlchemy. Evolution path: SQL-side pre-filter + score caching →
Valkey/Redis pub-sub for WS + rate limits → PostGIS if geo radius queries dominate →
read replica only when metrics demand. Do not pre-build these.

## Environments

Dev: SQLite auto-create, dev_otp in response, CORS *. Prod (Planned): Postgres +
Alembic, ENV=prod, MSG91 key, real JWT secret, locked CORS, HTTPS/WSS, backups.
See DEVOPS_AND_DEPLOYMENT.md.
