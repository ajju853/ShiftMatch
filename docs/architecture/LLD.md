# ShiftMatch — Low-Level Design
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

## Component
```mermaid
flowchart TB
  main[main.py app/CORS/logging/health] --> routers
  routers --> deps[deps.py current user/role/admin]
  routers --> schemas[schemas.py Pydantic DTOs]
  routers --> services[services.py score/stats/serializers/expiry]
  services --> models[models.py 17 tables]
  routers --> notify[notify.py] --> push[push.py FCM stub]
  routers --> payments[payments.py sandbox+HMAC]
  routers --> storage[storage.py local]
  security[security.py JWT+OTP hash] --> deps
  config[config.py env] --> main
  seed[seed.py idempotent prod-guarded] --> models
```
Backend modules: main, config, database, models, schemas, security, deps, services, notify, push, payments, storage, seed, routers/{auth,users,shifts,matches,chat,fees,admin,notifications,disputes,payments}. Frontend: src/api, components, constants, navigation, screens, services, store (Zustand auth/swipe/match/chat/employer), types.
## Sequences
### Auth
```mermaid
sequenceDiagram
  participant C as Client
  participant A as API
  participant D as DB
  C->>A: POST /auth/otp/request phone
  A->>D: store hashed OTP 5min, rate check 3/10min
  A-->>C: message (+dev_otp dev only)
  C->>A: POST /auth/otp/verify phone+code+role?
  A->>D: verify hash/attempts, create user if new
  A-->>C: access 30m + refresh 30d (jti hashed)
  C->>A: POST /auth/refresh (rotation, old revoked)
```
### Shift + matching
```mermaid
sequenceDiagram
  participant E as Employer
  participant W as Worker
  participant A as API
  E->>A: POST /shifts
  W->>A: GET /shifts (scored 35/25/20/10/10)
  W->>A: POST /shifts/id/swipe like
  A-->>E: notification new_candidate
  E->>A: GET candidates (super-like, score)
  E->>A: POST /matches/id/accept
  Note over A: lock+recount slots, conflict check 409
  A-->>W: matched or standby+position, notification
```
### Booking
```mermaid
sequenceDiagram
  participant W as Worker
  participant E as Employer
  participant A as API
  W->>A: POST reconfirm (3d window)
  E->>A: POST attendance attended=true (on/after date)
  A->>A: create fee 199 unique match_id, notify employer
  W->>A: POST rating stars
  E->>A: POST rating stars
```
### Chat
```mermaid
sequenceDiagram
  participant W as Worker
  participant A as API/WS
  participant E as Employer
  W->>A: WS /ws/matches/id?token= (gate matched+)
  W->>A: send body+client_msg_id
  A->>A: persist, dedupe client_msg_id
  A-->>E: broadcast message
  E->>A: POST messages/read
  A-->>W: read_at / unread_count updates
```
### Payment (sandbox)
```mermaid
sequenceDiagram
  participant E as Employer
  participant A as API
  participant P as Razorpay sandbox
  E->>A: GET /employer/invoices (group unpaid fees)
  E->>A: POST pay/initiate idempotency_key
  A-->>E: order_sandbox, amount_paise
  P->>A: POST webhook payment.captured + HMAC signature + event_id
  A->>A: verify HMAC raw body, dedupe event, invoice+fees paid
```
State machines: Match pending_employer→matched→confirmed→attended|no_show, standby, rejected|withdrawn|cancelled|expired. Invoice unpaid→pending→paid|failed, refund_requested→refund_approved→refunded. Fee owed→paid|waived. Shift open|cancelled|hidden.
