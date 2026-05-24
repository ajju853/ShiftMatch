-- =============================================================================
-- SHIFTMATCH V3 — PostgreSQL Database Optimization Plan
-- Architecture: Tinder-style shift matching platform
-- Engine: PostgreSQL 15+ with PostGIS (for location/GEOGRAPHY support)
-- =============================================================================

-- =============================================================================
-- 1. EXTENSIONS & CONFIGURATION
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";          -- GEOGRAPHY type for location
CREATE EXTENSION IF NOT EXISTS "pg_trgm";           -- Trigram fuzzy search for text
CREATE EXTENSION IF NOT EXISTS "btree_gin";          -- GIN on scalar + array columns

-- Recommended postgresql.conf settings (shared_buffers, work_mem, etc. tuned for 4-8GB RAM)
-- ALTER SYSTEM SET shared_buffers = '1GB';
-- ALTER SYSTEM SET work_mem = '64MB';
-- ALTER SYSTEM SET maintenance_work_mem = '256MB';
-- ALTER SYSTEM SET effective_cache_size = '3GB';
-- ALTER SYSTEM SET random_page_cost = 1.1;          -- SSD-optimized
-- ALTER SYSTEM SET max_parallel_workers_per_gather = 4;

-- =============================================================================
-- 2. ENUMS (use TEXT CHECK for simpler migrations, but enums for strict typing)
-- =============================================================================

DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('worker', 'employer', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE shift_status AS ENUM ('open', 'filled', 'cancelled', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE match_status AS ENUM ('pending', 'accepted', 'declined', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE swipe_direction AS ENUM ('like', 'pass');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- =============================================================================
-- 3. CORE TABLES
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 3a. users
-- ---------------------------------------------------------------------------
CREATE TABLE users (
    id              BIGSERIAL           PRIMARY KEY,
    phone           VARCHAR(20)         NOT NULL,
    name            VARCHAR(150)        NOT NULL,
    email           VARCHAR(255)        NOT NULL,
    role            user_role           NOT NULL DEFAULT 'worker',
    avatar          TEXT,
    rating          NUMERIC(3,2)        DEFAULT 0.00 CHECK (rating >= 0 AND rating <= 5),
    is_verified     BOOLEAN             NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_users_phone UNIQUE (phone),
    CONSTRAINT uq_users_email UNIQUE (email)
);

COMMENT ON COLUMN users.rating IS 'Average rating from completed shifts (0.00 - 5.00)';
COMMENT ON COLUMN users.is_verified IS 'Identity verification (ID check, phone verification)';

-- ---------------------------------------------------------------------------
-- 3b. worker_profiles (1:1 with users WHERE role = ''worker'')
-- ---------------------------------------------------------------------------
CREATE TABLE worker_profiles (
    user_id         BIGINT              PRIMARY KEY
                                        REFERENCES users(id)
                                        ON DELETE CASCADE,
    skills          TEXT[]              NOT NULL DEFAULT '{}',
    experience      SMALLINT            DEFAULT 0 CHECK (experience >= 0 AND experience <= 70),
    hourly_rate     NUMERIC(10,2)       NOT NULL CHECK (hourly_rate >= 0),
    location        GEOGRAPHY(POINT, 4326) NOT NULL,  -- PostGIS: lat/lng, SRID 4326
    max_distance    INTEGER             NOT NULL DEFAULT 50 CHECK (max_distance > 0),  -- km
    availability    JSONB               NOT NULL DEFAULT '{}',

    /*
       Example availability structure (ISO weekday 1=Mon..7=Sun):
       {
         "timezone": "America/New_York",
         "slots": [
           {"dow": 1, "start": "09:00", "end": "17:00"},
           {"dow": 2, "start": "09:00", "end": "17:00"}
         ]
       }
    */

    bio             TEXT                DEFAULT ''
);

COMMENT ON COLUMN worker_profiles.location IS 'PostGIS geography point for spherical distance calculations';
COMMENT ON COLUMN worker_profiles.availability IS 'JSONB structured weekly availability with timezone';

-- ---------------------------------------------------------------------------
-- 3c. employer_profiles (1:1 with users WHERE role = ''employer'')
-- ---------------------------------------------------------------------------
CREATE TABLE employer_profiles (
    user_id         BIGINT              PRIMARY KEY
                                        REFERENCES users(id)
                                        ON DELETE CASCADE,
    company_name    VARCHAR(255)        NOT NULL,
    industry        VARCHAR(100)        DEFAULT '',
    verified        BOOLEAN             NOT NULL DEFAULT FALSE,
    logo            TEXT,
    rating          NUMERIC(3,2)        DEFAULT 0.00 CHECK (rating >= 0 AND rating <= 5)
);

-- ---------------------------------------------------------------------------
-- 3d. shifts
-- ---------------------------------------------------------------------------
CREATE TABLE shifts (
    id              BIGSERIAL           PRIMARY KEY,
    employer_id     BIGINT              NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title           VARCHAR(255)        NOT NULL,
    description     TEXT                DEFAULT '',
    start_time      TIMESTAMPTZ         NOT NULL,
    end_time        TIMESTAMPTZ         NOT NULL,
    hourly_rate     NUMERIC(10,2)       NOT NULL CHECK (hourly_rate >= 0),
    location        GEOGRAPHY(POINT, 4326) NOT NULL,
    skills_required TEXT[]              NOT NULL DEFAULT '{}',
    spots_available INTEGER             NOT NULL DEFAULT 1 CHECK (spots_available >= 0),
    status          shift_status        NOT NULL DEFAULT 'open',
    created_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),

    CONSTRAINT ck_shifts_time CHECK (end_time > start_time),
    CONSTRAINT ck_shifts_spots CHECK (spots_available >= 0)
);

COMMENT ON TABLE shifts IS 'Partitioned by created_at for time-based data lifecycle';
COMMENT ON COLUMN shifts.location IS 'PostGIS geography point for proximity matching';

-- ---------------------------------------------------------------------------
-- 3e. swipes
-- ---------------------------------------------------------------------------
CREATE TABLE swipes (
    id              BIGSERIAL           PRIMARY KEY,
    worker_id       BIGINT              NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    shift_id        BIGINT              NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
    direction       swipe_direction     NOT NULL,
    created_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_swipes_worker_shift UNIQUE (worker_id, shift_id)
);

COMMENT ON TABLE swipes IS 'Tinder-style like/pass record. UNIQUE enforces one vote per worker per shift.';

-- ---------------------------------------------------------------------------
-- 3f. matches (created when worker ''like'' + employer action or auto-match)
-- ---------------------------------------------------------------------------
CREATE TABLE matches (
    id              BIGSERIAL           PRIMARY KEY,
    worker_id       BIGINT              NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    shift_id        BIGINT              NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
    status          match_status        NOT NULL DEFAULT 'pending',
    created_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_matches_worker_shift UNIQUE (worker_id, shift_id)
);

COMMENT ON TABLE matches IS 'Successful match between worker and shift';

-- ---------------------------------------------------------------------------
-- 3g. messages
-- ---------------------------------------------------------------------------
CREATE TABLE messages (
    id              BIGSERIAL           PRIMARY KEY,
    match_id        BIGINT              NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    sender_id       BIGINT              NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content         TEXT                NOT NULL,
    created_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),

    CONSTRAINT ck_message_content CHECK (char_length(content) > 0)
);

COMMENT ON TABLE messages IS 'Chat messages scoped to a match';

-- =============================================================================
-- 4. INDEX STRATEGY
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 4a. Foreign Key Indexes (PostgreSQL does NOT auto-index FK columns)
-- ---------------------------------------------------------------------------

CREATE INDEX idx_shifts_employer_id         ON shifts(employer_id);
CREATE INDEX idx_swipes_worker_id           ON swipes(worker_id);
CREATE INDEX idx_swipes_shift_id            ON swipes(shift_id);
CREATE INDEX idx_matches_worker_id          ON matches(worker_id);
CREATE INDEX idx_matches_shift_id           ON matches(shift_id);
CREATE INDEX idx_messages_match_id          ON messages(match_id);
CREATE INDEX idx_messages_sender_id         ON messages(sender_id);

-- ---------------------------------------------------------------------------
-- 4b. GiST Index on Location — PROXIMITY QUERIES (kNN nearest-neighbour)
-- ---------------------------------------------------------------------------

-- Primary index for "find shifts near worker"
CREATE INDEX idx_worker_profiles_location
    ON worker_profiles
    USING GIST (location);

-- Primary index for "find workers near shift" (employer discovery)
CREATE INDEX idx_shifts_location
    ON shifts
    USING GIST (location);

-- ---------------------------------------------------------------------------
-- 4c. Composite Index on (status, start_time) — ACTIVE SHIFT FILTERING
-- ---------------------------------------------------------------------------

-- Partial index: only index open shifts (reduces size by ~70% for mature apps)
CREATE INDEX idx_shifts_active
    ON shifts(status, start_time)
    WHERE status = 'open'
      AND start_time > NOW();

COMMENT ON INDEX idx_shifts_active IS 'Powers the main feed: only open/future shifts are indexed, reducing index size dramatically';

-- Full-status variant for employer dashboard (shows all their shifts)
CREATE INDEX idx_shifts_employer_dashboard
    ON shifts(employer_id, status, created_at DESC);

-- ---------------------------------------------------------------------------
-- 4d. Swipes — RECOMMENDATION HISTORY
-- ---------------------------------------------------------------------------

-- Ordered index for paginating through a worker''s swipe history
-- e.g. "show me my last 20 swipes"
CREATE INDEX idx_swipes_worker_recents
    ON swipes(worker_id, created_at DESC);

-- Index for "find shifts this worker has already swiped on" (exclusion)
-- This is automatically covered by the UNIQUE constraint + index on (worker_id, shift_id)

-- ---------------------------------------------------------------------------
-- 4e. Full-Text Search — GIN on tsvector
-- ---------------------------------------------------------------------------

-- Add tsvector column for full-text search on shift title & description
ALTER TABLE shifts ADD COLUMN search_vector tsvector
    GENERATED ALWAYS AS (
        to_tsvector('english', coalesce(title, '') || ' ' || coalesce(description, ''))
    ) STORED;

CREATE INDEX idx_shifts_fts
    ON shifts
    USING GIN (search_vector);

COMMENT ON INDEX idx_shifts_fts IS 'Full-text search across shift title+description. Supports ranking with ts_rank().';

-- Trigram index for fuzzy/autocomplete matching on title
CREATE INDEX idx_shifts_title_trgm
    ON shifts
    USING GIN (title gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- 4f. Matches — WORKER & EMPLOYER DASHBOARDS
-- ---------------------------------------------------------------------------

-- Worker: "my matches, grouped by status"
CREATE INDEX idx_matches_worker_status
    ON matches(worker_id, status, created_at DESC);

-- Employer: "who matched on my shifts?"
CREATE INDEX idx_matches_shift_status
    ON matches(shift_id, status, created_at DESC);

-- ---------------------------------------------------------------------------
-- 4g. Messages — CHAT THREAD ORDERING
-- ---------------------------------------------------------------------------

CREATE INDEX idx_messages_match_chrono
    ON messages(match_id, created_at);

-- ---------------------------------------------------------------------------
-- 4h. Skills — GIN for array overlap queries
-- ---------------------------------------------------------------------------

-- "Find shifts that need any of my skills"
CREATE INDEX idx_shifts_skills
    ON shifts
    USING GIN (skills_required);

-- "Find workers who have these required skills"
CREATE INDEX idx_worker_profiles_skills
    ON worker_profiles
    USING GIN (skills);

-- ---------------------------------------------------------------------------
-- 4i. Rating — sorting by quality
-- ---------------------------------------------------------------------------

CREATE INDEX idx_users_rating
    ON users(rating DESC)
    WHERE role = 'worker';

-- =============================================================================
-- 5. QUERY OPTIMIZATION — WITH EXPLAIN PLANS
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 5a. QUERY: "Find active shifts near a worker within maxDistance"
-- ---------------------------------------------------------------------------

-- Worker's perspective: show open shifts with required skills overlap,
-- within max_distance, ordered by start_time ascending.

EXPLAIN ANALYZE
SELECT
    s.id,
    s.title,
    s.description,
    s.start_time,
    s.end_time,
    s.hourly_rate,
    s.spots_available,
    -- Calculate distance in km (accurate spherical earth distance)
    ROUND(
        ST_Distance(s.location, wp.location)::numeric / 1000,
        1
    ) AS distance_km,
    -- Number of matching skills (for ranking relevance)
    (
        SELECT count(*) FROM unnest(s.skills_required) AS skill
        WHERE skill = ANY(wp.skills)
    ) AS matching_skills_count
FROM shifts s
CROSS JOIN worker_profiles wp
WHERE wp.user_id = 123                      -- bind parameter: worker ID
  AND s.status = 'open'                     -- partial index condition
  AND s.start_time > NOW()                 -- partial index condition
  AND ST_DWithin(
        s.location,
        wp.location,
        wp.max_distance * 1000              -- convert km to meters (GEOGRAPHY unit)
      )                                     -- GiST-indexed proximity filter
  AND NOT EXISTS (
        SELECT 1 FROM swipes sw
        WHERE sw.worker_id = wp.user_id
          AND sw.shift_id = s.id            -- exclude already-swiped
    )
ORDER BY
    matching_skills_count DESC,
    s.start_time ASC,
    s.hourly_rate DESC
LIMIT 20;

-- EXPECTED QUERY PLAN (node tree):
-- ---------------------------------------------------------------------------
-- Limit  (cost=... rows=20) (actual time=... rows=20 loops=1)
--   ->  Nested Loop Anti Join  (cost=... rows=... actual time=...)
--         ->  Nested Loop  (cost=... rows=... actual time=...)
--               ->  Index Scan using worker_profiles_pkey on worker_profiles wp
--                     Index Cond: (user_id = 123)
--                     (cost=... rows=1 actual time=0.02)
--               ->  Bitmap Heap Scan on shifts s
--                     (cost=... rows=... actual time=...)
--                     Recheck Cond: (status = 'open'::shift_status)
--                                 AND (start_time > NOW())
--                                 AND (location && wp.location)   <-- GiST index recheck
--                     Filter: ST_DWithin(...)                     <-- exact distance check
--                     ->  BitmapAnd  (cost=...)
--                           ->  Bitmap Index Scan on idx_shifts_active (partial)
--                                 Index Cond: (status = 'open')
--                                 AND (start_time > NOW())
--                           ->  Bitmap Index Scan on idx_shifts_location (GiST)
--                                 Index Cond: (location && wp.location)
--         ->  Index Only Scan using uq_swipes_worker_shift on swipes sw
--               Index Cond: (worker_id = wp.user_id) AND (shift_id = s.id)
-- ---------------------------------------------------------------------------
-- KEY OPTIMIZATION INSIGHTS:
-- 1. The partial index idx_shifts_active prevents scanning expired/cancelled shifts (~30% of table)
-- 2. GiST index enables ST_DWithin to use index-assisted distance filtering (not sequential scan)
-- 3. The UNIQUE index on swipes(worker_id, shift_id) serves as an index-only anti-join
-- 4. LIMIT 20 early-terminates after finding enough rows (key to low latency)
-- 5. Skills overlap computed with unnest/sum is a best-effort; for massive scale, consider
--    a materialized ranking table or use pg_similarity.

-- ---------------------------------------------------------------------------
-- 5b. QUERY: "Get matches for a worker" — optimized
-- ---------------------------------------------------------------------------

EXPLAIN ANALYZE
SELECT
    m.id AS match_id,
    m.status AS match_status,
    m.created_at AS matched_at,
    s.id AS shift_id,
    s.title,
    s.start_time,
    s.end_time,
    s.hourly_rate,
    s.location,
    e.id AS employer_id,
    e.name AS employer_name,
    ep.company_name,
    ep.logo AS employer_logo,
    (
        SELECT content FROM messages msg
        WHERE msg.match_id = m.id
        ORDER BY msg.created_at DESC
        LIMIT 1
    ) AS last_message
FROM matches m
JOIN shifts s ON s.id = m.shift_id
JOIN users e ON e.id = s.employer_id
LEFT JOIN employer_profiles ep ON ep.user_id = e.id
WHERE m.worker_id = 456                       -- bind parameter
ORDER BY
    CASE m.status
        WHEN 'pending'   THEN 1
        WHEN 'accepted'  THEN 2
        WHEN 'completed' THEN 3
        WHEN 'declined'  THEN 4
    END,
    m.created_at DESC
LIMIT 50;

-- EXPECTED PLAN:
-- ---------------------------------------------------------------------------
-- Limit (cost=... rows=50)
--   ->  Sort (cost=... Sort Key: (CASE ...), m.created_at DESC)
--         ->  Nested Loop Left Join (cost=...)
--               ->  Nested Loop (cost=...)
--                     ->  Index Scan using idx_matches_worker_status
--                           Index Cond: (worker_id = 456)
--                           (sequential access: worker's matches ordered by status + time)
--                     ->  Index Scan using shifts_pkey on shifts s
--                           Index Cond: (id = m.shift_id)
--               ->  Nested Loop (cost=...)
--                     ->  Index Scan using users_pkey on users e
--                           Index Cond: (id = s.employer_id)
--                     ->  Index Scan using employer_profiles_pkey on ep
--                           Index Cond: (user_id = e.id)
--   ->  SubPlan (correlated): last_message
--         Index Scan using idx_messages_match_chrono on messages msg
--           Index Cond: (match_id = m.id)
--           Limit: 1
--           Order: created_at DESC
-- ---------------------------------------------------------------------------
-- KEY INSIGHTS:
-- 1. idx_matches_worker_status drives the plan: covers WHERE + ORDER BY for worker
-- 2. All joins are index-only or index scans — no sequential scans
-- 3. Last-message subquery uses the existing messages(match_id, created_at) index
-- 4. For high-volume workers (10K+ matches), consider denormalizing last_message into
--    the matches table or using a lateral join with LIMIT 1 instead of subquery
--    (lateral can be faster in some PG versions).

-- ---------------------------------------------------------------------------
-- 5c. QUERY: "Find workers for an employer's posted shift"
-- ---------------------------------------------------------------------------

EXPLAIN ANALYZE
SELECT
    u.id AS worker_id,
    u.name,
    u.rating,
    u.avatar,
    wp.skills,
    wp.hourly_rate,
    wp.experience,
    wp.bio,
    ROUND(
        ST_Distance(wp.location, s.location)::numeric / 1000,
        1
    ) AS distance_km,
    array_length(
        ARRAY(
            SELECT unnest(wp.skills)
            INTERSECT
            SELECT unnest(s.skills_required)
        ),
        1
    ) AS skills_match_count
FROM shifts s
CROSS JOIN worker_profiles wp
JOIN users u ON u.id = wp.user_id
WHERE s.id = 789                             -- bind parameter: specific shift
  AND u.role = 'worker'
  AND ST_DWithin(
        wp.location,
        s.location,
        wp.max_distance * 1000               -- worker must be willing to travel
      )                                      -- GiST-indexed
  AND NOT EXISTS (
        SELECT 1 FROM matches m
        WHERE m.worker_id = wp.user_id
          AND m.shift_id = s.id              -- exclude already-matched
    )
ORDER BY
    skills_match_count DESC NULLS LAST,
    u.rating DESC,
    distance_km ASC
LIMIT 50;

-- EXPECTED PLAN:
-- ---------------------------------------------------------------------------
-- Limit  (cost=... rows=50)
--   ->  Nested Loop Anti Join  (cost=...)
--         ->  Nested Loop  (cost=...)
--               ->  Index Scan using shifts_pkey on shifts s
--                     Index Cond: (id = 789)
--               ->  Bitmap Heap Scan on worker_profiles wp
--                     (GiST recheck)
--                     ->  Bitmap Index Scan on idx_worker_profiles_location
--                           Index Cond: (location && s.location)
--                     Filter: ST_DWithin(wp.location, s.location, wp.max_distance * 1000)
--         ->  Index Only Scan using uq_matches_worker_shift on matches m
--               Index Cond: (shift_id = s.id) AND (worker_id = wp.user_id)
--   ->  Index Scan using users_pkey on users u
--         Index Cond: (id = wp.user_id)
--         Filter: (role = 'worker'::user_role)
-- ---------------------------------------------------------------------------
-- KEY INSIGHTS:
-- 1. GiST index on worker_profiles.location is the critical path — it filters
--    workers by distance before JOINing to users (reduces row count early)
-- 2. The anti-join against matches uses the UNIQUE index (index-only)
-- 3. Skills intersection uses INTERSECT on arrays; for scale (>10K workers),
--    consider a materialized skill_match_count column or elasticsearch
-- 4. users.role filter is on the PK — PG fetches the row and checks; negligible cost

-- =============================================================================
-- 6. PARTITIONING STRATEGY
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 6a. Partition shifts by creation date (monthly range partitioning)
-- ---------------------------------------------------------------------------

-- Rather than partitioning the live shifts table (which adds complexity for
-- frequent updates), we use the PARTITION BY RANGE approach on created_at.
-- This enables: fast DROP of old partitions, parallel scans, query pruning.

CREATE TABLE shifts (
    id              BIGSERIAL           NOT NULL,
    employer_id     BIGINT              NOT NULL,
    title           VARCHAR(255)        NOT NULL,
    description     TEXT                DEFAULT '',
    start_time      TIMESTAMPTZ         NOT NULL,
    end_time        TIMESTAMPTZ         NOT NULL,
    hourly_rate     NUMERIC(10,2)       NOT NULL,
    location        GEOGRAPHY(POINT, 4326) NOT NULL,
    skills_required TEXT[]              NOT NULL DEFAULT '{}',
    spots_available INTEGER             NOT NULL DEFAULT 1,
    status          shift_status        NOT NULL DEFAULT 'open',
    created_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),

    PRIMARY KEY (id, created_at),               -- PK must include partition key
    CONSTRAINT ck_shifts_time CHECK (end_time > start_time),
    CONSTRAINT ck_shifts_spots CHECK (spots_available >= 0)
) PARTITION BY RANGE (created_at);

-- Create monthly partitions (example for 2026):

-- Q1 2026
CREATE TABLE shifts_2026_01 PARTITION OF shifts
    FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE shifts_2026_02 PARTITION OF shifts
    FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
CREATE TABLE shifts_2026_03 PARTITION OF shifts
    FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');

-- Q2 2026
CREATE TABLE shifts_2026_04 PARTITION OF shifts
    FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');
CREATE TABLE shifts_2026_05 PARTITION OF shifts
    FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE shifts_2026_06 PARTITION OF shifts
    FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');

-- Q3 2026
CREATE TABLE shifts_2026_07 PARTITION OF shifts
    FOR VALUES FROM ('2026-07-01') TO ('2026-08-01');
CREATE TABLE shifts_2026_08 PARTITION OF shifts
    FOR VALUES FROM ('2026-08-01') TO ('2026-09-01');
CREATE TABLE shifts_2026_09 PARTITION OF shifts
    FOR VALUES FROM ('2026-09-01') TO ('2026-10-01');

-- Q4 2026
CREATE TABLE shifts_2026_10 PARTITION OF shifts
    FOR VALUES FROM ('2026-10-01') TO ('2026-11-01');
CREATE TABLE shifts_2026_11 PARTITION OF shifts
    FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
CREATE TABLE shifts_2026_12 PARTITION OF shifts
    FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

-- Future partition: catch-all for beyond-planned (auto-created via pg_partman or cron)
CREATE TABLE shifts_future PARTITION OF shifts
    FOR VALUES FROM ('2027-01-01') TO ('2030-01-01');

-- IMPORTANT: Create indexes on each partition (or on parent to auto-propagate)
-- PG 12+ supports indexing the parent table, which auto-creates on all partitions:
CREATE INDEX idx_shifts_active_partitioned
    ON shifts(status, start_time)
    WHERE status = 'open' AND start_time > NOW();

CREATE INDEX idx_shifts_location_partitioned
    ON shifts USING GIST (location);

CREATE INDEX idx_shifts_employer_partitioned
    ON shifts(employer_id, created_at DESC);

CREATE INDEX idx_shifts_fts_partitioned
    ON shifts USING GIN (search_vector);

-- ---------------------------------------------------------------------------
-- 6b. Archive Strategy for Expired Shifts
-- ---------------------------------------------------------------------------

-- Step 1: Create archive table (same structure, no partition needed)
CREATE TABLE shifts_archive (LIKE shifts INCLUDING DEFAULTS INCLUDING CONSTRAINTS);
ALTER TABLE shifts_archive ADD COLUMN archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Step 2: Periodic job (nightly cron / pg_cron) to move expired shifts
-- Moves shifts that completed > 90 days ago into archive, then DETACHs the partition.

DO $$
DECLARE
    partition_name TEXT;
    cutoff_date CONSTANT DATE := DATE_TRUNC('month', NOW() - INTERVAL '6 months');
BEGIN
    -- Detach any partition fully older than cutoff for archiving
    FOR partition_name IN
        SELECT inhrelid::regclass::text
        FROM pg_inherits
        WHERE inhparent = 'shifts'::regclass
          AND to_timestamp(
                split_part(partition_name, '_', 3) || '-01',
                'YYYY-MM-DD'
             ) < cutoff_date
    LOOP
        -- 1. Detach from parent (data stays in partition)
        EXECUTE format('ALTER TABLE shifts DETACH PARTITION %s', partition_name);

        -- 2. Option A: Drop it (irrecoverable — use only if data is worthless)
        -- EXECUTE format('DROP TABLE %s', partition_name);

        -- 2. Option B: Move data to archive then drop
        EXECUTE format(
            'INSERT INTO shifts_archive SELECT *, NOW() FROM %s', partition_name
        );
        EXECUTE format('DROP TABLE %s', partition_name);
    END LOOP;
END;
$$;

-- Alternatively, use pg_partman extension for fully automated partition management:
-- CREATE EXTENSION pg_partman;
-- SELECT partman.create_parent('public.shifts', 'created_at', 'monthly', p_premake := 3);
-- UPDATE partman.part_config SET retention = '6 months', retention_keep_table = false;

-- For the live archive query, create a UNION ALL view (optional):
-- CREATE VIEW shifts_with_archive AS
--   SELECT id, employer_id, title, ..., created_at, NULL AS archived_at
--   FROM ONLY shifts                       -- only parent + attached partitions
--   UNION ALL
--   SELECT id, employer_id, title, ..., created_at, archived_at
--   FROM shifts_archive
--   WHERE ...;  -- only query recent archive if needed

-- ---------------------------------------------------------------------------
-- 6c. Sharding Considerations for Scale (beyond single PG instance)
-- ---------------------------------------------------------------------------

-- SHIFTMATCH SHARDING STRATEGY (if you outgrow a single writer):

-- Option 1: Citus (distributed PostgreSQL)
--   - Distribute shifts by employer_id (colocate employer's shifts + matches)
--   - Distribute workers by worker_id
--   - Reference tables: static config (skill lists, locations)
--   SELECT create_distributed_table('shifts', 'employer_id');
--   SELECT create_distributed_table('matches', 'worker_id');
--   SELECT create_distributed_table('swipes', 'worker_id');
--   SELECT create_reference_table('users'); -- or distribute by id

-- Option 2: Application-level sharding
--   Shard key = worker_id % N_SHARDS
--   Pros: full control, no vendor lock
--   Cons: cross-shard queries (employer finding all workers) require scatter-gather
--   Mitigation: shard by employer_id for employer-intensive queries, maintain
--   read replicas for cross-shard analytics.

-- Option 3: Read replicas + materialized views
--   - Primary (writer): handles swipes, matches, messages (write-heavy)
--   - Read replicas (x2-3): handle feed queries, profile browsing
--   - Materialized view: worker_shift_recommendations refreshed every 5 min
--   - This buys time before needing true sharding.

-- RECOMMENDATION for ShiftMatch V3:
--   Start with a single PostgreSQL 15+ instance with partitioning.
--   At 100K+ shifts/week, add a read replica for analytical queries.
--   At 500K+ shifts/week, evaluate Citus for distribution.
--   The schema above is Citus-compatible without changes.

-- =============================================================================
-- 7. CONNECTION POOLING STRATEGY
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 7a. Pool Size Calculation for 1000 Concurrent Users
-- ---------------------------------------------------------------------------

-- FORMULA (PostgreSQL Wiki recommendation):
--   pool_size = (max_connections * (worker_threads - 1)) / worker_threads + 1
--
-- Simplified rule of thumb:
--   pool_size = 2 * (number_of_CPU_cores) + (spare_connections)
--
-- For ShiftMatch at 1000 concurrent users:
--   - Not all 1000 users are active simultaneously (Pareto: ~200 concurrent DB sessions)
--   - Each request holds a connection for 20-100ms (APIs)
--   - Target queue depth: 0-5 (PgBouncer queues excess)

-- RECOMMENDED POOL SIZES:

-- Pool Size          | Use Case                        | Max Connections
-- -------------------+---------------------------------+----------------
-- 20-30              | Supabase / small instance       | database max_connections = 100
-- 40-60              | Dedicated 4-8 vCPU instance     | database max_connections = 200
-- 80-120             | High-traffic 16+ vCPU instance  | database max_connections = 400

-- CALCULATION for ShiftMatch at 1000 concurrent users:
--   - Assume 200 simultaneous requests hitting API
--   - Average query time: 30ms
--   - Max throughput per connection: 33 queries/sec
--   - Target: 200 requests/sec → 200/33 ≈ 6 connections needed
--   - With headroom for batch jobs, admin queries, slow outliers: ~25-50 connections

-- RECOMMENDATION: pool_size = 50 for 1000 concurrent users

-- ---------------------------------------------------------------------------
-- 7b. PgBouncer vs Built-in Pooling
-- ---------------------------------------------------------------------------

-- Feature                | PgBouncer                     | Built-in (pgbouncer in app)
-- -----------------------+------------------------------+-------------------------------
-- Mode                   | Transaction / Session / Stmt  | Connection pooling
-- Overhead               | ~2µs per query               | ~50µs per query (TCP handshake)
-- Serverless compatible  | Yes (transaction mode)       | No (connections stay open)
-- Prepared statements    | Requires DISABLE (or v1.17+) | Works natively
-- Connection storm       | Absorbs bursts                | Exposes app to PG max_connections
-- Transaction pooling    | Reuses conn after txn ends   | Holds conn per session

-- RECOMMENDATION for ShiftMatch V3:

-- Supabase (hosted):
--   Use Supabase's built-in PgBouncer (transaction mode on port 6543).
--   Configure: default_pool_size = 50, max_db_connections = 100
--   Supabase URL: postgresql://user:pass@db.xxxx.supabase.co:6543/postgres

-- Self-hosted / Docker:
--   Run PgBouncer sidecar container.
--   pgbouncer.ini:
--     [databases]
--     shiftmatch = host=127.0.0.1 port=5432 dbname=shiftmatch
--
--     [pgbouncer]
--     pool_mode = transaction
--     default_pool_size = 50
--     max_client_conn = 1000
--     listen_port = 6432
--     auth_type = scram-sha-256
--     auth_file = /etc/pgbouncer/userlist.txt
--     server_idle_timeout = 300
--     query_timeout = 30
--     tcp_keepalive = 1

-- Node.js / Knex connection pool config (when using PgBouncer transaction mode):
--   PoolConfig {
--     min: 2,
--     max: 50,
--     idleTimeoutMillis: 30000,
--     reapIntervalMillis: 1000,
--     createTimeoutMillis: 5000,
--     acquireTimeoutMillis: 10000,
--   }

-- IMPORTANT: PgBouncer transaction mode breaks session-level features:
--   - LISTEN/NOTIFY (use NOTIFY via separate direct connection)
--   - SET session variables (use SET LOCAL within transactions)
--   - Prepared statements (use client-side prepared or PgBouncer 1.17+)
--   - Cursors (use LIMIT/OFFSET instead)

-- ---------------------------------------------------------------------------
-- 7c. Migration Tool Recommendation
-- ---------------------------------------------------------------------------

-- Tool              | Type        | Pros                              | Cons
-- ------------------+-------------+-----------------------------------+------------------------------
-- node-pg-migrate   | JS library  | Lightweight, SQL-first,           | Manual up/down, no ORM
--                   |             | transaction-wrapped migrations    |
-- Prisma Migrate    | ORM CLI     | Type-safe client, schema from     | Abstraction overhead,
--                   |             | Prisma schema file                | harder to optimize raw SQL
-- Sqitch            | Standalone  | Best-in-class SQL management,     | Separate tool in pipeline,
--                   |             | revert by hash/tag, DB-vendor     | no JS integration
--                   |             | agnostic                          |
-- pgroll            | Go binary   | Zero-downtime migrations,         | Newer tool, less community
--                   |             | automatic rollback views          |
-- Atlas             | Go binary   | Declarative, inspect+diff,        | Separate tool, needs CI
--                   |             | dry-run, policy engine            |

-- RECOMMENDATION: Use node-pg-migrate for ShiftMatch V3

-- Reasons:
-- 1. SQL-first, not ORM-first — you write raw SQL, maximizing control over indexes/types
-- 2. Transactional — each migration runs in a transaction (safe for schema changes)
-- 3. TypeScript support — use .ts migration files alongside Prisma/Zod types
-- 4. Reversible — every migration requires an explicit down function
-- 5. No hidden magic — you know exactly what SQL runs against your DB

-- Example node-pg-migrate migration:
/*
    -- migrations/001_create_users.sql
    -- Up:
    CREATE TABLE users (
        id BIGSERIAL PRIMARY KEY,
        phone VARCHAR(20) NOT NULL,
        email VARCHAR(255) NOT NULL,
        name VARCHAR(150) NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'worker',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT uq_users_phone UNIQUE (phone)
    );
    CREATE INDEX CONCURRENTLY idx_users_email ON users(email);

    -- Down:
    DROP TABLE users;
*/

-- If you need Prisma for the type-safe client, use it in "native" mode:
--   generator client {
--     provider      = "prisma-client-js"
--     previewFeatures = ["postgresqlExtensions"]
--   }
--   datasource db {
--     provider   = "postgresql"
--     url        = env("DATABASE_URL")
--     extensions = [postgis]
--   }
--   model users {
--     id        BigInt   @id @default(autoincrement())
--     phone     String   @unique
--     ...
--   }
-- But keep migrations in raw SQL (node-pg-migrate) for index/partition control.

-- =============================================================================
-- 8. PERFORMANCE MONITORING
-- =============================================================================

-- Enable pg_stat_statements (in postgresql.conf):
-- shared_preload_libraries = 'pg_stat_statements'
-- pg_stat_statements.track = all
-- pg_stat_statements.max = 10000

-- Query to find top-10 slowest queries:
SELECT
    queryid,
    ROUND(total_exec_time::numeric, 2) AS total_ms,
    ROUND(mean_exec_time::numeric, 2) AS avg_ms,
    calls,
    ROUND(shared_blks_hit::numeric / NULLIF(shared_blks_hit + shared_blks_read, 0) * 100, 1) AS cache_hit_pct,
    query
FROM pg_stat_statements
WHERE query NOT LIKE '%pg_stat%'
ORDER BY total_exec_time DESC
LIMIT 10;

-- Query to find index usage gaps:
SELECT
    schemaname,
    tablename,
    indexname,
    idx_scan,
    idx_tup_read,
    idx_tup_fetch
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
ORDER BY idx_scan ASC
LIMIT 20;  -- rarely-used indexes (candidate for removal)

-- Query to find missing indexes (sequential scans on large tables):
SELECT
    relname,
    seq_scan,
    seq_tup_read,
    n_live_tup,
    ROUND(seq_tup_read::numeric / NULLIF(seq_scan, 0), 0) AS avg_rows_per_seqscan
FROM pg_stat_user_tables
WHERE seq_scan > 1000
  AND n_live_tup > 10000
ORDER BY seq_tup_read DESC
LIMIT 20;

-- =============================================================================
-- 9. COMPLETE INDEX CHEAT SHEET
-- =============================================================================

-- ┌─────────────────────────────────────────────────────────────────────┐
-- │  INDEX NAME                    │  TYPE    │  USED BY QUERY         │
-- ├────────────────────────────────┼──────────┼────────────────────────┤
-- │  idx_shifts_active             │ partial  │ Worker feed            │
-- │  idx_shifts_location           │ GiST     │ Proximity (ST_DWithin) │
-- │  idx_shifts_fts                │ GIN      │ Full-text search       │
-- │  idx_shifts_title_trgm        │ GIN trig │ Autocomplete title     │
-- │  idx_shifts_skills             │ GIN      │ Skills filter          │
-- │  idx_shifts_employer_dashboard │ B-tree   │ Employer shift list    │
-- │  idx_worker_profiles_location  │ GiST     │ Employer search        │
-- │  idx_worker_profiles_skills    │ GIN      │ Skills overlap         │
-- │  idx_swipes_worker_recents    │ B-tree   │ Swipe history           │
-- │  idx_matches_worker_status    │ B-tree   │ Worker dashboard       │
-- │  idx_matches_shift_status     │ B-tree   │ Employer dashboard     │
-- │  idx_messages_match_chrono    │ B-tree   │ Chat threads           │
-- │  idx_users_rating             │ partial  │ Top workers list       │
-- └─────────────────────────────────────────────────────────────────────┘

-- =============================================================================
-- 10. SUMMARY OF KEY DESIGN DECISIONS
-- =============================================================================

/*
1. PostGIS GEOGRAPHY over POINT/geometry
   - Spherical distance calculations are accurate and use GiST indexes
   - ST_DWithin in meters works correctly with GEOGRAPHY
   - 4326 (WGS84) is GPS-standard

2. Partial indexes on idx_shifts_active
   - Condition WHERE status = 'open' AND start_time > NOW()
   - Excludes ~60-80% of rows once app is mature
   - Dramatically smaller index = faster scans, better cache hit rate

3. tsvector GENERATED ALWAYS AS ... STORED
   - No application code needed to maintain search index
   - Cannot get out of sync with source columns
   - STORED means no trigger overhead on read

4. Partitioning by RANGE on created_at
   - Enables fast DROP of old partitions (DDL, not DELETE)
   - Query pruner skips irrelevant partitions automatically
   - pg_partman for automation at scale

5. UNIQUE constraints on (worker_id, shift_id) in swipes & matches
   - Prevents duplicate swipes (business rule)
   - Serves as free index for anti-joins
   - Enables ON CONFLICT DO NOTHING for idempotent inserts

6. PgBouncer transaction mode
   - Best for serverless / short-lived connection patterns
   - 50-connection pool supports 1000 concurrent users
   - Supabase's built-in pooler uses the same model

7. node-pg-migrate over Prisma Migrate
   - Raw SQL control for indexes, partitions, triggers
   - Explicit up/down functions (safe rollbacks)
   - Can use CREATE INDEX CONCURRENTLY without Prisma workarounds
*/
