# ShiftMatch — DevOps & Deployment

## Implemented
- Backend Dockerfile (python:3.12-slim, pip install, `alembic upgrade head` +
  Uvicorn :8000) and `backend/docker-compose.yml` (api + postgres:16-alpine,
  pgdata volume). Local dev: venv + SQLite + `--reload`; frontend `npm run web`
  (Webpack dev server :8080).
- Env config (`backend/.env.example`, config.py): ENV, DATABASE_URL, JWT_SECRET,
  ACCESS_TOKEN_MINUTES=30, REFRESH_TOKEN_DAYS=30, MSG91_API_KEY/TEMPLATE_ID,
  FEE_PER_FILLED_SHIFT_INR=199 (149–249), CORS_ORIGINS.
- Alembic migrations for Postgres; SQLite tables auto-create in dev lifespan only.
- JSON structured logs; `/health` endpoint.
- GitHub Actions `.github/workflows/ci.yml` + release.yml exist.

## CI gaps (honest, fix in production prep)
- ci.yml triggers on PRs to `main`/`develop`; repo default is `master` — PR #1 path
  may not have run it. Align branches.
- Android job runs `cd android && ./gradlew` but android/ does not exist yet — job
  will fail until FR-030 lands; gate it.
- API smoke job is `if: false`; backend pytest is not in CI at all. Add both.
- Prettier check over all md/json may fail on docs; scope it. npm audit is
  continue-on-error; add pip-audit.

## Production plan (Planned, near-zero budget)
Options from research (estimates): Hetzner VPS ~$7/month (app+Postgres one box,
EU latency, self-managed backups) vs Railway ~$10–22 usage vs Supabase Pro $25 +
small backend vs Render/DO. Decide with Ajju; no paid service without approval.
- HTTPS/WSS via reverse proxy (Caddy/Nginx) + Let's Encrypt; API domain replaces
  placeholder https://api.shiftmatch.com in src/constants/config.ts.
- ENV=prod, strong JWT_SECRET, CORS locked to app origins, MSG91 key + DLT template,
  dev_otp unreachable, log scrubbing (no OTP/token).
- Daily Postgres backup (pg_dump to object storage) + monthly restore test;
  Alembic upgrade as release step with rollback note.
- Monitoring: uptime on /health, error alerts, fee-owed ageing, OTP spend alert
  (SMS pumping, G5). Sentry free tier optional — Data Safety disclosure if added.
- Android: signed AAB, Play Console ($25 one-time), privacy policy + deletion page,
  staged rollout to Pune testers first.
- Runbook: deploy, rollback, secret rotation, breach 72h intimation, MSG91/Razorpay
  outage fallbacks (manual concierge mode).
