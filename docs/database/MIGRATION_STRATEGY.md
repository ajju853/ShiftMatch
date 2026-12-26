# ShiftMatch — Migration Strategy
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Alembic (backend/alembic/) for every DB change — standing rule. Dev SQLite may be recreated + seeded; prod Postgres: `alembic upgrade head` before/with deploy, backup first (Phase 7 runbook), never edit applied migrations, expand-then-contract for breaking changes, seed script prod-guarded (ENV=prod refuses, exit 1 verified) and idempotent via seed_key/is_seed. Enum additions need explicit migration care on Postgres. Rollback = downgrade script + backup restore test (Planned Phase 7).
