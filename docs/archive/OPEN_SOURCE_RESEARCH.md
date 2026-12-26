# ShiftMatch — Open Source Research

Versions from `backend/requirements.txt` and `package.json` (2026-12-26). Licenses
web-checked 2026-12-26 where noted; anything not checked is marked **unverified** —
verify from the package's own LICENSE before redistribution. Maintenance status is a
qualitative judgement, not a guarantee.

## Actually used — backend

| Library | Version pin | Role | License | Maintenance |
|---|---|---|---|---|
| FastAPI | >=0.115,<1.0 | API framework, OpenAPI at /docs | MIT (checked) | Very active; still 0.x, frequent minors |
| Uvicorn[standard] | >=0.30 | ASGI server | BSD-3-Clause (checked) | Active |
| SQLAlchemy | >=2.0,<3.0 | ORM (sync sessions) | MIT (checked) | Very active, mature |
| Alembic | >=1.13 | Migrations | MIT (checked) | Active, same author as SQLAlchemy |
| Pydantic / pydantic-settings | >=2.7,<3.0 / >=2.3 | Schemas, env config | MIT (checked) | Very active |
| python-jose[cryptography] | >=3.3 | JWT HS256 | MIT — **unverified**; note: python-jose has had slow maintenance/CVE history — consider PyJWT migration in security review | Slow |
| httpx | >=0.27 | MSG91 OTP call | BSD-3-Clause — **unverified** | Active |
| psycopg[binary] | >=3.2 | PostgreSQL driver | LGPL-3.0 — **unverified** | Active |
| PostgreSQL 16 (docker-compose) | postgres:16-alpine | Prod DB | PostgreSQL License (permissive, checked) | Very active |
| SQLite (dev default) | stdlib | Local dev DB | Public domain — **unverified** | Very active |
| pytest + httpx (requirements-dev) | — | Backend tests (24) | MIT — **unverified** | Very active |

Sources for checked licenses: https://selfstudy365.in/licenses/ ·
https://git.mert.in/hickoryandcherry/Fetchery/src/branch/main/THIRD_PARTY_NOTICES.md ·
https://databaseradar.com/trackers/license-changes/ (PostgreSQL/PostGIS/Redis).

## Actually used — frontend

| Library | Version | Role | License | Maintenance |
|---|---|---|---|---|
| React / React DOM | 18.2.0 | UI | MIT (checked) | Very active; 18.x is behind current majors |
| React Native | 0.73.4 | Mobile framework | MIT (checked) | Active upstream; 0.73 is old — upgrade is a real project (New Architecture) |
| react-native-web | ^0.21.2 | Web renderer | MIT — **unverified** | Maintained, slower cadence |
| TypeScript | 5.3.3 | Language (strict) | Apache-2.0 — **unverified** | Very active |
| Zustand | ^4.5.0 | State stores | MIT (checked) | Active (pmndrs) |
| axios | ^1.6.5 | HTTP client | MIT (checked) | Active; audit versions for CVEs |
| @react-navigation/native + native-stack | ^6.1.9 / ^6.9.17 | Navigation (partly; custom TabContainer is primary) | MIT — **unverified** | Active; v7 exists |
| react-native-keychain | ^8.2.0 | Token storage (separate services per token) | MIT — **unverified** | Maintained |
| @react-native-async-storage/async-storage | ^1.21.0 | User cache | MIT (checked) | Maintained |
| react-native-gesture-handler / reanimated / screens / safe-area-context / vector-icons | ^2.14.1 / ^3.6.1 / ^3.29.0 / ^4.8.2 / ^10.0.3 | Gestures, animation, native primitives, icons | MIT — **unverified** (vector-icons fonts have their own licenses) | Active (Software Mansion et al.) |
| Webpack 5 / Babel / Jest / ESLint / Prettier | devDeps | Web bundling, transpile, tests (4), lint | MIT — **unverified** | Active |

Checked sources: https://docs.newrelic.com/docs/licenses/product-or-service-licenses/new-relic-logs/logs-licenses/ ·
https://www.newtools.io/tools/zustand · https://adtraction.com/third-party-licenses/

## Considered / planned

| Option | For | License / terms | Assessment |
|---|---|---|---|
| PostGIS | Geo queries (radius feed) | GPL-2.0-or-later (checked: https://github.com/postgis/postgis/blob/master/LICENSE.TXT) | Fine as a DB extension (not linked into app code); only needed when area-string + haversine stops scaling. Not adopted yet |
| Redis | WS pub/sub across instances, rate limits, queues | Redis 8: tri-licensed AGPLv3 / RSALv2 / SSPLv1; 7.4 RSALv2/SSPLv1; ≤7.2 BSD-3 (checked: https://download.redis.io/redis-stable/LICENSE.txt). Valkey fork is BSD-3 | Self-hosting for own use is permitted under RSALv2; do not offer as a managed service. Prefer Valkey if license purity matters. Not needed at single-instance scale |
| Razorpay SDK (payments sandbox, In progress) | Employer fee collection (UPI/cards) | SDK license **unverified** (check repo before use); service itself is proprietary, per-transaction pricing | Sandbox first; never route worker wages in v1; webhook signature verification + idempotency required |
| Firebase Cloud Messaging | Push notifications (In progress) | Proprietary Google service terms; client SDKs Apache-2.0 — **unverified** | Free tier suitable; adds Google dependency + Play Data Safety disclosure. Alternative: Expo/OneSignal — same disclosure issue |
| MSG91 | OTP SMS (Implemented integration, key pending) | Proprietary API; ₹0.25/OTP at 5k pack (verified live in India report) | DLT registration needed for branded sender |
| PyJWT (replace python-jose) | JWT | MIT (checked via licenses page above) | Recommended in security review |

## Policy

Permissive licenses (MIT/BSD/Apache/PostgreSQL) preferred. Copyleft only as separate
services/extensions (PostGIS). No AGPL/SSPL code linked into the app. Pin versions,
run `npm audit` / `pip-audit` in CI (Planned — current CI audit job is continue-on-error),
and record new dependencies here with license + reason.
