# ShiftMatch — DevOps & Deployment
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Current: local uvicorn + SQLite; backend/docker-compose.yml Postgres; Dockerfile present; infra/ contains aspirational cloud-run/ecs/k8s/monitoring configs from original repo — **not verified/deployed**, do not treat as production. Target Phase 7: single VPS + Postgres + Caddy/Nginx TLS, prod compose validated locally, env checklist, backups+restore test, logging/monitoring basics, cron expire/remind, Play Store + MSG91 DLT + Razorpay onboarding checklists (Ajju actions). No deploy without Ajju.
