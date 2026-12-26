# ShiftMatch — High-Level Design
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

## Context
```mermaid
flowchart LR
  W[Worker app] --> API[FastAPI backend]
  E[Employer app] --> API
  A[Admin - API today, UI Phase 4] --> API
  API --> DB[(Postgres prod / SQLite dev)]
  API -. stub/sandbox .-> SMS[MSG91 SMS - key pending]
  API -. sandbox .-> PAY[Razorpay-shaped sandbox]
  API -. stub log .-> PUSH[FCM stub]
  API --> FS[Local uploads dev / S3 later]
  CRON[Scheduler - Planned Phase 7] -. expire/remind .-> API
```
## Container
```mermaid
flowchart TB
  subgraph Client[RN 0.73.4 + react-native-web]
    UI[Screens worker/employer] --> ST[Zustand stores] --> CL[Typed API client axios]
    KC[Keychain separate token keys]
  end
  subgraph Server[FastAPI single instance]
    R[Routers auth/users/shifts/matches/chat/fees/admin/notifications/disputes/payments]
    S[Services scoring/stats/expiry/reminders/audit]
    N[notify.py + push.py stub] ; P[payments.py sandbox] ; STO[storage.py local]
    R --> S & N & P & STO
  end
  CL -->|REST Bearer JWT| R
  CL -->|WS token query G6| R
  S --> DB[(SQLAlchemy models)]
```
## Deployment (current vs target)
Current: local uvicorn:8000 + SQLite, web webpack; docker-compose Postgres available in backend/. Target Phase 7: single VPS + Postgres + Caddy/Nginx TLS, env checklist, backups, monitoring, cron for expiry/reminders. No production deployment exists or is claimed.
```mermaid
flowchart LR
  U[Users] --> TLS[Caddy/Nginx TLS - Planned] --> APP[Uvicorn FastAPI] --> PG[(Postgres 16)]
  APP --> VOL[Uploads volume / S3 later]
  CRON[Cron expire+remind - Planned] --> APP
```
## Key decisions
Monolith FastAPI (solo-operable), one User table role-discriminated, JSON columns for skills/languages, explicit Pydantic DTOs (hardening Phase 3), adapter interfaces for SMS/push/payments/storage so stubs swap without router changes. See [LLD](LLD.md), [../../ARCHITECTURE_DECISIONS.md](../../ARCHITECTURE_DECISIONS.md).
