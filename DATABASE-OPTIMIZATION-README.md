# ShiftMatch V3 — Database Optimization Plan

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                    Application Layer                      │
│   Node.js / React Native (Expo)                          │
│   Prisma Client ORM                                      │
└────────────────────┬────────────────────────────────────┘
                     │ connection pool (50)
                     ▼
┌─────────────────────────────────────────────────────────┐
│                 PgBouncer (Transaction Mode)              │
│   Port 6432 (self-hosted) or 6543 (Supabase)            │
│   Queue depth: 0-5  │  Max client conn: 1000            │
└────────────────────┬────────────────────────────────────┘
                     │ persistent connections (50)
                     ▼
┌─────────────────────────────────────────────────────────┐
│              PostgreSQL 15+ (Single Primary)              │
├─────────────────────────────────────────────────────────┤
│  shifts (partitioned by month)                           │
│  ├─ shifts_2026_01  │  shifts_2026_02  │  ...            │
│  ├─ shifts_archive (detached + moved)                    │
│  │                                                        │
│  users  ──  worker_profiles  (1:1, GiST location)        │
│  users  ──  employer_profiles (1:1)                      │
│  shifts ──  swipes   (worker ←→ shift, UNIQUE)          │
│  shifts ──  matches  (worker ←→ shift, UNIQUE)          │
│  matches ── messages (chat thread)                       │
└─────────────────────────────────────────────────────────┘
```

## Key Indexing Decisions

### 1. GiST on Location (ST_DWithin)
```sql
-- Powers proximity matching for both directions
CREATE INDEX idx_shifts_location ON shifts USING GIST (location);
CREATE INDEX idx_worker_profiles_location ON worker_profiles USING GIST (location);
```
- Enables index-assisted distance filtering (not sequential scan)
- `GEOGRAPHY` type gives accurate spherical distance in meters
- `ST_DWithin` uses the index for bounding box pre-filter + exact check

### 2. Partial Index on Active Shifts
```sql
-- Only open + future shifts (~20-40% of table)
CREATE INDEX idx_shifts_active ON shifts(status, start_time)
WHERE status = 'open' AND start_time > NOW();
```
- **80% smaller** than a full-table index on a mature app
- Powers the main worker feed query
- Composite ordering enables sorted access without separate sort step

### 3. Full-Text Search (Generated tsvector)
```sql
ALTER TABLE shifts ADD COLUMN search_vector tsvector
GENERATED ALWAYS AS (
    to_tsvector('english', coalesce(title, '') || ' ' || coalesce(description, ''))
) STORED;
```
- **Zero app maintenance** — auto-synced on INSERT/UPDATE
- GIN index enables ranked text search (`ts_rank`)
- Backup: trigram index on `title` for autocomplete/fuzzy matching

## Query Performance Targets

| Query | Expected Latency (p50) | Expected Latency (p99) | Scan Type |
|-------|----------------------|----------------------|-----------|
| Worker feed (20 shifts near me) | 8-15ms | 40ms | Index scan + GiST bitmap |
| Worker matches dashboard | 3-5ms | 15ms | Index only scan |
| Employer find workers | 10-25ms | 60ms | GiST bitmap + nested loop |
| Chat messages (load thread) | 1-3ms | 10ms | Index scan |
| Full-text search | 5-10ms | 30ms | Bitmap (GIN) |

## Partitioning Retention Policy

| Partition Age | Storage | Retention Action |
|--------------|---------|-----------------|
| Current - 3 months | Primary table | Live partitions, fully indexed |
| 3 - 6 months old | Primary table | Live, but queries rarely hit |
| 6 - 12 months old | `shifts_archive` | Detached, minimal indexes |
| > 12 months | Deleted | DROP TABLE after archive |

- **Automation**: pg_cron job runs nightly → DETACH old partition → INSERT into archive → DROP
- **Zero-downtime**: Detach is a metadata operation (no row locking)

## Connection Pooling Strategy

### For 1000 concurrent users:
- **Pool size**: 50 connections (not 1000 — that would overwhelm PostgreSQL)
- **Why 50?** Each connection handles ~33 queries/sec. At 200 simultaneous API requests × 30ms avg query time, we need ~6 connections. 50 gives 8× headroom.
- **PgBouncer mode**: `transaction` — connections are recycled after each transaction ends
- **Queue behavior**: If all 50 connections are busy, PgBouncer queues the 51st request (max 1000 queued). At 30ms query time, a full queue drains in ~1.5 seconds.

### Backpressure recommendation:
```
If pool queue exceeds 50: return HTTP 503 Retry-After
If query time exceeds 500ms: log and alert
```

## Migration Workflow

```
1. Write migration (node-pg-migrate)
     └── Use CREATE INDEX CONCURRENTLY (no table lock)
     └── Wrap DDL in explicit transaction
     └── Write DOWN migration (reversible)

2. Run on staging → EXPLAIN ANALYZE all queries

3. Check for regressions:
     └── seq_scan on large tables?
     └── Index not used? (check pg_stat_user_indexes)
     └── Cache hit ratio < 99%?

4. Deploy to production:
     └── Run migration during low traffic
     └── ALTER TABLE ... ALTER COLUMN ... SET DEFAULT (no rewrite in PG 11+)
     └── Avoid ADD COLUMN DEFAULT with volatile default

5. After deploy:
     └── ANALYZE (update stats)
     └── Monitor pg_stat_statements for new slow queries
```

## Disaster Recovery Considerations

| Scenario | RPO | RTO | Strategy |
|----------|-----|-----|----------|
| Instance failure | 5 min | 15 min | Streaming replica + pg_auto_failover |
| Data corruption | 1 hour | 1 hour | WAL archive + PITR (point-in-time recovery) |
| Schema mistake | 1 migration step | 2 min | Run DOWN migration |
| Accidental DROP | 24 hours | 2 hours | pg_dump nightly + WAL replay |

## Scaling Path

```
Phase 1 (0-50K users):
  Single PostgreSQL 15+ instance (2 vCPU, 8GB RAM)
  PgBouncer pool (50 conn)
  Monthly partitions via pg_partman

Phase 2 (50K-500K users):
  Primary + Read replica for analytics
  PgBouncer pool (100 conn)
  Materialized view for recommendations (refresh every 5 min)

Phase 3 (500K-5M users):
  Citus distributed: shifts by employer_id, swipes by worker_id
  Connection pool per shard (25 conn each)
  Cache layer (Redis) for hot shift feed data
```

---

**File**: `database-optimization-plan.sql` contains all complete SQL schemas, indexes, and EXPLAIN plans.
