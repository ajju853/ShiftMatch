-- =============================================================================
-- ShiftMatch — Database initialization script
-- Runs on first container start of PostgreSQL
-- =============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- You can add schema migration placeholders here, but ideally use a
-- migration tool (e.g., Sequelize, Knex, Prisma) in the API startup instead.
-- This file is for database-level setup only.

-- Example: Create a role for the app (if not using the default user)
-- DO $$
-- BEGIN
--   IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'shiftmatch_app') THEN
--     CREATE ROLE shiftmatch_app WITH LOGIN PASSWORD 'app_password';
--   END IF;
-- END
-- $$;
