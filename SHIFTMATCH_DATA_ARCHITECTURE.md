# ShiftMatch V3 — Data Architecture Document

> **Author:** Data Engineering Team  
> **Status:** Draft v1.0  
> **Date:** 2026-05-19  
> **Applies to:** ShiftMatch V3 React Native (Tinder-style shift matching platform)

---

## Table of Contents

1. [Architecture Overview & Principles](#1-architecture-overview--principles)
2. [Data Model Recommendations](#2-data-model-recommendations)
3. [Entity Relationship Model (Core)](#3-entity-relationship-model-core)
4. [Data Pipeline Design](#4-data-pipeline-design)
5. [Event-Driven Architecture](#5-event-driven-architecture)
6. [Analytics Data & Warehousing](#6-analytics-data--warehousing)
7. [Data Quality & Monitoring](#7-data-quality--monitoring)
8. [Appendix: Event Schemas](#8-appendix-event-schemas)

---

## 1. Architecture Overview & Principles

### 1.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Mobile Clients (React Native)                │
└──────────────────────────┬──────────────────────────────────────────┘
                           │ HTTPS / WebSocket
                           ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        API Gateway (Kong / Envoy)                   │
└─────┬──────────────────────────┬─────────────────────────┬──────────┘
      │                          │                         │
      ▼                          ▼                         ▼
┌──────────┐           ┌──────────────┐          ┌──────────────┐
│ REST API │           │ WebSocket    │          │ Admin API    │
│ (Auth,   │           │ (Real-time   │          │ (Mgmt, Rep.) │
│ CRUD)    │           │  matching)   │          │              │
└────┬─────┘           └──────┬───────┘          └──────┬───────┘
     │                        │                         │
     ▼                        ▼                         ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Service Layer (Microservices)                     │
│                                                                     │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ │
│  │ User     │ │ Shift    │ │ Matching │ │ Chat     │ │ Notification │
│  │ Service  │ │ Service  │ │ Service  │ │ Service  │ │ Service   │ │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘ │
└───────┼────────────┼────────────┼────────────┼────────────┼────────┘
        │            │            │            │            │
        ▼            ▼            ▼            ▼            ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        Data Layer                                    │
│                                                                     │
│  ┌──────────────────┐  ┌────────────────┐  ┌──────────────────┐    │
│  │ PostgreSQL       │  │ Redis          │  │ S3 / Azure Blob  │    │
│  │ (Primary Store)  │  │ (Cache/Queue)  │  │ (Raw Ingestion)  │    │
│  └──────────────────┘  └────────────────┘  └──────────────────┘    │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  Streaming Layer (Kafka / Event Hubs)                         │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  Analytics Warehouse (Star Schema / Iceberg on S3)            │  │
│  └──────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

### 1.2 Design Principles

| Principle | Rationale |
|-----------|-----------|
| **Hybrid persistence** | Relational for transactional entities, Redis for real-time state, object storage for raw events |
| **Event-first** | Every state change emits an event; services communicate asynchronously |
| **Idempotent pipelines** | All ETL/streaming jobs can replay without duplicating data |
| **Schema-on-write with contracts** | Every event type has a registered schema; schema drift triggers alert, not silent failure |
| **Immutable raw layer** | All source events land unchanged in object storage (Bronze layer) before any transformation |
| **Observability by default** | Every pipeline exposes latency, throughput, and error-rate metrics |
| **Cost-aware partitioning** | Time-based partitioning on all event streams for efficient retention and replay |

---

## 2. Data Model Recommendations

### 2.1 Decision Matrix

| Requirement | Recommendation | Why |
|-------------|---------------|-----|
| User profiles, shift postings, matches | **PostgreSQL** | Strong ACID, relational joins, JSONB for flexible profile fields |
| Chat messages | **PostgreSQL** (with partitioning) | Query patterns are well-defined; no need for dedicated document store at V3 scale; can migrate to Cassandra if scale demands |
| Real-time match queue, active user presence | **Redis** | Sub-millisecond reads/writes, sorted sets for geospatial scoring, Pub/Sub for push |
| Analytics & historical reporting | **PostgreSQL + S3/Iceberg** | Star schema for BI; Iceberg on S3 for cost-effective historical storage with ACID on object store |
| Full-text search (shifts, workers) | **PostgreSQL tsvector** (or Elasticsearch if > 1M docs) | Sufficient at initial scale; Elasticsearch as optional upgrade path |

### 2.2 Storage Strategy Summary

```
┌──────────────────────┬────────────────┬────────────────────────────┐
│ Entity               │ Primary Store  │ Cache / Index             │
├──────────────────────┼────────────────┼────────────────────────────┤
│ Users / Workers      │ PostgreSQL     │ Redis (session, presence) │
│ Shift Postings       │ PostgreSQL     │ Redis (active geo-index)  │
│ Swipe Events         │ PostgreSQL →   │ Redis (temp queue)        │
│                      │ Kafka → S3     │                            │
│ Matches              │ PostgreSQL     │ Redis (notification trig) │
│ Chat Messages        │ PostgreSQL     │ —                          │
│ Availability State   │ Redis          │ PostgreSQL (history log)  │
│ Analytics Aggregates │ PostgreSQL     │ Materialized views        │
│ Raw Event Log        │ S3 / Iceberg   │ —                          │
└──────────────────────┴────────────────┴────────────────────────────┘
```

### 2.3 Why PostgreSQL over MongoDB (for Core)

- **Joins are fundamental**: A match connects a worker, a shift, and two swipe events. This is a relational join, not a document lookup.
- **Transactional consistency**: If a worker accepts a shift and their availability changes simultaneously, we need atomicity. PostgreSQL provides `SERIALIZABLE` isolation; MongoDB does not.
- **JSONB + GIN indexes** give us flexible profile schemas without losing relational integrity.
- **Maturity of tooling**: pg_stat_monitor, logical replication to Kafka via Debezium, pg_partman for partitioning.

### 2.4 Why Redis (not just for caching)

- **Real-time matching scoreboard**: Redis Sorted Sets with geohash scores let us query "top 50 workers near this shift" in O(log N).
- **Pub/Sub for presence**: Worker goes online/offline → instant notification to matching service.
- **Rate limiting**: Per-user swipe quotas enforced via Redis sorted sets (sliding window).
- **Session store**: JWT blacklist, active session count.

---

## 3. Entity Relationship Model (Core)

### 3.1 Entity Definitions

```
┌──────────────────────────────────────────────────────────────────────┐
│                          USERS                                       │
├──────────────────────────────────────────────────────────────────────┤
│ PK: user_id (UUID v4)                                                │
│                                                                      │
│ role: ENUM('worker', 'employer', 'admin')                            │
│ email: VARCHAR(255) UNIQUE NOT NULL                                  │
│ phone: VARCHAR(20)                                                   │
│ full_name: VARCHAR(150) NOT NULL                                     │
│ profile_data: JSONB              ← flexible fields (skills, certs)  │
│ geohash: VARCHAR(12)            ← current location for matching     │
│ location_updated_at: TIMESTAMPTZ                                     │
│ status: ENUM('active', 'inactive', 'suspended')                      │
│ created_at: TIMESTAMPTZ NOT NULL DEFAULT NOW()                       │
│ updated_at: TIMESTAMPTZ NOT NULL DEFAULT NOW()                       │
│ deleted_at: TIMESTAMPTZ         ← soft delete                       │
│                                                                      │
│ INDEXES: (role, status), (geohash), (email)                          │
└──────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────┐
│                          SHIFTS                                      │
├──────────────────────────────────────────────────────────────────────┤
│ PK: shift_id (UUID v4)                                               │
│ FK: employer_id → users.user_id                                      │
│                                                                      │
│ title: VARCHAR(200) NOT NULL                                         │
│ description: TEXT                                                    │
│ latitude: NUMERIC(10,7) NOT NULL                                     │
│ longitude: NUMERIC(10,7) NOT NULL                                    │
│ geohash: VARCHAR(12)            ← pre-computed for geo queries      │
│ radius_meters: INTEGER DEFAULT 5000 ← how far to search workers    │
│ start_time: TIMESTAMPTZ NOT NULL                                     │
│ end_time: TIMESTAMPTZ NOT NULL                                       │
│ hourly_rate: NUMERIC(10,2) NOT NULL                                  │
│ currency: VARCHAR(3) DEFAULT 'USD'                                   │
│ required_skills: TEXT[]              ← array of skill tags           │
│ status: ENUM('open','in_progress','filled','cancelled','completed')  │
│ filled_by: UUID → users.user_id    ← assigned worker               │
│ filled_at: TIMESTAMPTZ                                               │
│ created_at: TIMESTAMPTZ NOT NULL DEFAULT NOW()                       │
│ updated_at: TIMESTAMPTZ NOT NULL DEFAULT NOW()                       │
│ deleted_at: TIMESTAMPTZ         ← soft delete                       │
│                                                                      │
│ INDEXES: (status, start_time), (geohash), (employer_id)              │
│ CHECK: end_time > start_time                                         │
└──────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────┐
│                          SWIPES                                      │
├──────────────────────────────────────────────────────────────────────┤
│ PK: swipe_id (UUID v4)                                               │
│ FK: worker_id → users.user_id                                        │
│ FK: shift_id → shifts.shift_id                                       │
│ FK: employer_id → users.user_id   ← denormalized for analytics      │
│                                                                      │
│ direction: ENUM('left', 'right') NOT NULL                            │
│ swipe_timestamp: TIMESTAMPTZ NOT NULL DEFAULT NOW()                  │
│ context: JSONB              ← device info, app version, geo at time │
│ ingested_at: TIMESTAMPTZ NOT NULL DEFAULT NOW()                      │
│                                                                      │
│ UNIQUE: (worker_id, shift_id, direction)  ← one right-swipe per     │
│                                  worker-shift pair (left can re-swipe)│
│ INDEXES: (worker_id, swipe_timestamp), (shift_id), (direction)       │
│ PARTITION: BY RANGE (swipe_timestamp) — monthly partitions           │
└──────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────┐
│                          MATCHES                                     │
├──────────────────────────────────────────────────────────────────────┤
│ PK: match_id (UUID v4)                                               │
│ FK: shift_id → shifts.shift_id                                       │
│ FK: worker_id → users.user_id                                        │
│ FK: employer_id → users.user_id                                      │
│ FK: worker_swipe_id → swipes.swipe_id                                │
│ FK: employer_swipe_id → swipes.swipe_id   ← nullable; employer may  │
│                              approve later via different mechanism   │
│                                                                      │
│ status: ENUM('pending','accepted','rejected','expired','cancelled')  │
│ matched_at: TIMESTAMPTZ NOT NULL DEFAULT NOW()                       │
│ responded_at: TIMESTAMPTZ                                            │
│ match_score: NUMERIC(5,2)         ← compatibility score at match    │
│                                                                      │
│ UNIQUE: (shift_id, worker_id)                                        │
│ INDEXES: (status, matched_at), (worker_id), (shift_id)               │
└──────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────┐
│                          MESSAGES                                    │
├──────────────────────────────────────────────────────────────────────┤
│ PK: message_id (UUID v4)                                             │
│ FK: match_id → matches.match_id                                      │
│ FK: sender_id → users.user_id                                        │
│                                                                      │
│ content: TEXT NOT NULL                                                │
│ message_type: ENUM('text','image','system','offer')                  │
│ sent_at: TIMESTAMPTZ NOT NULL DEFAULT NOW()                          │
│ read_at: TIMESTAMPTZ            ← nullable until read                │
│                                                                      │
│ INDEXES: (match_id, sent_at)                                         │
│ PARTITION: BY RANGE (sent_at) — monthly partitions                   │
└──────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────┐
│                          WORKER_AVAILABILITY                         │
├──────────────────────────────────────────────────────────────────────┤
│ PK: availability_id (UUID v4)                                        │
│ FK: worker_id → users.user_id                                        │
│                                                                      │
│ day_of_week: SMALLINT        ← 0=Sun, 1=Mon ... 6=Sat               │
│ start_time: TIME NOT NULL                                           │
│ end_time: TIME NOT NULL                                             │
│ timezone: VARCHAR(50) DEFAULT 'UTC'                                  │
│ is_recurring: BOOLEAN DEFAULT true                                   │
│ effective_date: DATE         ← null if recurring                    │
│ expires_date: DATE           ← null if recurring                    │
│ created_at: TIMESTAMPTZ NOT NULL DEFAULT NOW()                       │
│                                                                      │
│ INDEXES: (worker_id, day_of_week)                                    │
│ CHECK: end_time > start_time                                         │
└──────────────────────────────────────────────────────────────────────┘
```

### 3.2 Entity Relationship Diagram (Text)

```
  USERS ──1:N──> SHIFTS (as employer)
  USERS ──1:N──> SWIPES (as worker)
  USERS ──1:N──> MATCHES (as worker)
  USERS ──1:N──> MATCHES (as employer)
  USERS ──1:N──> MESSAGES (as sender)
  USERS ──1:N──> WORKER_AVAILABILITY

  SHIFTS ──1:N──> SWIPES (target)
  SHIFTS ──1:N──> MATCHES (target)

  MATCHES ──1:N──> MESSAGES

  SWIPES ──1:1──> MATCHES (optional, via worker_swipe_id)
```

### 3.3 Key Indexing Strategy

| Table | Index | Purpose |
|-------|-------|---------|
| `shifts` | `(status, geohash, start_time)` WHERE status='open' | Find open shifts near a location |
| `shifts` | `(employer_id, created_at DESC)` | Employer shift history |
| `swipes` | `(worker_id, swipe_timestamp DESC)` | Worker swipe feed |
| `swipes` | `(shift_id, direction)` | Count right-swipes per shift |
| `matches` | `(worker_id, status)` | Worker match list |
| `matches` | `(shift_id, status)` | Shift match status |
| `messages` | `(match_id, sent_at DESC)` | Chat thread ordering |

---

## 4. Data Pipeline Design

### 4.1 Pipeline Overview (Bronze → Silver → Gold)

```
┌─────────────────────────────────────────────────────────────────────────┐
│  BRONZE LAYER (Raw, Immutable, Append-Only)                            │
│  Storage: S3 / ADLS / Iceberg tables                                   │
│                                                                        │
│  Events: swipes, shifts_created, availability_changed, messages,       │
│          user_events (login, logout, profile_update)                   │
│                                                                        │
│  Schema: JSON blob + _metadata (source, ingested_at, event_type)       │
│  Partition: dt (YYYY-MM-DD)                                            │
├─────────────────────────────────────────────────────────────────────────┤
│                           ▼                                             │
│  Streaming / Batch ETL                                                  │
│  (Spark Structured Streaming / Kafka Streams / dbt)                     │
├─────────────────────────────────────────────────────────────────────────┤
│  SILVER LAYER (Cleansed, Deduplicated, Conformed)                      │
│  Storage: Delta Lake / Iceberg (optimized Parquet)                     │
│                                                                        │
│  Tables:                                                               │
│    - silver_swipes: deduplicated, type-cast, geohash-validated          │
│    - silver_shifts: status history, employer enriched                   │
│    - silver_users: current profile snapshot SCD Type 1                 │
│    - silver_matches: with derived match_score, time_to_match           │
│    - silver_messages: thread-ordered, spam-filtered                    │
├─────────────────────────────────────────────────────────────────────────┤
│                           ▼                                             │
│  dbt Transformations / Materialized Views                               │
├─────────────────────────────────────────────────────────────────────────┤
│  GOLD LAYER (Business Metrics, Aggregated, SLA-Backed)                 │
│  Storage: PostgreSQL (star schema) / Iceberg for historical            │
│                                                                        │
│  Tables:                                                               │
│    - fact_swipes, fact_matches, fact_shifts_filled                     │
│    - dim_users, dim_shifts, dim_date, dim_location                    │
│    - agg_daily_platform_metrics                                        │
│    - agg_worker_retention_cohort                                       │
└─────────────────────────────────────────────────────────────────────────┘
```

### 4.2 Pipeline: Shift Posting → Notification → Push to Nearby Workers

```
Flow:

  1. Employer POSTs /shifts
       │
       ▼
  2. Shift Service validates + inserts into PostgreSQL
     (shifts table, status='open')
       │
       ▼
  3. Service emits event: shift.created
       │
       ▼
  4. Kafka Event: { type: "shift.created", shift_id, employer_id,
                    lat, lng, start_time, end_time, hourly_rate, 
                    required_skills, timestamp }
       │
       ▼
  5. Notification Service consumes event:
       a. Query Redis Sorted Set: "workers:nearby:{geohash_prefix}"
          → returns list of active worker user_ids within radius_meters
       b. For each worker:
          - Check if worker has already swiped on this shift
          - Check worker availability schedule (cached in Redis)
          - Check minimum hourly rate preference
       c. Filter to eligible workers
       │
       ▼
  6. For each eligible worker:
       a. Insert entry into Redis List: "notifications:queue:{worker_id}"
       b. Publish to Redis Pub/Shannel: "notifications:{worker_id}"
       │
       ▼
  7. Mobile app (via WebSocket) receives push notification data:
       { type: "new_shift", shift_id, title, distance_m, hourly_rate }
       │
       ▼
  8. App shows shift card in swipe deck (front of queue)

  Total latency target: < 2 seconds from POST to worker's swipe deck
```

### 4.3 Pipeline: Swipe Event → Match Scoring → Real-time Notification

```
Flow:

  1. Worker swipes RIGHT on shift
       │
       ▼
  2. Matching Service receives swipe:
       a. INSERT into swipes table (direction='right')
       b. UPDATE Redis counter: "shift:{shift_id}:right_swipes"
       │
       ▼
  3. Service emits event: swipe.right
       │
       ▼
  4. Kafka Event: { type: "swipe.right", swipe_id, worker_id, shift_id,
                    employer_id, swipe_timestamp, context }
       │
       ▼
  5. Matching Service (async consumer) evaluates match:
       a. Check if employer has also swiped right on this worker
          (or if employer has auto-approve enabled for this shift)
       b. Calculate match_score:
            - Geospatial proximity (weight: 40%)
            - Skill match score (weight: 30%)
            - Worker reliability score (weight: 20%)
            - Response time percentile (weight: 10%)
       c. If mutual interest OR score ≥ threshold → MATCH!
       │
       ▼
  6. If match:
       a. INSERT into matches table (status='pending' or 'accepted')
       b. UPDATE shifts.filled_by if auto-accepted
       c. Emit event: match.made
       │
       ▼
  7. Notification Service:
       a. Push to both worker + employer in real-time
       b. Open chat channel between them
       │
       ▼
  8. Worker sees "It's a Match!" animation
     Employer sees new match in dashboard
```

### 4.4 Pipeline: Worker Availability Change → Re-score Active Shifts

```
Flow:

  1. Worker updates availability schedule (or goes online/offline)
       │
       ▼
  2. Service emits event: worker.availability_changed
       │
       ▼
  3. Kafka Event: { type: "worker.availability_changed",
                    worker_id, status: "online"|"offline",
                    new_schedule[], timestamp }
       │
       ▼
  4. Matching Score Updater (stream processor) consumes event:
       a. Query open shifts near worker's current location
          (Redis geo-index: "open_shifts:{geohash}")
       b. For each open shift, recalculate match_score
       c. Update score in Redis Sorted Set: "shift:{shift_id}:candidates"
       │
       ▼
  5. If worker went ONLINE:
       - Push new shift notifications (as in 4.2)
  6. If worker went OFFLINE:
       - Remove pending notifications from queue
       - Recalculate scores for this worker's pending matches
```

### 4.5 Pipeline: Real-time Chat

```
Flow:

  1. Sender sends message
       │
       ▼
  2. Chat Service:
       a. Validates sender is part of match
       b. Inserts into messages table
       c. Emits event: message.sent
       │
       ▼
  3. WebSocket Server pushes to recipient's active connection
       │
       ▼
  4. If recipient offline:
       - Push notification via Firebase/APNs
       - Message available on next fetch
```

---

## 5. Event-Driven Architecture

### 5.1 Event Types & Definitions

| Event | Producer | Consumers | Volume Estimate | Latency Requirement |
|-------|----------|-----------|----------------|---------------------|
| `user.registered` | Auth Service | Analytics, Notifications | 1K/day | < 5 min |
| `user.profile_updated` | User Service | Matching (re-score) | 5K/day | < 1 min |
| `worker.availability_changed` | User Service | Matching, Search, Notifications | 10K/day | < 1 sec |
| `worker.location_updated` | Mobile App (WebSocket) | Matching, Search | 500K/day | < 1 sec |
| `shift.created` | Shift Service | Matching, Notifications, Analytics | 2K/day | < 2 sec |
| `shift.updated` | Shift Service | Matching, Notifications | 1K/day | < 1 min |
| `shift.filled` | Shift Service | Notifications, Analytics, Chat | 2K/day | < 2 sec |
| `shift.cancelled` | Shift Service | Notifications, Analytics, Chat | 200/day | < 2 sec |
| `swipe.left` | Matching Service | Analytics | 50K/day | < 1 min |
| `swipe.right` | Matching Service | Matching, Notifications, Analytics | 30K/day | < 1 sec |
| `match.made` | Matching Service | Notifications, Chat, Analytics | 2K/day | < 1 sec |
| `match.status_changed` | Matching Service | Notifications, Analytics | 500/day | < 10 sec |
| `message.sent` | Chat Service | Notifications, Analytics | 20K/day | < 1 sec |
| `payment.processed` | Payments Service | Analytics, Notifications | 2K/day | < 5 min |

### 5.2 Message Queue Comparison

| Feature | Redis Pub/Sub | RabbitMQ | Apache Kafka |
|---------|--------------|----------|-------------|
| **Persistence** | None (fire-and-forget) | Durable queues | Durable log (configurable retention) |
| **Message Ordering** | Per-channel | Per-queue (best effort) | Per-partition (strict) |
| **Message Retention** | No replay | Ack-based, removed after ack | Configurable (days/weeks) |
| **Throughput** | ~1M msg/sec | ~50K msg/sec | ~1M msg/sec |
| **Consumer Groups** | No (all subscribers get all) | Yes (competing consumers) | Yes (consumer groups) |
| **Dead Letter Queue** | No | Yes | Yes (via DLT topics) |
| **Schema Registry** | No | No | Yes (Confluent Schema Registry) |
| **Operational Complexity** | Low | Medium | High |
| **Cost to operate** | Included in Redis infra | Moderate | Requires dedicated cluster |

### 5.3 Recommendation: Hybrid Approach

```
┌────────────────────────────────────────────────────────────────────────┐
│  Kafka (Primary Event Bus)                                            │
├────────────────────────────────────────────────────────────────────────┤
│  Purpose: Durable, replayable event log for all domain events          │
│  Retention: 14 days (hot) → 90 days (cold via tiered storage)         │
│  Partitions: 3-6 per topic (scale by event volume)                    │
│  Schema: Avro + Confluent Schema Registry (enforced)                  │
│  Topics:                                                              │
│    - domain.users                                                     │
│    - domain.shifts                                                    │
│    - domain.swipes                                                    │
│    - domain.matches                                                   │
│    - domain.messages                                                  │
│    - domain.payments                                                  │
│    - domain.notifications                                             │
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│  Redis Pub/Sub (Real-time Push Layer)                                  │
├────────────────────────────────────────────────────────────────────────┤
│  Purpose: Ultra-low-latency push to mobile clients via WebSocket       │
│  Channels: per-user: "notifications:{user_id}"                        │
│  Durability: NOT guaranteed (if Redis dies, mobile polls REST API)    │
│  Used for: Online presence, live swipe-deck updates, chat delivery    │
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│  Why not RabbitMQ?                                                     │
├────────────────────────────────────────────────────────────────────────┤
│  - Kafka's log-based model fits event sourcing perfectly              │
│  - RabbitMQ's per-queue ordering breaks under rebalancing             │
│  - We need replay capability for analytics ETL                       │
│  - Kafka's schema registry + Avro prevents data corruption            │
└────────────────────────────────────────────────────────────────────────┘
```

### 5.4 Event Schema (Avro) — Key Events

**shift.created:**
```json
{
  "type": "record",
  "name": "ShiftCreated",
  "namespace": "com.shiftmatch.events",
  "fields": [
    {"name": "event_id",         "type": "string"},
    {"name": "event_type",       "type": {"type": "enum", "symbols": ["shift.created"]}},
    {"name": "event_version",    "type": "int", "default": 1},
    {"name": "shift_id",         "type": "string"},
    {"name": "employer_id",      "type": "string"},
    {"name": "title",            "type": "string"},
    {"name": "latitude",         "type": "double"},
    {"name": "longitude",        "type": "double"},
    {"name": "geohash",          "type": "string"},
    {"name": "radius_meters",    "type": "int"},
    {"name": "start_time",       "type": {"type": "long", "logicalType": "timestamp-micros"}},
    {"name": "end_time",         "type": {"type": "long", "logicalType": "timestamp-micros"}},
    {"name": "hourly_rate",      "type": {"type": "bytes", "logicalType": "decimal", "precision": 10, "scale": 2}},
    {"name": "currency",         "type": "string"},
    {"name": "required_skills",  "type": {"type": "array", "items": "string"}},
    {"name": "timestamp",        "type": {"type": "long", "logicalType": "timestamp-micros"}}
  ]
}
```

**swipe.right:**
```json
{
  "type": "record",
  "name": "SwipeRight",
  "namespace": "com.shiftmatch.events",
  "fields": [
    {"name": "event_id",         "type": "string"},
    {"name": "event_type",       "type": {"type": "enum", "symbols": ["swipe.right"]}},
    {"name": "event_version",    "type": "int", "default": 1},
    {"name": "swipe_id",         "type": "string"},
    {"name": "worker_id",        "type": "string"},
    {"name": "shift_id",         "type": "string"},
    {"name": "employer_id",      "type": "string"},
    {"name": "swipe_timestamp",  "type": {"type": "long", "logicalType": "timestamp-micros"}},
    {"name": "worker_lat",       "type": ["null", "double"]},
    {"name": "worker_lng",       "type": ["null", "double"]},
    {"name": "app_version",      "type": ["null", "string"]},
    {"name": "device_os",        "type": ["null", "string"]}
  ]
}
```

**match.made:**
```json
{
  "type": "record",
  "name": "MatchMade",
  "namespace": "com.shiftmatch.events",
  "fields": [
    {"name": "event_id",         "type": "string"},
    {"name": "event_type",       "type": {"type": "enum", "symbols": ["match.made"]}},
    {"name": "event_version",    "type": "int", "default": 1},
    {"name": "match_id",         "type": "string"},
    {"name": "shift_id",         "type": "string"},
    {"name": "worker_id",        "type": "string"},
    {"name": "employer_id",      "type": "string"},
    {"name": "match_type",       "type": {"type": "enum", "symbols": ["mutual", "auto_approve", "employer_approve"]}},
    {"name": "match_score",      "type": "double"},
    {"name": "matched_at",       "type": {"type": "long", "logicalType": "timestamp-micros"}}
  ]
}
```

### 5.5 Event Flow Diagram

```
                    ┌──────────┐
                    │  Mobile  │
                    │  Client  │
                    └────┬─────┘
                         │ WebSocket (presence, location)
                         ▼
              ┌──────────────────────┐
              │  WebSocket Server    │──→ Redis Pub/Sub (presence broadcast)
              └──────────┬───────────┘
                         │
                         ▼
┌──────────────────────────────────────────────────────────────────────┐
│                        Kafka (Event Bus)                             │
│                                                                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌───────┐ │
│  │ users    │  │ shifts   │  │ swipes   │  │ matches  │  │ msgs  │ │
│  │ topic    │  │ topic    │  │ topic    │  │ topic    │  │ topic │ │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘  └───┬───┘ │
│       │             │             │             │             │     │
│       ▼             ▼             ▼             ▼             ▼     │
│  ┌────────┐  ┌──────────┐  ┌─────────┐  ┌──────────┐  ┌──────────┐│
│  │User    │  │Matching  │  │Match    │  │Chat      │  │Notific.  ││
│  │Svc     │  │Svc       │  │Svc      │  │Svc       │  │Svc       ││
│  └───┬────┘  └────┬─────┘  └────┬────┘  └────┬─────┘  └────┬─────┘│
│      │            │             │            │             │       │
│      └────────────┴─────────────┴────────────┴─────────────┘       │
│                                   │                                 │
│                                   ▼                                 │
│                       ┌─────────────────────┐                      │
│                       │  Kafka Connect +    │                      │
│                       │  Debezium (CDC)     │                      │
│                       └──────────┬──────────┘                      │
│                                  │                                  │
│                                  ▼                                  │
│                       ┌─────────────────────┐                      │
│                       │  S3 / Iceberg       │                      │
│                       │  (Bronze Lakehouse) │                      │
│                       └─────────────────────┘                      │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 6. Analytics Data & Warehousing

### 6.1 Key Business Metrics

| Metric | Definition | Source | Update Frequency | Business Impact |
|--------|-----------|--------|-----------------|-----------------|
| **Swipe Count** | Number of right/left swipes per day | swipes table | Real-time | User engagement health |
| **Match Rate** | matches / right_swipes (daily) | swipes + matches | Hourly | Matching algorithm effectiveness |
| **Time-to-Fill** | Time from shift.created to match.made | shifts + matches | Hourly | Platform efficiency for employers |
| **Avg Hourly Rate** | Average rate of filled shifts | shifts (filled) | Daily | Market pricing benchmark |
| **Worker Retention** | % of workers with ≥ 1 match in last 30 days | matches + users | Daily | Platform stickiness |
| **Employer Repeat Rate** | % of employers who post ≥ 2 shifts | shifts | Weekly | Employer retention |
| **Median Response Time** | Time from match.made to message.sent | matches + messages | Hourly | Chat engagement health |
| **Shift Fill Rate** | % of shifts filled within posting window | shifts | Daily | Supply-demand balance |
| **Geographic Coverage** | % of shifts with nearby (≤10 km) available workers | shifts + users | Daily | Market density |

### 6.2 Star Schema Design

```
┌─────────────────────────────────────────────────────────────────────┐
│                        FACT TABLES                                  │
├─────────────────────────────────────────────────────────────────────┤

┌─────────────────────────────────────────────────────────────────────┐
│  fact_swipes                                                        │
│                                                                     │
│  swipe_id          UUID       PK                                    │
│  date_id           INT        FK → dim_date.date_id                 │
│  time_id           INT        FK → dim_time.time_id                 │
│  worker_id         UUID       FK → dim_user.user_id                 │
│  shift_id          UUID       FK → dim_shift.shift_id               │
│  location_id       INT        FK → dim_location.location_id         │
│  direction         ENUM('left','right')                             │
│  swipe_timestamp   TIMESTAMP                                        │
│  app_version       VARCHAR(20)                                      │
│  device_os         VARCHAR(20)                                      │
│  ingested_at       TIMESTAMP                                        │
│                                                                     │
│  PARTITION: date_id (monthly)                                       │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│  fact_matches                                                       │
│                                                                     │
│  match_id          UUID       PK                                    │
│  date_id           INT        FK → dim_date.date_id                 │
│  time_id           INT        FK → dim_time.time_id                 │
│  shift_id          UUID       FK → dim_shift.shift_id               │
│  worker_id         UUID       FK → dim_user.user_id                 │
│  employer_id       UUID       FK → dim_user.user_id                 │
│  location_id       INT        FK → dim_location.location_id         │
│  match_type        ENUM('mutual','auto','employer')                 │
│  match_score       DECIMAL(5,2)                                     │
│  time_to_match_sec INT        ← shift.created → match.made         │
│  status            VARCHAR(20)                                      │
│  matched_at        TIMESTAMP                                        │
│  responded_at      TIMESTAMP                                        │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│  fact_shifts_filled                                                 │
│                                                                     │
│  shift_id          UUID       PK                                    │
│  date_id           INT        FK → dim_date.date_id                 │
│  time_id           INT        FK → dim_time.time_id                 │
│  employer_id       UUID       FK → dim_user.user_id                 │
│  worker_id         UUID       FK → dim_user.user_id                 │
│  location_id       INT        FK → dim_location.location_id         │
│  hourly_rate       DECIMAL(10,2)                                    │
│  currency          VARCHAR(3)                                       │
│  shift_duration_hr DECIMAL(5,2)                                     │
│  total_payout      DECIMAL(10,2)  ← hourly_rate × duration          │
│  time_to_fill_sec  INT          ← shift.created → shift.filled     │
│  filled_at         TIMESTAMP                                        │
│  status            VARCHAR(20)                                      │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│  fact_messages                                                      │
│                                                                     │
│  message_id        UUID       PK                                    │
│  date_id           INT        FK → dim_date.date_id                 │
│  time_id           INT        FK → dim_time.time_id                 │
│  match_id          UUID       FK → dim_match.match_id               │
│  sender_id         UUID       FK → dim_user.user_id                 │
│  recipient_id      UUID       FK → dim_user.user_id                 │
│  message_type      ENUM('text','image','system','offer')             │
│  response_time_sec INT        ← time from prev message             │
│  sent_at           TIMESTAMP                                        │
│  read_at           TIMESTAMP                                        │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│                        DIMENSION TABLES                             │
├─────────────────────────────────────────────────────────────────────┤

┌─────────────────────────────────────────────────────────────────────┐
│  dim_user (SCD Type 2)                                              │
│                                                                     │
│  user_key           INT          PK (surrogate)                     │
│  user_id            UUID         business key                       │
│  role               VARCHAR(20)                                     │
│  email              VARCHAR(255)                                    │
│  full_name          VARCHAR(150)                                    │
│  skills             TEXT[]                                          │
│  certifications     TEXT[]                                          │
│  avg_rating         DECIMAL(2,1)  ← from reviews                   │
│  total_shifts_completed INT                                         │
│  registration_date  DATE                                             │
│  effective_date     DATE         ← SCD start                        │
│  expiry_date        DATE         ← SCD end (null = current)         │
│  is_current         BOOLEAN      ← current version flag             │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│  dim_shift (SCD Type 1)                                             │
│                                                                     │
│  shift_key          INT          PK (surrogate)                     │
│  shift_id           UUID         business key                       │
│  title              VARCHAR(200)                                    │
│  employer_id        UUID                                             │
│  start_time         TIMESTAMP                                       │
│  end_time           TIMESTAMP                                       │
│  duration_hours     DECIMAL(5,2)                                    │
│  hourly_rate        DECIMAL(10,2)                                   │
│  required_skills    TEXT[]                                          │
│  status             VARCHAR(20)                                     │
│  created_at         TIMESTAMP                                       │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│  dim_date                                                           │
│                                                                     │
│  date_id            INT          PK (YYYYMMDD format)               │
│  date               DATE                                            │
│  day                SMALLINT                                        │
│  month              SMALLINT                                        │
│  quarter            SMALLINT                                        │
│  year               SMALLINT                                        │
│  day_of_week        SMALLINT     0=Sun .. 6=Sat                     │
│  is_weekend         BOOLEAN                                         │
│  is_holiday         BOOLEAN      ← import holiday calendar          │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│  dim_time                                                           │
│                                                                     │
│  time_id            INT          PK (HHMMSS format)                 │
│  hour               SMALLINT                                        │
│  minute             SMALLINT                                        │
│  second             SMALLINT                                        │
│  hour_bucket        VARCHAR(20)  ← "morning", "afternoon", etc.    │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│  dim_location                                                       │
│                                                                     │
│  location_id        INT          PK                                 │
│  latitude           NUMERIC(10,7)                                    │
│  longitude          NUMERIC(10,7)                                    │
│  geohash_precise    VARCHAR(12)  ← fine granularity                │
│  geohash_5          VARCHAR(5)   ← ~5km grid                       │
│  geohash_4          VARCHAR(4)   ← ~20km grid                      │
│  city               VARCHAR(100) ← reverse-geocoded                │
│  region             VARCHAR(100)                                    │
│  country            VARCHAR(100)                                    │
│  postal_code        VARCHAR(20)                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### 6.3 Aggregate Tables (Gold Layer)

```sql
-- Daily platform health summary
CREATE TABLE agg_daily_platform_metrics (
    date_id             INT REFERENCES dim_date(date_id),
    total_swipes        INT,
    right_swipes        INT,
    left_swipes         INT,
    match_rate          DECIMAL(5,4),   -- matches / right_swipes
    total_matches       INT,
    shifts_posted       INT,
    shifts_filled       INT,
    fill_rate           DECIMAL(5,4),
    avg_time_to_fill_min DECIMAL(10,2),
    avg_hourly_rate     DECIMAL(10,2),
    active_workers      INT,             -- workers with ≥1 swipe
    active_employers    INT,             -- employers with ≥1 open shift
    total_chat_messages INT,
    median_response_sec INT,
    PRIMARY KEY (date_id)
);

-- Worker retention cohort
CREATE TABLE agg_worker_retention_cohort (
    cohort_month        DATE,            -- worker registration month
    month_since_reg     SMALLINT,        -- 0 = registration month
    active_workers      INT,             -- ≥1 swipe this month
    matched_workers     INT,             -- ≥1 match this month
    retention_rate      DECIMAL(5,4),    -- matched / total in cohort
    PRIMARY KEY (cohort_month, month_since_reg)
);
```

### 6.4 ETL Strategy

| Pipeline | Source | Target | Frequency | Method |
|----------|--------|--------|-----------|--------|
| **swipes → fact_swipes** | swipes table (CDC) | fact_swipes | Every 15 min | Kafka Connect (Debezium) → Spark streaming |
| **shifts → dim_shift** | shifts table (CDC) | dim_shift | Every 15 min | Kafka Connect → dbt incremental |
| **users → dim_user** | users table (CDC) | dim_user (SCD2) | Hourly | dbt snapshot |
| **matches → fact_matches** | matches table (CDC) | fact_matches | Every 15 min | Kafka Connect → Spark streaming |
| **messages → fact_messages** | messages table (CDC) | fact_messages | Hourly | Spark batch |
| **agg_daily_metrics** | fact_* + dim_* | agg_daily_metrics | Daily (02:00 UTC) | dbt daily run |
| **agg_retention_cohort** | fact_matches + dim_user | agg_retention_cohort | Daily (03:00 UTC) | dbt daily run |
| **location enrichment** | fact_swipes (lat/lng) | dim_location | Batch (daily) | Reverse geocoding via AWS Location/Google Maps API |

### 6.5 ETL Pipeline Pattern (Bronze → Silver → Gold)

```
┌──────────────────────────────────────────────────────────────────────────┐
│  BRONZE (Raw Events)                                                     │
│  S3: s3://shiftmatch-bronze/event_type=swipe.right/dt=2026-05-19/*.json │
│                                                                          │
│  Schema: Event JSON as-is + _metadata columns                            │
│  Retention: 90 days (then Glacier)                                       │
├──────────────────────────────────────────────────────────────────────────┤
│                           ▼ Spark Structured Streaming                    │
├──────────────────────────────────────────────────────────────────────────┤
│  SILVER (Cleansed & Conformed)                                           │
│  Iceberg: s3://shiftmatch-silver/silver_swipes                           │
│                                                                          │
│  Transformations applied:                                                │
│    - De-duplicate by swipe_id (take latest by event_timestamp)           │
│    - Validate geohash consistency (lat/lng → geohash cross-check)        │
│    - Null handle: reject rows with null worker_id or shift_id            │
│    - Enrich: join employer_id from shift lookup                          │
│    - Add audit columns: _validated_at, _quality_score                   │
│                                                                          │
│  Partition: dt (YYYY-MM-DD)                                              │
│  Z-order: (worker_id, shift_id)                                          │
├──────────────────────────────────────────────────────────────────────────┤
│                           ▼ dbt transformations                          │
├──────────────────────────────────────────────────────────────────────────┤
│  GOLD (Business Metrics)                                                 │
│  PostgreSQL: analytics.fact_swipes                                       │
│                                                                          │
│  dbt models:                                                             │
│    - stg_swipes.sql: casts, renames, validates                           │
│    - fact_swipes.sql: joins dims, inserts into fact table                │
│    - agg_daily_platform_metrics.sql: materialized view                   │
│                                                                          │
│  Data quality checks:                                                    │
│    - not_null on all FK columns                                          │
│    - referential integrity to dim tables                                 │
│    - swipe_timestamp >= today - 1 day (freshness)                       │
│    - row_count_diff < 5% from previous run                               │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## 7. Data Quality & Monitoring

### 7.1 Data Quality Framework

```
┌──────────────────────────────────────────────────────────────────────┐
│  Quality Check               │ Bronze │ Silver │ Gold │ Critical?  │
├──────────────────────────────────────────────────────────────────────┤
│  Not-null on primary keys    │   ✓    │   ✓    │   ✓   │   YES     │
│  Not-null on foreign keys    │   —    │   ✓    │   ✓   │   YES     │
│  Valid enum values           │   —    │   ✓    │   ✓   │   YES     │
│  Referential integrity       │   —    │   ✓    │   ✓   │   YES     │
│  Timestamp chronological     │   —    │   ✓    │   ✓   │   Medium  │
│  Geohash matches lat/lng     │   —    │   ✓    │   ✓   │   Medium  │
│  No duplicate primary keys   │   —    │   ✓    │   ✓   │   YES     │
│  No late-arriving data >1h   │   —    │   ✓    │   ✓   │   Low     │
│  Row count within range      │   —    │   ✓    │   ✓   │   Medium  │
│  Rate limits not exceeded    │   —    │   —    │   ✓   │   Medium  │
└──────────────────────────────────────────────────────────────────────┘
```

### 7.2 Anomaly Detection Rules

| Anomaly | Detection Method | Action |
|---------|-----------------|--------|
| **Swipe burst** (>3σ from 7-day rolling avg) | Prometheus + custom exporter querying PostgreSQL | Alert: possible bot/swipe-farming; rate-limit worker; flag for review |
| **Match rate drop** (>20% drop vs same day last week) | Grafana dashboard alert on agg_daily_metrics.match_rate | Alert matching team: investigate algorithm or notification delivery |
| **Time-to-fill spike** (>2σ above 30-day avg) | dbt test on fact_shifts_filled.time_to_fill_sec | Alert operations: check if shift creation pipeline is backlogged |
| **Geographic cold spot** (shifts posted with zero nearby workers) | Scheduled query: join shifts with dim_location + worker geo | Alert growth team: low supply in area; target marketing |
| **Hourly rate outlier** (>2σ from market average for same skill set) | Rolling z-score analysis on fact_shifts_filled.hourly_rate | Flag shift for employer: rate may be non-competitive |
| **Chat inactivity after match** (no message within 4h of match.made) | Scheduled query on fact_messages | Trigger nudge notification to either party |
| **Duplicate events** (same event_id processed twice) | Kafka consumer idempotency check + _metadata dedup_hash | Log warning; skip duplicate; alert if rate >0.1% |

### 7.3 Data Validation at Ingestion Layer

```python
# Validation rules applied at the API Gateway / Service Layer before Kafka

VALIDATION_RULES = {
    "swipe.right": {
        "required_fields": ["worker_id", "shift_id", "direction"],
        "field_constraints": {
            "worker_id": {"type": "uuid", "exists_in_db": "users"},
            "shift_id": {"type": "uuid", "exists_in_db": "shifts", "shift_status_in": ["open"]},
            "direction": {"type": "enum", "values": ["left", "right"]},
        },
        "cross_field_checks": [
            # Worker cannot swipe on own shift
            {"rule": "worker_id != shift.employer_id", "error": "Cannot swipe on own shift"},
            # Worker cannot swipe twice (right) on same shift
            {"rule": "no_duplicate_right_swipe(worker_id, shift_id)", "error": "Already swiped right"},
        ],
        "rate_limits": [
            {"window": "1 minute", "max_swipes": 30, "code": "SWIPE_RATE_LIMIT"},
        ]
    },
    "shift.created": {
        "required_fields": ["employer_id", "title", "latitude", "longitude", "start_time", "end_time", "hourly_rate"],
        "field_constraints": {
            "hourly_rate": {"type": "numeric", "min": 0, "max": 9999},
            "start_time": {"type": "timestamp", "future_only": True},
            "end_time": {"type": "timestamp", "after_field": "start_time"},
            "latitude": {"type": "numeric", "min": -90, "max": 90},
            "longitude": {"type": "numeric", "min": -180, "max": 180},
        },
        "cross_field_checks": [
            {"rule": "end_time > start_time", "error": "End time must be after start time"},
            {"rule": "end_time - start_time <= 24 hours", "error": "Shift cannot exceed 24 hours"},
        ],
        "rate_limits": [
            {"window": "1 day", "max_shifts": 50, "code": "SHIFT_POST_LIMIT"},
        ]
    }
}
```

### 7.4 Monitoring Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                   Application Layer                           │   │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐           │   │
│  │  │ API     │ │ Matching │ │ Chat    │ │ Notif.  │           │   │
│  │  │ Metrics │ │ Metrics  │ │ Metrics │ │ Metrics │           │   │
│  │  └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘           │   │
│  │       │            │           │           │                  │   │
│  │       ▼            ▼           ▼           ▼                  │   │
│  │       ┌──────────────────────────────────────┐               │   │
│  │       │         Prometheus (Scrape)           │               │   │
│  │       └──────────────────┬───────────────────┘               │   │
│  └──────────────────────────┼───────────────────────────────────┘   │
│                             │                                        │
│  ┌──────────────────────────┼───────────────────────────────────┐   │
│  │            Data Layer    │                                   │   │
│  │  ┌───────────────────────┴──────────────────────────┐       │   │
│  │  │              PostgreSQL Exporter                  │       │   │
│  │  │  (pg_stat_monitor, custom DQ metrics queries)     │       │   │
│  │  └───────────────────────┬──────────────────────────┘       │   │
│  │                          │                                    │   │
│  │  ┌───────────────────────┴──────────────────────────┐       │   │
│  │  │              Kafka Exporter                       │       │   │
│  │  │  (consumer lag, throughput, event age)            │       │   │
│  │  └───────────────────────┬──────────────────────────┘       │   │
│  │                          │                                    │   │
│  │  ┌───────────────────────┴──────────────────────────┐       │   │
│  │  │              Redis Exporter                       │       │   │
│  │  │  (hit rate, queue depth, sorted set size)         │       │   │
│  │  └───────────────────────┬──────────────────────────┘       │   │
│  └──────────────────────────┼───────────────────────────────────┘   │
│                             │                                        │
│                             ▼                                        │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                     Grafana                                   │   │
│  │                                                               │   │
│  │  Dashboards:                                                  │   │
│  │    • Pipeline Health (throughput, lag, error rate)           │   │
│  │    • Data Quality Dashboard (% pass, freshness, coverage)     │   │
│  │    • Platform Metrics (swipes, matches, fills, retentions)    │   │
│  │    • Business Dashboard (MRR, worker acquisition, fill rate)  │   │
│  │    • Anomaly Dashboard (active alerts, trend deviations)      │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                  Alerting Rules                               │   │
│  │                                                               │   │
│  │  P0 (Page within 5 min):                                      │   │
│  │    • Pipelines: Kafka consumer lag > 10,000                   │   │
│  │    • Quality: null FK rate > 5% on critical tables            │   │
│  │    • Business: match rate drops below 50% of 7-day avg        │   │
│  │                                                               │   │
│  │  P1 (Page within 15 min):                                     │   │
│  │    • Pipelines: Bronze ingestion latency > 5 min              │   │
│  │    • Quality: duplicate event rate > 0.5%                     │   │
│  │    • Data freshness: gold layer > 1h stale                    │   │
│  │                                                               │   │
│  │  P2 (Slack notification, next business day):                  │   │
│  │    • Data quality score < 99.9% on any gold table            │   │
│  │    • Schema drift detected and auto-accommodated              │   │
│  │    • Unexplained 2x+ cost increase on any pipeline            │   │
│  └──────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────┘
```

### 7.5 Prometheus Metrics to Export

```yaml
# Custom metrics every service should export

# Pipeline Metrics
shiftmatch_pipeline_events_total{event_type, status}     # Counter: events ingested
shiftmatch_pipeline_processing_seconds{event_type}        # Histogram: processing latency
shiftmatch_pipeline_consumer_lag{consumer_group, topic}   # Gauge: Kafka consumer lag
shiftmatch_pipeline_errors_total{event_type, error_code}  # Counter: pipeline errors

# Data Quality Metrics
shiftmatch_dq_null_rate{table, column}                    # Gauge: % null values
shiftmatch_dq_duplicate_rate{table}                       # Gauge: % duplicate rows
shiftmatch_dq_freshness_seconds{table}                    # Gauge: time since last update
shiftmatch_dq_schema_version{table}                      # Gauge: current schema version
shiftmatch_dq_validation_pass_rate{table, check_name}    # Gauge: % of rows passing check

# Business Metrics (from gold layer)
shiftmatch_business_daily_swipes{date}                    # Gauge
shiftmatch_business_match_rate{date}                      # Gauge
shiftmatch_business_avg_time_to_fill_min{date}            # Gauge
shiftmatch_business_active_workers{date}                  # Gauge
shiftmatch_business_shift_fill_rate{date}                 # Gauge
```

### 7.6 Service Level Objectives (SLOs)

| Metric | Target | Measurement | Window |
|--------|--------|-------------|--------|
| Pipeline SLA adherence | ≥ 99.5% | % of scheduled runs completing on time | 30 days |
| Gold layer freshness | ≤ 15 min | Time from event → fact table insertion | p99 |
| Bronze ingestion latency | ≤ 30 sec | Time from event → S3/Iceberg | p99 |
| Data quality pass rate | ≥ 99.9% | % of quality checks passing on gold | Daily |
| Anomaly detection coverage | 100% of critical checks | Checks defined vs checks monitored | Weekly |
| MTTR for pipeline failures | < 30 min | Time from alert → recovery | Rolling 7 days |
| Silent failure rate | 0 | Failures undetected by monitoring | Measured monthly |
| Schema drift detection | < 5 min | Time from source change → alert | p99 |

---

## 8. Appendix: Event Schemas

### 8.1 Complete Event Catalog (Avro)

**user.registered:**
```json
{
  "name": "UserRegistered",
  "fields": [
    {"name": "event_id", "type": "string"},
    {"name": "event_type", "type": {"type": "enum", "symbols": ["user.registered"]}},
    {"name": "event_version", "type": "int", "default": 1},
    {"name": "user_id", "type": "string"},
    {"name": "role", "type": {"type": "enum", "symbols": ["worker", "employer"]}},
    {"name": "email", "type": "string"},
    {"name": "full_name", "type": "string"},
    {"name": "referral_source", "type": ["null", "string"]},
    {"name": "timestamp", "type": {"type": "long", "logicalType": "timestamp-micros"}}
  ]
}
```

**worker.location_updated:**
```json
{
  "name": "WorkerLocationUpdated",
  "fields": [
    {"name": "event_id", "type": "string"},
    {"name": "event_type", "type": {"type": "enum", "symbols": ["worker.location_updated"]}},
    {"name": "event_version", "type": "int", "default": 1},
    {"name": "worker_id", "type": "string"},
    {"name": "latitude", "type": "double"},
    {"name": "longitude", "type": "double"},
    {"name": "geohash", "type": "string"},
    {"name": "accuracy_meters", "type": ["null", "float"]},
    {"name": "timestamp", "type": {"type": "long", "logicalType": "timestamp-micros"}}
  ]
}
```

**message.sent:**
```json
{
  "name": "MessageSent",
  "fields": [
    {"name": "event_id", "type": "string"},
    {"name": "event_type", "type": {"type": "enum", "symbols": ["message.sent"]}},
    {"name": "event_version", "type": "int", "default": 1},
    {"name": "message_id", "type": "string"},
    {"name": "match_id", "type": "string"},
    {"name": "sender_id", "type": "string"},
    {"name": "recipient_id", "type": "string"},
    {"name": "message_type", "type": {"type": "enum", "symbols": ["text", "image", "system", "offer"]}},
    {"name": "content_preview", "type": "string"},  // first 100 chars for analytics
    {"name": "sent_at", "type": {"type": "long", "logicalType": "timestamp-micros"}}
  ]
}
```

### 8.2 Database ERD (Mermaid)

```mermaid
erDiagram
    USERS ||--o{ SHIFTS : "posts as employer"
    USERS ||--o{ SWIPES : "swipes as worker"
    USERS ||--o{ MATCHES : "matched as worker"
    USERS ||--o{ MATCHES : "matched as employer"
    USERS ||--o{ MESSAGES : "sends"
    USERS ||--o{ WORKER_AVAILABILITY : "sets schedule"
    
    SHIFTS ||--o{ SWIPES : "receives swipes"
    SHIFTS ||--o{ MATCHES : "has matches"
    
    MATCHES ||--o{ MESSAGES : "contains"
    
    SWIPES |o--o| MATCHES : "triggers"

    USERS {
        uuid user_id PK
        enum role
        string email
        string full_name
        jsonb profile_data
        string geohash
        enum status
        timestamp created_at
    }
    
    SHIFTS {
        uuid shift_id PK
        uuid employer_id FK
        string title
        numeric latitude
        numeric longitude
        string geohash
        timestamp start_time
        timestamp end_time
        numeric hourly_rate
        enum status
    }
    
    SWIPES {
        uuid swipe_id PK
        uuid worker_id FK
        uuid shift_id FK
        enum direction
        timestamp swipe_timestamp
    }
    
    MATCHES {
        uuid match_id PK
        uuid shift_id FK
        uuid worker_id FK
        uuid employer_id FK
        enum status
        timestamp matched_at
        numeric match_score
    }
    
    MESSAGES {
        uuid message_id PK
        uuid match_id FK
        uuid sender_id FK
        text content
        enum message_type
        timestamp sent_at
    }
```

---

## 9. Key Design Decisions & Rationale (ADR Summary)

| ID | Decision | Rationale | Alternatives Considered |
|----|----------|-----------|------------------------|
| ADR-001 | PostgreSQL as primary store | ACID, mature ORM ecosystem, JSONB for flexible fields | MongoDB (rejected: weak joins, eventual consistency) |
| ADR-002 | Kafka over RabbitMQ for event bus | Replay capability, strict partitioning, schema registry | RabbitMQ (rejected: no replay, complex ordering at scale) |
| ADR-003 | Iceberg on S3 for lakehouse | Open format, ACID on object store, cross-engine compatibility | Delta Lake (rejected: vendor lock-in to Spark), Hudi (less mature for Spark) |
| ADR-004 | dbt for Gold transformations | Version-controlled SQL, contract enforcement, lineage | Custom Spark jobs (rejected: higher maintenance, less testable) |
| ADR-005 | CDC via Debezium for Bronze ingestion | Minimal source DB impact, captures deletes/updates, schema evolution | Application-level dual-write (rejected: consistency risk, perf impact) |
| ADR-006 | Redis Sorted Sets for match scoring | Sub-millisecond geo-queries, atomic score updates, TTL-based eviction | PostgreSQL geospatial indexes (rejected: 10-100x slower for real-time) |
| ADR-007 | Star schema for analytics (not OBT) | Tool-agnostic (works with any BI tool), easier to maintain, well-understood by analysts | One Big Table (rejected: query flexibility, storage bloat for sparse dimensions) |
| ADR-008 | SCD Type 2 for dim_user | Track worker skill/cert changes over time for retention analysis | SCD Type 1 (rejected: lose historical state for cohort analysis) |

---

*End of Data Architecture Document — ShiftMatch V3*
