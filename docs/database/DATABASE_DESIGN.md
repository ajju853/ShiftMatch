# ShiftMatch — Database Design
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

SQLAlchemy 2.0 sync, SQLite dev / Postgres 16 prod, Alembic migrations, UUID string PKs, timezone-aware timestamps, enums as strings, JSON for skills/languages/data/details/raw/payload. 17 tables. One User table role-discriminated (worker/employer/admin) — profile fields nullable by role; role-blind patch G8 is API-layer, not schema.
Design rules: unique constraints carry idempotency (fee per match, swipe/match per worker+shift, rating per match+rater, message client_msg_id, webhook event, payment idempotency_key, phone, seed_key). Soft states over deletes: shift hidden/cancelled, user deleted_at anonymised, audit append-only.
Known limits: no device-token table (push stub), no skill taxonomy table (free-text JSON), no geo index (haversine in Python), N+1 list serializers G11 (no eager loading).
See [ER_DIAGRAM](ER_DIAGRAM.md) · [DATA_DICTIONARY](DATA_DICTIONARY.md) · [INDEX_STRATEGY](INDEX_STRATEGY.md)
