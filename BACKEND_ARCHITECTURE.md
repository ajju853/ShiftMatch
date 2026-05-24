# ShiftMatch V3 — Backend Architecture

> **Author:** Backend Architect  
> **Version:** 3.0  
> **Status:** Architecture Specification  
> **Last Updated:** 2026-05-19

---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [Tech Stack](#2-tech-stack)
3. [Project Structure](#3-project-structure)
4. [Data Models & Database Schema](#4-data-models--database-schema)
5. [API Route Design](#5-api-route-design)
6. [Authentication & Authorization](#6-authentication--authorization)
7. [WebSocket Event Bus](#7-websocket-event-bus)
8. [Error Handling Strategy](#8-error-handling-strategy)
9. [Rate Limiting & Security](#9-rate-limiting--security)
10. [Caching Strategy](#10-caching-strategy)
11. [File Storage](#11-file-storage)
12. [Scaling Considerations](#12-scaling-considerations)
13. [Deployment Pipeline](#13-deployment-pipeline)
14. [Monitoring & Observability](#14-monitoring--observability)

---

## 1. System Overview

### Architecture Pattern
**Hybrid — Microservices with API Gateway + Monolith Core**

```
                    ┌──────────────────┐
                    │  Mobile Client    │
                    │  (React Native)   │
                    └────────┬─────────┘
                             │ HTTPS + WSS
                             ▼
                    ┌──────────────────┐
                    │   API Gateway     │
                    │  (Kong / NGINX)   │
                    └──┬────┬────┬──────┘
                       │    │    │
              ┌────────┘    │    └──────────┐
              ▼             ▼               ▼
      ┌─────────────┐ ┌──────────┐ ┌──────────────┐
      │  Auth        │ │  Shift   │ │  Message      │
      │  Service     │ │  Service │ │  Service      │
      └──────┬───────┘ └────┬─────┘ └──────┬───────┘
             │              │               │
             ▼              ▼               ▼
      ┌─────────────────────────────────────────┐
      │           PostgreSQL (Primary)           │
      │   + Redis (Cache / Session / Queue)      │
      └─────────────────────────────────────────┘
```

### Communication Patterns
| Pattern | Protocol | Use Case |
|---------|----------|----------|
| Request-Response | REST (HTTPS) | CRUD operations, auth |
| Real-time Bidirectional | WebSocket (Socket.IO) | Live shift updates, messaging, typing indicators |
| Event-driven | Redis Pub/Sub + BullMQ | Async processing (notifications, shift matching) |

### Why This Split
- **Auth Service** — handles OTP, token management; can scale independently under auth storms
- **Shift Service** — core matching logic; read-heavy with geo-queries; benefits from read replicas
- **Message Service** — real-time chat; stateful connections; can be scaled with sticky sessions or external Redis adapter

---

## 2. Tech Stack

### Primary Technologies

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| **Runtime** | Node.js 22 LTS | Event-driven, non-blocking I/O, massive ecosystem |
| **Framework** | **NestJS** (recommended) | Opinionated, decorator-based, built-in WebSocket gateway, guards, interceptors, OpenAPI integration |
| **Alternative** | Fastify | Faster raw throughput, better plugin system, native TypeScript support — if NestJS feels too heavy |
| **Database** | PostgreSQL 16 | ACID compliance, JSONB for flexible profiles, PostGIS for geo-queries |
| **ORM** | **Drizzle ORM** | SQL-like syntax, zero-abstraction, best-in-class performance, excellent PostGIS support |
| **Cache / Queue** | Redis 7 + BullMQ | OTP TTL, rate limiting, session store, job queues for async processing |
| **Validation** | Zod | Runtime type safety, inferred TypeScript types, schema sharing |
| **Auth** | JWT (access) + JWT (refresh rotation) | Stateless auth, OTP-based flow |
| **SMS** | Twilio | Reliable, global reach, WhatsApp fallback |
| **File Storage** | Cloudflare R2 | S3-compatible, zero egress fees, global edge |
| **Real-time** | Socket.IO 4 | Auto-reconnect, room-based, Redis adapter for horizontal scaling |

### Dependency Summary (package.json groupings)

```jsonc
// Core
{
  "@nestjs/core": "^11.0",
  "@nestjs/platform-express": "^11.0",
  "@nestjs/platform-socket.io": "^11.0",
  "@nestjs/websockets": "^11.0",
  "reflect-metadata": "^0.2",
  "rxjs": "^7.8"
}

// Database
{
  "drizzle-orm": "^0.38",
  "drizzle-kit": "^0.30",
  "postgres": "^3.4",
  "pg": "^8.13"
}

// Auth & Security
{
  "@nestjs/jwt": "^11.0",
  "@nestjs/passport": "^11.0",
  "passport": "^0.7",
  "passport-jwt": "^5.0",
  "bcrypt": "^5.1",
  "helmet": "^8.0",
  "express-rate-limit": "^7.5"
}

// Cache & Queue
{
  "@nestjs/bullmq": "^11.0",
  "bullmq": "^5.34",
  "ioredis": "^5.4"
}

// Validation
{
  "zod": "^3.24",
  "nestjs-zod": "^4.2"
}

// Real-time
{
  "socket.io": "^4.8",
  "@socket.io/redis-adapter": "^8.3"
}

// SMS
{
  "twilio": "^5.4"
}

// File Upload
{
  "multer": "^1.4",
  "@aws-sdk/client-s3": "^3.750"
}

// Monitoring
{
  "@nestjs/cls": "^5.0",
  "winston": "^3.17",
  "express-mongo-sanitize": "^2.2"
}
```

---

## 3. Project Structure

```
shiftmatch-api/
├── apps/
│   ├── api-gateway/            # Kong config / NGINX reverse proxy
│   │   └── kong.yml
│   ├── auth-service/           # OTP, JWT, user CRUD
│   │   ├── src/
│   │   │   ├── auth/
│   │   │   ├── otp/
│   │   │   ├── users/
│   │   │   └── common/
│   │   ├── prisma/             # (if using Prisma) — but we use Drizzle
│   │   ├── drizzle/
│   │   │   ├── schema.ts
│   │   │   ├── migrations/
│   │   │   └── seed.ts
│   │   ├── test/
│   │   └── package.json
│   ├── shift-service/
│   │   ├── src/
│   │   │   ├── shifts/
│   │   │   ├── swipes/
│   │   │   ├── matches/
│   │   │   ├── search/
│   │   │   └── common/
│   │   ├── drizzle/
│   │   ├── test/
│   │   └── package.json
│   └── message-service/
│       ├── src/
│       │   ├── chat/
│       │   ├── websocket/
│       │   └── common/
│       ├── drizzle/
│       ├── test/
│       └── package.json
├── packages/
│   ├── shared-types/           # Zod schemas + TypeScript types shared across services
│   │   ├── src/
│   │   │   ├── auth.schema.ts
│   │   │   ├── shift.schema.ts
│   │   │   ├── user.schema.ts
│   │   │   ├── message.schema.ts
│   │   │   └── common.ts
│   │   └── package.json
│   └── error-codes/            # Shared enum of error codes
│       ├── src/
│       │   └── index.ts
│       └── package.json
├── docker-compose.yml
├── docker-compose.prod.yml
├── .env.example
├── .eslintrc.js
├── .prettierrc
├── tsconfig.base.json
└── README.md
```

---

## 4. Data Models & Database Schema

### 4.1 Entity Relationship Diagram (Textual)

```
users 1──N worker_profiles
users 1──N employer_profiles
users 1──N shifts (as employer)
shifts 1──N swipes
swipes N──N users (through matches)
matches 1──N messages
workers N──N skills (through worker_skills)
shifts N──N skills (through shift_skills)
```

### 4.2 Core Tables

#### `users`

```sql
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone           VARCHAR(20) UNIQUE NOT NULL,
    role            VARCHAR(10) NOT NULL CHECK (role IN ('worker', 'employer')),
    name            VARCHAR(255),
    email           VARCHAR(255),
    email_verified  BOOLEAN DEFAULT false,
    avatar_key      VARCHAR(255),           -- S3/R2 object key
    avatar_url      TEXT,                    -- CDN URL (computed)
    device_token    TEXT,                    -- FCM/APNs push token
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ             -- soft delete
);

-- Indexes
CREATE UNIQUE INDEX idx_users_phone ON users(phone) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_role ON users(role) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_created_at ON users(created_at);
```

#### `otp_codes`

```sql
CREATE TABLE otp_codes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone           VARCHAR(20) NOT NULL,
    code            VARCHAR(6) NOT NULL,
    attempts        SMALLINT DEFAULT 0,
    verified_at     TIMESTAMPTZ,
    expires_at      TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_otp_phone ON otp_codes(phone, created_at DESC);
-- TTL cleanup via pg_cron or application-level sweep
```

#### `refresh_tokens`

```sql
CREATE TABLE refresh_tokens (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash      VARCHAR(255) NOT NULL,   -- sha256 hash of refresh token
    family          UUID NOT NULL,            -- token family for rotation detection
    is_revoked      BOOLEAN DEFAULT false,
    expires_at      TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_refresh_user ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_token_hash ON refresh_tokens(token_hash);
CREATE INDEX idx_refresh_family ON refresh_tokens(family);
```

#### `worker_profiles`

```sql
CREATE TABLE worker_profiles (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    hourly_rate     DECIMAL(10,2) CHECK (hourly_rate >= 0),
    max_distance    DECIMAL(8,2) DEFAULT 25.00,  -- in km
    bio             TEXT,
    experience      SMALLINT,                      -- years
    rating          DECIMAL(3,2) DEFAULT 0 CHECK (rating >= 0 AND rating <= 5),
    review_count    INTEGER DEFAULT 0,
    is_available    BOOLEAN DEFAULT true,
    location_lat    DECIMAL(10,7),                 -- current home location
    location_lng    DECIMAL(10,7),
    location_geo    GEOGRAPHY(Point, 4326)         -- PostGIS for geo queries
);

CREATE INDEX idx_worker_rating ON worker_profiles(rating DESC);
CREATE INDEX idx_worker_available ON worker_profiles(is_available) WHERE is_available = true;
CREATE INDEX idx_worker_geo ON worker_profiles USING GIST(location_geo);
```

#### `employer_profiles`

```sql
CREATE TABLE employer_profiles (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company_name    VARCHAR(255) NOT NULL,
    industry        VARCHAR(100),
    description     TEXT,
    logo_key        VARCHAR(255),
    logo_url        TEXT,
    rating          DECIMAL(3,2) DEFAULT 0 CHECK (rating >= 0 AND rating <= 5),
    review_count    INTEGER DEFAULT 0,
    location_lat    DECIMAL(10,7),
    location_lng    DECIMAL(10,7),
    location_geo    GEOGRAPHY(Point, 4326)
);

CREATE INDEX idx_employer_geo ON employer_profiles USING GIST(location_geo);
```

#### `skills`

```sql
CREATE TABLE skills (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(100) UNIQUE NOT NULL,
    category        VARCHAR(100),
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_skills_name ON skills(name);
```

#### `worker_skills`

```sql
CREATE TABLE worker_skills (
    worker_id       UUID NOT NULL REFERENCES worker_profiles(id) ON DELETE CASCADE,
    skill_id        UUID NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
    PRIMARY KEY (worker_id, skill_id)
);
```

#### `shifts`

```sql
CREATE TABLE shifts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employer_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title           VARCHAR(255) NOT NULL,
    description     TEXT,
    hourly_rate     DECIMAL(10,2) NOT NULL CHECK (hourly_rate >= 0),
    date            DATE NOT NULL,
    start_time      TIME NOT NULL,
    end_time        TIME NOT NULL,
    location_name   VARCHAR(255),
    location_lat    DECIMAL(10,7),
    location_lng    DECIMAL(10,7),
    location_geo    GEOGRAPHY(Point, 4326),
    status          VARCHAR(20) DEFAULT 'open' CHECK (status IN ('open','applied','filled','cancelled','completed')),
    filled_by       UUID REFERENCES users(id),       -- worker who matched
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_shifts_status ON shifts(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_shifts_employer ON shifts(employer_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_shifts_date ON shifts(date) WHERE deleted_at IS NULL;
CREATE INDEX idx_shifts_rate ON shifts(hourly_rate) WHERE status = 'open';
CREATE INDEX idx_shifts_geo ON shifts USING GIST(location_geo) WHERE status = 'open';
```

#### `shift_skills`

```sql
CREATE TABLE shift_skills (
    shift_id        UUID NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
    skill_id        UUID NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
    PRIMARY KEY (shift_id, skill_id)
);
```

#### `swipes`

```sql
CREATE TABLE swipes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    worker_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    shift_id        UUID NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
    direction       VARCHAR(10) NOT NULL CHECK (direction IN ('left', 'right')),
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    -- Prevent duplicate swipes
    UNIQUE (worker_id, shift_id)
);

CREATE INDEX idx_swipes_worker ON swipes(worker_id, created_at DESC);
CREATE INDEX idx_swipes_shift ON swipes(shift_id, direction);
```

#### `matches`

```sql
CREATE TABLE matches (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shift_id        UUID NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
    worker_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    employer_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status          VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','confirmed','completed','cancelled')),
    matched_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (shift_id, worker_id)
);

CREATE INDEX idx_matches_worker ON matches(worker_id);
CREATE INDEX idx_matches_employer ON matches(employer_id);
CREATE INDEX idx_matches_status ON matches(status);
```

#### `messages`

```sql
CREATE TABLE messages (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id        UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    sender_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content         TEXT NOT NULL,
    read_at         TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_messages_match ON messages(match_id, created_at ASC);
```

### 4.3 Redis Data Structures

| Key Pattern | Type | Purpose | TTL |
|---|---|---|---|
| `otp:{phone}` | String (hashed) | Rate-limit OTP requests per phone | 60s |
| `otp:code:{phone}` | String | Active OTP code + attempts | 5m |
| `ratelimit:api:{ip}` | Sorted Set | Sliding window API rate limit | 1m |
| `ratelimit:swipe:{userId}` | Sorted Set | Sliding window swipe rate limit | 1h |
| `session:{userId}` | Hash | User session data (Socket.IO mapping) | 24h |
| `cache:shifts:search:{hash}` | String | Cached search results (JSON) | 5m |
| `cache:user:{userId}` | String | Lightweight user profile cache | 15m |
| `queue:match` | List (BullMQ) | Async match processing jobs | — |
| `queue:notification` | List (BullMQ) | Push notification jobs | — |
| `ws:users:{userId}` | Set | Socket IDs for a given user | — |

---

## 5. API Route Design

### 5.1 Base URL

```
Production:  https://api.shiftmatch.app/api/v1
Staging:     https://api.staging.shiftmatch.app/api/v1
Local:       http://localhost:4000/api/v1
```

### 5.2 Standard Response Envelope

Every response follows this structure:

```typescript
// Success
{
  "data": T,                    // The payload
  "meta": {
    "timestamp": "2026-05-19T12:00:00Z",
    "requestId": "req_abc123"
  }
}

// Paginated
{
  "data": T[],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 142,
    "totalPages": 8,
    "hasNext": true,
    "hasPrev": false
  },
  "meta": { "timestamp": "...", "requestId": "..." }
}

// Error
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      { "field": "phone", "message": "Invalid phone format" }
    ],
    "statusCode": 400
  },
  "meta": { "timestamp": "...", "requestId": "..." }
}
```

### 5.3 Auth Endpoints

---

#### `POST /api/v1/auth/otp/request`

Request an OTP code for phone verification.

**Rate Limit:** 1 request per 60s per phone

```typescript
// Request Body
z.object({
  phone: z.string()
    .regex(/^\+[1-9]\d{6,14}$/, "Phone must be in E.164 format (e.g. +1234567890)")
})

// Response 200
{
  "data": {
    "expiresIn": 300,           // seconds
    "phone": "+1234567890"      // masked on logs
  }
}

// Response 429 (Too Many Requests)
{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Please wait 60 seconds before requesting another OTP",
    "retryAfter": 45,           // seconds
    "statusCode": 429
  }
}
```

**Handler Logic:**
1. Validate phone (E.164 format)
2. Check Redis `otp:{phone}` — if exists and within 60s, return 429
3. Generate 6-digit code (cryptographically random via `crypto.randomInt(100000, 999999)`)
4. Store in Redis `otp:code:{phone}` → `{ code, attempts: 0 }` with 300s TTL
5. Set Redis `otp:{phone}` → `1` with 60s TTL
6. Send SMS via Twilio (or fallback)
7. Return `{ expiresIn: 300 }`

---

#### `POST /api/v1/auth/otp/verify`

Verify the OTP code and authenticate the user.

```typescript
// Request Body
z.object({
  phone: z.string().regex(/^\+[1-9]\d{6,14}$/),
  code: z.string().length(6).regex(/^\d{6}$/)
})

// Response 200 (New User)
{
  "data": {
    "user": {
      "id": "uuid",
      "phone": "+1234567890",
      "role": null,              // null until onboarding completes
      "name": null,
      "avatarUrl": null,
      "isOnboarded": false
    },
    "accessToken": "eyJ...",
    "refreshToken": "dGhpcyBp...",
    "expiresIn": 900             // 15 minutes
  }
}

// Response 200 (Returning User)
{
  "data": {
    "user": {
      "id": "uuid",
      "phone": "+1234567890",
      "role": "worker",
      "name": "Jane Doe",
      "avatarUrl": "https://cdn.shiftmatch.app/avatars/uuid.webp",
      "isOnboarded": true
    },
    "accessToken": "eyJ...",
    "refreshToken": "dGhpcyBp...",
    "expiresIn": 900
  }
}

// Response 401
{
  "error": {
    "code": "INVALID_OTP",
    "message": "Invalid or expired verification code",
    "remainingAttempts": 2,
    "statusCode": 401
  }
}
```

**Handler Logic:**
1. Retrieve `otp:code:{phone}` from Redis
2. If not found → return `OTP_EXPIRED`
3. If `attempts >= 5` → delete OTP, return `OTP_EXPIRED`
4. Compare codes with **constant-time comparison** (`crypto.timingSafeEqual`)
5. If mismatch → increment attempts, return `INVALID_OTP`
6. If match → delete OTP from Redis
7. Look up user by phone in PostgreSQL
8. If user exists → generate JWT pair, return
9. If user does not exist → create user (role: null), generate JWT pair, return

---

#### `POST /api/v1/auth/refresh`

Rotate refresh tokens for enhanced security.

```typescript
// Request Body
z.object({
  refreshToken: z.string().min(1)
})

// Response 200
{
  "data": {
    "accessToken": "eyJ...",
    "refreshToken": "bmV3IHJl...",
    "expiresIn": 900
  }
}

// Response 401
{
  "error": {
    "code": "TOKEN_REUSE_DETECTED",
    "message": "Refresh token has been revoked — all sessions for this user are now invalidated",
    "statusCode": 401
  }
}
```

**Handler Logic (Refresh Token Rotation):**
1. Hash the incoming refresh token with SHA-256
2. Look up `token_hash` in `refresh_tokens`
3. If not found → return `INVALID_REFRESH_TOKEN`
4. If `is_revoked` is true → **TOKEN REUSE DETECTED**: revoke ALL tokens in the same `family`, return 401 with special code (forces user to re-authenticate)
5. If expired → return `TOKEN_EXPIRED`
6. Revoke current token (`is_revoked = true`)
7. Issue new access token + new refresh token (same `family`)
8. Return new pair

---

#### `POST /api/v1/auth/logout`

Revoke the current refresh token family.

```typescript
// Headers: Authorization: Bearer <accessToken>

// Response 200
{
  "data": {
    "success": true
  }
}
```

**Handler Logic:**
1. Extract user ID from JWT
2. Revoke all non-expired refresh tokens for this user
3. Clear Redis session data
4. Return success

---

### 5.4 User Endpoints

All user endpoints require `Authorization: Bearer <accessToken>`.

---

#### `GET /api/v1/users/me`

```typescript
// Response 200
{
  "data": {
    "id": "uuid",
    "phone": "+1234567890",
    "role": "worker",
    "name": "Jane Doe",
    "email": "jane@example.com",
    "emailVerified": true,
    "avatarUrl": "https://cdn.shiftmatch.app/avatars/uuid.webp",
    "isOnboarded": true,
    "workerProfile": { ... } | null,
    "employerProfile": { ... } | null,
    "createdAt": "2026-01-15T10:30:00Z"
  }
}
```

**Caching:** Cache in Redis `cache:user:{userId}` for 15 minutes. Bust on profile update.

---

#### `PATCH /api/v1/users/me`

```typescript
// Request Body
z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().email().optional(),
  avatar: z.string()            // base64 or multipart file upload handled separately
}).optional()

// Response 200
{
  "data": { "user": { ... } }
}
```

**Note:** Avatar upload should be a separate `POST /api/v1/users/me/avatar` endpoint using `multipart/form-data` with `multer`. Returns a pre-signed URL or uploaded CDN URL.

---

#### `POST /api/v1/users/worker/profile`

Create worker profile (part of onboarding flow).

```typescript
// Request Body
z.object({
  name: z.string().min(1).max(100),
  email: z.string().email().optional(),
  skills: z.array(z.string().uuid()).min(1).max(20),
  hourlyRate: z.number().positive().max(9999),
  maxDistance: z.number().positive().max(500).default(25),
  bio: z.string().max(500).optional(),
  experience: z.number().int().min(0).max(50).optional(),
  locationLat: z.number().min(-90).max(90),
  locationLng: z.number().min(-180).max(180)
})

// Response 201
{
  "data": {
    "workerProfile": {
      "id": "uuid",
      "userId": "uuid",
      "name": "Jane Doe",
      "email": "jane@example.com",
      "skills": ["skill-uuid-1", "skill-uuid-2"],
      "hourlyRate": 25,
      "maxDistance": 30,
      "bio": "Experienced bartender...",
      "experience": 5,
      "rating": 0,
      "reviewCount": 0,
      "avatarUrl": null,
      "isAvailable": true
    }
  }
}
```

**Handler Logic (Transaction):**
1. Update `users` table with name, email
2. Set `users.role = 'worker'` (if first time)
3. Insert into `worker_profiles`
4. Bulk insert into `worker_skills`
5. Update PostGIS geography point
6. Bust user cache in Redis

---

#### `PATCH /api/v1/users/worker/profile`

```typescript
// Request Body
z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().email().optional(),
  skills: z.array(z.string().uuid()).optional(),
  hourlyRate: z.number().positive().optional(),
  maxDistance: z.number().positive().optional(),
  bio: z.string().max(500).optional(),
  experience: z.number().int().optional(),
  locationLat: z.number().optional(),
  locationLng: z.number().optional(),
  isAvailable: z.boolean().optional()
})

// Response 200
{ "data": { "workerProfile": { ... } } }
```

---

#### `GET /api/v1/users/employer/profile`

```typescript
// Response 200
{
  "data": {
    "employerProfile": {
      "id": "uuid",
      "companyName": "Acme Corp",
      "industry": "Hospitality",
      "description": "A leading venue...",
      "logoUrl": "https://cdn.shiftmatch.app/logos/uuid.webp",
      "rating": 4.5,
      "reviewCount": 12,
      "locationLat": 40.7128,
      "locationLng": -74.006
    }
  }
}
```

---

#### `PATCH /api/v1/users/employer/profile`

```typescript
// Request Body
z.object({
  companyName: z.string().min(1).max(255).optional(),
  industry: z.string().max(100).optional(),
  description: z.string().max(1000).optional(),
  logo: z.string().optional(),
  locationLat: z.number().optional(),
  locationLng: z.number().optional()
})

// Response 200
{ "data": { "employerProfile": { ... } } }
```

---

### 5.5 Shift Endpoints

---

#### `POST /api/v1/shifts`

Create a new shift (employer only).

```typescript
// Auth: employer role required
// Request Body
z.object({
  title: z.string().min(3).max(255),
  description: z.string().max(2000).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),  // "2026-06-01"
  startTime: z.string().regex(/^\d{2}:\d{2}$/),    // "09:00"
  endTime: z.string().regex(/^\d{2}:\d{2}$/),      // "17:00"
  hourlyRate: z.number().positive().max(9999),
  skills: z.array(z.string().uuid()).min(1).max(20),
  locationName: z.string().max(255).optional(),
  locationLat: z.number().min(-90).max(90),
  locationLng: z.number().min(-180).max(180)
})

// Response 201
{
  "data": {
    "shift": {
      "id": "uuid",
      "employerId": "uuid",
      "employerName": "Acme Corp",
      "employerAvatar": "https://...",
      "employerRating": 4.5,
      "title": "Bartender Needed",
      "description": "Busy Friday night...",
      "hourlyRate": 25,
      "skills": ["Mixology", "Customer Service"],
      "date": "2026-06-01",
      "startTime": "09:00",
      "endTime": "17:00",
      "location": "123 Main St",
      "distance": null,
      "latitude": 40.7128,
      "longitude": -74.006,
      "status": "open"
    }
  }
}
```

**Handler Logic:**
1. Verify role === 'employer' (Guard)
2. Validate endTime > startTime
3. Validate date >= today
4. Upsert employer profile if needed
5. Insert shift
6. Bulk insert shift_skills
7. Emit WebSocket event `shift.new` to applicable workers
8. Return shift

---

#### `GET /api/v1/shifts`

List open shifts with geo-filtering, skill filtering, and pagination.

```typescript
// Query Parameters
z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  distance: z.coerce.number().positive().max(500).optional(),  // km
  skills: z.string().optional(),                                // comma-separated UUIDs
  rateMin: z.coerce.number().positive().optional(),
  rateMax: z.coerce.number().positive().optional(),
  status: z.enum(['open', 'applied', 'filled', 'cancelled', 'completed']).default('open'),
  sort: z.enum(['date', 'rate', 'distance']).default('date'),
  order: z.enum(['asc', 'desc']).default('desc')
})

// Response 200
{
  "data": [
    {
      "id": "uuid",
      "employerId": "uuid",
      "employerName": "Acme Corp",
      "employerAvatar": "https://...",
      "employerRating": 4.5,
      "title": "Bartender Needed",
      "description": "Busy Friday night...",
      "hourlyRate": 25,
      "skills": ["Mixology", "Customer Service"],
      "date": "2026-06-01",
      "startTime": "09:00",
      "endTime": "17:00",
      "location": "123 Main St",
      "distance": 3.2,             // km (computed if lat/lng provided)
      "latitude": 40.7128,
      "longitude": -74.006,
      "status": "open"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 142,
    "totalPages": 8,
    "hasNext": true,
    "hasPrev": false
  }
}
```

**Geo-Query Implementation (Drizzle + PostGIS):**

```typescript
// Core query when lat/lng provided
const shifts = await db.select()
  .from(shiftsTable)
  .where(
    and(
      eq(shiftsTable.status, 'open'),
      isNull(shiftsTable.deletedAt),
      gte(shiftsTable.hourlyRate, rateMin),
      lte(shiftsTable.hourlyRate, rateMax),
      // PostGIS distance filter
      sql`ST_DWithin(
        ${shiftsTable.locationGeo},
        ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography,
        ${distance * 1000}
      )`
    )
  )
  .orderBy(desc(shiftsTable.createdAt))
  .limit(limit)
  .offset((page - 1) * limit);
```

**Caching:**
- Cache key: `cache:shifts:search:{hash_of_query_params}`
- TTL: 5 minutes
- Bust on: shift creation, status change, deletion

---

#### `GET /api/v1/shifts/:id`

```typescript
// Response 200
{
  "data": {
    "shift": {
      "id": "uuid",
      "employerId": "uuid",
      "employerName": "Acme Corp",
      "employerAvatar": "https://...",
      "employerRating": 4.5,
      "title": "Bartender Needed",
      "description": "Busy Friday night...",
      "hourlyRate": 25,
      "skills": ["Mixology", "Customer Service"],
      "date": "2026-06-01",
      "startTime": "09:00",
      "endTime": "17:00",
      "location": "123 Main St",
      "distance": null,
      "latitude": 40.7128,
      "longitude": -74.006,
      "status": "open",
      "matchCount": 3,           // number of right swipes
      "isMatched": false,        // if requesting user has already matched
      "createdAt": "2026-05-19T12:00:00Z"
    }
  }
}

// Response 404
{
  "error": {
    "code": "SHIFT_NOT_FOUND",
    "message": "Shift not found or has been removed",
    "statusCode": 404
  }
}
```

---

#### `PATCH /api/v1/shifts/:id`

Update shift details (employer who created it only).

```typescript
// Auth: must be the shift owner
// Request Body: same shape as POST but all optional
z.object({
  title: z.string().min(3).max(255).optional(),
  description: z.string().max(2000).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  hourlyRate: z.number().positive().optional(),
  skills: z.array(z.string().uuid()).optional(),
  locationName: z.string().max(255).optional(),
  locationLat: z.number().optional(),
  locationLng: z.number().optional(),
  status: z.enum(['open', 'filled', 'cancelled']).optional()
})

// Response 200
{ "data": { "shift": { ... } } }
```

**Business Rules:**
- Only `open` shifts can be edited (cancel instead)
- If status changes to `filled` → emit `shift.updated` + `match.made` events
- If status changes to `cancelled` → notify all who swiped right

---

#### `DELETE /api/v1/shifts/:id`

```typescript
// Auth: must be the shift owner
// Response 200
{
  "data": { "success": true }
}
```

Soft delete: sets `deleted_at` timestamp. Emits `shift.updated` event.

---

### 5.6 Swipe Endpoints

---

#### `POST /api/v1/swipes`

Record a swipe (worker only).

**Rate Limit:** 100 swipes per hour per worker

```typescript
// Auth: worker role required
// Request Body
z.object({
  shiftId: z.string().uuid(),
  direction: z.enum(['left', 'right'])
})

// Response 200 (No match)
{
  "data": {
    "match": null
  }
}

// Response 200 (Match found!)
{
  "data": {
    "match": {
      "id": "uuid",
      "shiftId": "uuid",
      "workerId": "uuid",
      "employerId": "uuid",
      "status": "pending",
      "matchedAt": "2026-05-19T12:00:00Z"
    }
  }
}
```

**Handler Logic:**
1. Verify role === 'worker'
2. Check Redis `ratelimit:swipe:{userId}` — if >= 100 in sliding 1h window, return 429
3. Verify shift exists and status === 'open'
4. Check for existing swipe (idempotency — UNIQUE constraint)
5. Insert swipe
6. If `direction === 'right'`:
   a. Check if ANY worker has swiped right on this shift — but the matching criteria:
      - **Match Condition:** When an employer swipes right on a worker (this requires an employer-side swipe action)
      - **However**, in a Tinder-for-shifts model, the match happens when:
        - Worker swipes right on shift
        - AND employer has already swiped right on this worker (or auto-accepts)
      - **Default V3 behavior:** Right swipe from worker creates a "pending" status. Employer sees it in their dashboard and can accept → match confirmed.
   
   b. If auto-match is enabled (employer setting): immediately create match entry
   c. Otherwise: add to employer's "interested workers" list
7. Emit WebSocket event:
   - `swipe.recorded` to the worker (confirmation)
   - `shift.interested` to the employer (if right swipe)
   - `match.made` to both parties (if match created)
8. Record in Redis rate limiter
9. Return result

---

#### `GET /api/v1/matches`

List all matches for the authenticated user.

```typescript
// Query Parameters
z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(20),
  status: z.enum(['pending', 'confirmed', 'completed', 'cancelled']).optional()
})

// Response 200
{
  "data": [
    {
      "id": "uuid",
      "shiftId": "uuid",
      "shift": {
        "title": "Bartender Needed",
        "date": "2026-06-01",
        "startTime": "09:00",
        "endTime": "17:00",
        "hourlyRate": 25
      },
      "otherUser": {
        "id": "uuid",
        "name": "Jane Doe / Acme Corp",
        "avatarUrl": "https://...",
        "role": "worker" | "employer"
      },
      "status": "confirmed",
      "matchedAt": "2026-05-19T12:00:00Z",
      "lastMessage": {
        "content": "See you Friday!",
        "senderId": "uuid",
        "createdAt": "2026-05-19T12:30:00Z"
      }
    }
  ],
  "pagination": { ... }
}
```

---

### 5.7 Message Endpoints

---

#### `GET /api/v1/matches/:id/messages`

Get paginated messages for a match. Both participants have access.

```typescript
// Auth: must be participant in the match
// Query Parameters
z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(50),
  before: z.string().datetime().optional()   // cursor-based pagination
})

// Response 200
{
  "data": [
    {
      "id": "uuid",
      "matchId": "uuid",
      "senderId": "uuid",
      "senderName": "Jane Doe",
      "content": "Hey, are you available this Friday?",
      "readAt": null,
      "createdAt": "2026-05-19T12:30:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 5,
    "hasNext": false,
    "hasPrev": false
  }
}
```

**Optimization:** Use cursor-based pagination with `created_at` for chat (avoids offset drift from new messages).

---

#### `POST /api/v1/matches/:id/messages`

Send a message in a match.

```typescript
// Auth: must be participant in the match
// Request Body
z.object({
  content: z.string().min(1).max(2000).trim()
})

// Response 201
{
  "data": {
    "message": {
      "id": "uuid",
      "matchId": "uuid",
      "senderId": "uuid",
      "senderName": "Jane Doe",
      "content": "Hey, are you available this Friday?",
      "readAt": null,
      "createdAt": "2026-05-19T12:30:00Z"
    }
  }
}
```

**Handler Logic:**
1. Verify user is participant in match
2. Insert message
3. Emit WebSocket event `message.new` to the match room
4. If recipient is offline, send push notification via FCM/APNs (async job via BullMQ)

---

## 6. Authentication & Authorization

### 6.1 JWT Token Structure

```typescript
// Access Token (short-lived: 15 minutes)
interface AccessTokenPayload {
  sub: string;         // user ID
  role: 'worker' | 'employer' | null;
  iat: number;
  exp: number;
  jti: string;         // unique token ID
}

// Refresh Token (long-lived: 30 days)
interface RefreshTokenPayload {
  sub: string;         // user ID
  jti: string;         // unique token ID
  family: string;      // token family (UUID)
  iat: number;
  exp: number;
}
```

### 6.2 NestJS Auth Guards

```typescript
// guards/jwt-auth.guard.ts
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest(err, user, info) {
    if (err || !user) {
      if (info?.name === 'TokenExpiredError') {
        throw new UnauthorizedException({
          code: 'TOKEN_EXPIRED',
          message: 'Access token has expired'
        });
      }
      throw new UnauthorizedException({
        code: 'INVALID_TOKEN',
        message: 'Invalid or malformed token'
      });
    }
    return user;
  }
}

// guards/roles.guard.ts
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly requiredRole: 'worker' | 'employer') {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    return request.user?.role === this.requiredRole;
  }
}
```

### 6.3 OTP Flow Diagram

```
Client                    Server                     Twilio                   Redis
  │                         │                          │                       │
  │  POST /otp/request      │                          │                       │
  │  { phone: "+123..." }   │                          │                       │
  │ ───────────────────────►│                          │                       │
  │                         │── Check otp:{phone} ────►│                       │
  │                         │◀── exists? ──────────────│                       │
  │                         │                          │                       │
  │                         │── SET otp:{phone} ──────►│ (60s TTL)            │
  │                         │── SET otp:code:{phone} ─►│ (code, 300s TTL)     │
  │                         │                          │                       │
  │                         │── Send SMS ─────────────►│                       │
  │                         │◀── Message SID ─────────│                       │
  │  { expiresIn: 300 }     │                          │                       │
  │◀───────────────────────│                          │                       │
  │                         │                          │                       │
  │  POST /otp/verify       │                          │                       │
  │  { phone, code }        │                          │                       │
  │ ───────────────────────►│                          │                       │
  │                         │── GET otp:code:{phone} ─►│                       │
  │                         │◀── { code, attempts } ───│                       │
  │                         │                          │                       │
  │                         │── timingSafeEqual        │                       │
  │                         │── Query users table      │                       │
  │                         │── INSERT/RETURN user     │                       │
  │                         │── Generate JWT pair      │                       │
  │  { user, accessToken,   │                          │                       │
  │    refreshToken }       │                          │                       │
  │◀───────────────────────│                          │                       │
```

### 6.4 Refresh Token Rotation — Security Diagram

```
Valid rotation:
  Token A (family X) ─► Token B (family X) ─► Token C (family X)
  [A revoked]            [B revoked]            [C active]

Token reuse detected:
  Attacker steals Token A
  Valid user uses Token A ─► Server sees A already revoked ─► Revoke ALL family X
  Attacker uses Token A ─► Server sees A already revoked ─► Revoke ALL family X
  Both sessions invalidated. User forced to re-authenticate.
```

---

## 7. WebSocket Event Bus

### 7.1 Connection

```typescript
// Client connects with auth token in handshake
const socket = io('wss://api.shiftmatch.app', {
  auth: {
    token: 'Bearer <accessToken>'
  },
  transports: ['websocket'],    // skip polling, pure WS
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 30000
});

// Server-side authentication
@WebSocketGateway({
  namespace: '/ws',
  cors: { origin: '*' },
  adapter: new RedisAdapter(redisClient)
})
export class WsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth.token?.replace('Bearer ', '');
      const payload = this.jwtService.verify(token);
      client.data.user = payload;

      // Join user's personal room
      client.join(`user:${payload.sub}`);

      // Join all active match rooms
      const matchIds = await this.matchService.getActiveMatchIds(payload.sub);
      matchIds.forEach(mId => client.join(`match:${mId}`));

      // Store socket mapping in Redis (for horizontal scaling)
      await this.redis.sadd(`ws:users:${payload.sub}`, client.id);
    } catch (err) {
      client.emit('error', { code: 'AUTH_FAILED', message: 'Invalid token' });
      client.disconnect();
    }
  }

  async handleDisconnect(client: Socket) {
    const userId = client.data.user?.sub;
    if (userId) {
      await this.redis.srem(`ws:users:${userId}`, client.id);
      const count = await this.redis.scard(`ws:users:${userId}`);
      if (count === 0) {
        // User fully disconnected — schedule offline notification
        await this.redis.del(`ws:users:${userId}`);
      }
    }
  }
}
```

### 7.2 Event Definitions

| Event Name | Direction | Payload | Description |
|---|---|---|---|
| `connection` | Client → Server | `{ auth: { token } }` | Initial handshake |
| `disconnect` | Client → Server | — | Client disconnect |
| `shift.new` | Server → Client | `{ shift: Shift }` | New shift posted in worker's area |
| `shift.updated` | Server → Client | `{ shiftId, changes }` | Shift status or details changed |
| `shift.removed` | Server → Client | `{ shiftId }` | Shift deleted |
| `swipe.confirmed` | Server → Client | `{ swipe, match? }` | Worker's swipe recorded |
| `match.made` | Server → Client | `{ match: Match }` | New match created |
| `match.status` | Server → Client | `{ matchId, status }` | Match status changed |
| `message.new` | Server → Client | `{ message: Message }` | New message in match |
| `message.read` | Server → Client | `{ matchId, messageId }` | Message read receipt |
| `typing.start` | Bidirectional | `{ matchId, userId }` | User started typing |
| `typing.stop` | Bidirectional | `{ matchId, userId }` | User stopped typing |
| `error` | Server → Client | `{ code, message }` | Error notification |

### 7.3 Room Structure

```
Personal:       user:{userId}        — All events targeted to a specific user
Match:          match:{matchId}      — Real-time messaging per match
Broadcast:      workers:{region}     — Shift.new events (optional, region-based)
```

### 7.4 Typing Indicators

```typescript
// Client emits
socket.emit('typing.start', { matchId: 'uuid' });
socket.emit('typing.stop', { matchId: 'uuid' });

// Server relays (debounced to avoid flooding)
@SubscribeMessage('typing.start')
async handleTypingStart(client: Socket, payload: { matchId: string }) {
  client.to(`match:${payload.matchId}`).emit('typing.start', {
    matchId: payload.matchId,
    userId: client.data.user.sub,
    name: client.data.user.name
  });
}

@SubscribeMessage('typing.stop')
async handleTypingStop(client: Socket, payload: { matchId: string }) {
  client.to(`match:${payload.matchId}`).emit('typing.stop', {
    matchId: payload.matchId,
    userId: client.data.user.sub
  });
}
```

---

## 8. Error Handling Strategy

### 8.1 Standard Error Response

```typescript
interface ApiError {
  error: {
    code: string;           // Machine-readable error code
    message: string;        // Human-readable summary
    details?: Array<{       // Field-level errors (validation)
      field: string;
      message: string;
      code?: string;
    }>;
    statusCode: number;     // HTTP status code
    retryAfter?: number;    // For rate limiting
    requestId?: string;     // Correlation ID
  };
  meta: {
    timestamp: string;
    requestId: string;
  };
}
```

### 8.2 HTTP Status Code Map

| HTTP Status | Error Code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Zod validation failure |
| 400 | `BAD_REQUEST` | Malformed request |
| 401 | `INVALID_TOKEN` | Missing or malformed access token |
| 401 | `TOKEN_EXPIRED` | Access token expired |
| 401 | `INVALID_OTP` | Wrong OTP code |
| 401 | `OTP_EXPIRED` | OTP code expired (5 min window) |
| 401 | `TOKEN_REUSE_DETECTED` | Refresh token reuse attack |
| 401 | `INVALID_REFRESH_TOKEN` | Refresh token not found or revoked |
| 403 | `FORBIDDEN` | Wrong role for endpoint |
| 404 | `USER_NOT_FOUND` | User not found |
| 404 | `SHIFT_NOT_FOUND` | Shift not found |
| 404 | `MATCH_NOT_FOUND` | Match not found |
| 409 | `DUPLICATE_SWIPE` | Already swiped on this shift |
| 409 | `SHIFT_ALREADY_FILLED` | Shift already assigned |
| 409 | `EMAIL_ALREADY_EXISTS` | Duplicate email |
| 429 | `RATE_LIMIT_EXCEEDED` | Rate limit hit (includes `retryAfter`) |
| 500 | `INTERNAL_ERROR` | Unhandled server error |

### 8.3 NestJS Exception Filter

```typescript
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const requestId = request['requestId'] || uuid();

    let status = 500;
    let errorResponse: ApiError;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const errRes = exception.getResponse() as any;

      errorResponse = {
        error: {
          code: errRes.code || this.statusToErrorCode(status),
          message: errRes.message || exception.message,
          details: errRes.details || errRes.errors || undefined,
          statusCode: status,
          retryAfter: errRes.retryAfter,
          requestId
        },
        meta: { timestamp: new Date().toISOString(), requestId }
      };
    } else if (exception instanceof ZodValidationError) {
      status = 400;
      errorResponse = {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: exception.errors.map(e => ({
            field: e.path.join('.'),
            message: e.message,
            code: e.code
          })),
          statusCode: 400,
          requestId
        },
        meta: { timestamp: new Date().toISOString(), requestId }
      };
    } else {
      // Unknown error — log and return generic
      this.logger.error('Unhandled exception', exception, 'AllExceptionsFilter');
      errorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred',
          statusCode: 500,
          requestId
        },
        meta: { timestamp: new Date().toISOString(), requestId }
      };
    }

    response.status(status).json(errorResponse);
  }

  private statusToErrorCode(status: number): string {
    const map: Record<number, string> = {
      400: 'BAD_REQUEST',
      401: 'INVALID_TOKEN',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
      429: 'RATE_LIMIT_EXCEEDED',
      500: 'INTERNAL_ERROR'
    };
    return map[status] || 'UNKNOWN_ERROR';
  }
}
```

### 8.4 Zod Validation Pipe

```typescript
@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodSchema) {}

  transform(value: unknown) {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: result.error.errors.map(e => ({
          field: e.path.join('.'),
          message: e.message,
          code: e.code
        })),
        statusCode: 400
      });
    }
    return result.data;
  }
}
```

---

## 9. Rate Limiting & Security

### 9.1 Rate Limit Tiers

| Resource | Window | Limit | Scope | Response Header |
|---|---|---|---|---|
| OTP Request | 60 seconds | 1 per phone | Per phone number | `X-RateLimit-Otp` |
| OTP Verify | 300 seconds | 5 attempts | Per OTP code | — (countdown on body) |
| General API | 60 seconds | 100 requests | Per IP | `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` |
| Swipe | 1 hour | 100 swipes | Per worker | `X-RateLimit-Swipe-Remaining` |
| Shift Create | 1 hour | 50 shifts | Per employer | `X-RateLimit-Shift` |
| Message Send | 10 seconds | 1 message | Per match | — |

### 9.2 Rate Limiter Implementation

```typescript
// Sliding window rate limiter using Redis sorted sets
@Injectable()
export class RateLimiterService {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  async check(key: string, limit: number, windowMs: number): Promise<{
    allowed: boolean;
    remaining: number;
    retryAfter: number;
  }> {
    const now = Date.now();
    const windowStart = now - windowMs;

    // Remove old entries outside window
    await this.redis.zremrangebyscore(key, 0, windowStart);

    // Count current window entries
    const count = await this.redis.zcard(key);

    if (count >= limit) {
      // Get oldest entry timestamp for retry-after calculation
      const oldest = await this.redis.zrange(key, 0, 0, 'WITHSCORES');
      const retryAfter = Math.ceil((windowMs - (now - parseInt(oldest[1]))) / 1000);
      return { allowed: false, remaining: 0, retryAfter };
    }

    // Add current request
    await this.redis.zadd(key, now, `${now}:${uuid()}`);
    await this.redis.pexpire(key, windowMs);  // extend TTL

    return { allowed: true, remaining: limit - count - 1, retryAfter: 0 };
  }
}
```

### 9.3 Security Checklist

| Category | Measure | Implementation |
|---|---|---|
| **Headers** | Helmet | `app.use(helmet())` — CSP, HSTS, X-Frame-Options, etc. |
| **CORS** | Restricted origin | Only allow app domain + dev origins |
| **Input** | Validation | Zod schemas on every endpoint |
| **SQL** | Injection prevention | Parameterized queries via Drizzle ORM |
| **XSS** | Output sanitization | Never render raw HTML; sanitize user input |
| **Auth tokens** | No localStorage | httpOnly cookies + secure flag OR in-memory on mobile |
| **Password** | None (OTP) | No passwords stored; phone-based auth |
| **Rate limiting** | Global + per-route | Redis sliding window |
| **File upload** | Type/size validation | Only images, max 5MB, virus scan |
| **Encryption at rest** | PostgreSQL | TDE or column-level encryption for PII |
| **Encryption in transit** | TLS 1.3 | Enforced at load balancer level |
| **Logging** | No PII in logs | Strip phone numbers, emails from log output |
| **Dependency audit** | npm audit | CI pipeline runs `npm audit` daily |
| **DDoS** | Cloudflare | WAF, rate limiting, challenge page |

---

## 10. Caching Strategy

### 10.1 Cache Layers

```
┌──────────┐     ┌──────────┐     ┌──────────┐
│  Memory   │     │   Redis   │     │  CDN      │
│ (per pod) │────►│ (cluster) │────►│ (Edge)    │
│ L1: 50ms │     │ L2: 1-5ms│     │ L3: glob. │
└──────────┘     └──────────┘     └──────────┘
  small hot       medium freq      static assets
  data            data             (avatars, logos)
  (config,        (search cache,
   feature flags)  user sessions)
```

### 10.2 Cache Invalidation Strategy

| Cache Key | TTL | Invalidation Trigger |
|---|---|---|
| `cache:user:{userId}` | 15 min | Profile update, role change |
| `cache:shifts:search:{hash}` | 5 min | New shift posted, status change |
| `cache:shift:{shiftId}` | 10 min | Shift update, deletion |
| `cache:skills` | 1 hour | Admin skill CRUD (or manual bust) |
| `cache:employer:{userId}` | 15 min | Employer profile update |

**Pattern: Cache-Aside (Lazy Loading)**

```typescript
async function getShift(shiftId: string): Promise<Shift> {
  // Try cache first
  const cached = await redis.get(`cache:shift:${shiftId}`);
  if (cached) return JSON.parse(cached);

  // Cache miss — load from DB
  const shift = await db.query.shifts.findFirst({
    where: eq(shifts.id, shiftId),
    with: { skills: true, employer: true }
  });

  if (!shift) throw new NotFoundException('SHIFT_NOT_FOUND');

  // Store in cache (with TTL)
  await redis.setex(`cache:shift:${shiftId}`, 600, JSON.stringify(shift));

  return shift;
}
```

**Cache Busting on Write:**

```typescript
async function updateShift(shiftId: string, data: UpdateShiftDto): Promise<Shift> {
  const shift = await db.update(shifts)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(shifts.id, shiftId))
    .returning();

  // Bust related caches
  await redis.del(`cache:shift:${shiftId}`);
  // Bust search cache when core fields change
  if (data.status || data.hourlyRate) {
    await bustSearchCache();  // Could flush all or pattern-delete
  }

  return shift[0];
}
```

---

## 11. File Storage

### 11.1 Avatar/Logo Upload Flow

```
Client                    Server                     Cloudflare R2
  │                         │                          │
  │ POST /users/me/avatar   │                          │
  │ (multipart: image)      │                          │
  │ ───────────────────────►│                          │
  │                         │── Validate type/size ───►│
  │                         │── Generate key:          │
  │                         │   avatars/{userId}/{uuid}.webp
  │                         │── Upload to R2 ─────────►│
  │                         │◀── CDN URL ─────────────│
  │                         │── Update user.avatar_url │
  │                         │── Delete old avatar      │
  │  { avatarUrl }          │                          │
  │◀───────────────────────│                          │
```

### 11.2 Upload Endpoint

```typescript
@Post('me/avatar')
@UseInterceptors(FileInterceptor('avatar', {
  storage: memoryStorage(),      // buffer for processing
  limits: { fileSize: 5 * 1024 * 1024 },  // 5MB
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      cb(new BadRequestException('Only JPEG, PNG, and WebP allowed'), false);
    } else {
      cb(null, true);
    }
  }
}))
async uploadAvatar(@UploadedFile() file: Express.Multer.File) {
  // Convert to WebP for optimized storage
  const webpBuffer = await sharp(file.buffer)
    .resize(400, 400, { fit: 'cover' })
    .webp({ quality: 80 })
    .toBuffer();

  const key = `avatars/${this.userId}/${uuid()}.webp`;
  await this.s3Client.send(new PutObjectCommand({
    Bucket: 'shiftmatch-assets',
    Key: key,
    Body: webpBuffer,
    ContentType: 'image/webp',
    CacheControl: 'public, max-age=31536000, immutable'
  }));

  const avatarUrl = `https://cdn.shiftmatch.app/${key}`;

  // Delete old avatar if exists
  const oldKey = this.user.avatarKey;
  if (oldKey) {
    await this.s3Client.send(new DeleteObjectCommand({
      Bucket: 'shiftmatch-assets',
      Key: oldKey
    }));
  }

  await this.userRepo.updateAvatar(this.userId, key, avatarUrl);
  return { data: { avatarUrl } };
}
```

---

## 12. Scaling Considerations

### 12.1 Horizontal Scaling Architecture

```
                    ┌──────────────┐
                    │  Load        │
                    │  Balancer    │
                    │  (ALB/HAProxy)
                    └──────┬───────┘
                           │
           ┌───────────────┼───────────────┐
           │               │               │
      ┌────┴────┐    ┌────┴────┐    ┌────┴────┐
      │  Pod 1  │    │  Pod 2  │    │  Pod N  │
      │ (NestJS)│    │ (NestJS)│    │ (NestJS)│
      └────┬────┘    └────┬────┘    └────┬────┘
           │               │               │
           └───────────────┼───────────────┘
                           │
                    ┌──────┴──────┐
                    │   Redis      │
                    │  (Cluster)   │
                    │  Session +   │
                    │  Cache + Pub │
                    │  /Sub        │
                    └──────┬──────┘
                           │
                    ┌──────┴──────┐
                    │  PostgreSQL  │
                    │  Primary ───► Read Replicas (x3)
                    │  ReadWrite   │  ReadOnly
                    └─────────────┘
```

### 12.2 Database Scaling

| Strategy | Implementation | When |
|---|---|---|
| **Connection pooling** | PgBouncer (transaction mode) | Always in production |
| **Read replicas** | 3 read replicas, primary for writes | >10k daily active users |
| **Read/write splitting** | Drizzle `withReplica` config | After read replicas added |
| **Index tuning** | Monitor `pg_stat_statements`, add missing indexes | Continuous |
| **Partitioning** | Partition `messages` by month, `swipes` by month | >1M messages/month |
| **Connection limit** | Scale pods vertically or increase pool | >500 concurrent connections |
| **PostGIS optimization** | `ST_DWithin` with spatial index | Always — geo is core feature |

### 12.3 Database Read/Write Splitting

```typescript
// drizzle.config.ts
export const db = drizzle(client, {
  schema,
  // Read from replicas, write to primary
  replica: {
    primary: postgres(process.env.DATABASE_URL),
    read: [
      postgres(process.env.DATABASE_REPLICA_1_URL),
      postgres(process.env.DATABASE_REPLICA_2_URL),
      postgres(process.env.DATABASE_REPLICA_3_URL),
    ],
  },
});
```

### 12.4 Caching Strategy for Shift Search

```
Problem: Workers refresh shift feed frequently, causing repeated expensive geo-queries
Solution: Multi-tier caching

1. Cache key = hash of (lat, lng, distance, skills, rateMin, rateMax, page)
2. TTL = 5 minutes (shifts don't change that fast)
3. On shift create/update/delete → bust cache for affected geo-area
4. Use Redis scan to pattern-delete: `cache:shifts:search:*`
```

### 12.5 WebSocket Scaling

```
Problem: Socket.IO connections are stateful — horizontal scaling breaks direct in-memory events
Solution: Redis adapter

@socket.io/redis-adapter creates a Redis Pub/Sub layer:
- All pods subscribe to same Redis channels
- Emit from any pod → Redis Pub → All pods receive → Forward to connected clients

Note: Requires `sticky` sessions at load balancer OR use `@socket.io/redis-adapter`
with `cluster` mode so any pod can emit to any client.
```

### 12.6 BullMQ Job Queues

```typescript
// queues/match.queue.ts
@Processor('match')
export class MatchProcessor {
  @Process()
  async processMatch(job: Job<{ shiftId: string; workerId: string }>) {
    const { shiftId, workerId } = job.data;

    // 1. Check if employer has auto-accept enabled
    // 2. Check if shift is still open
    // 3. Create match record
    // 4. Send push notifications
    // 5. Emit WebSocket events

    return { matchId: 'uuid' };
  }
}

// queues/notification.queue.ts
@Processor('notification')
export class NotificationProcessor {
  @Process()
  async sendPush(job: Job<{ userId: string; title: string; body: string }>) {
    const { userId, title, body } = job.data;

    const user = await this.userRepo.findById(userId);
    if (!user?.deviceToken) return;

    try {
      await this.fcm.send({
        token: user.deviceToken,
        notification: { title, body },
        apns: { payload: { aps: { sound: 'default' } } }
      });
    } catch (err) {
      // Token might be stale — schedule cleanup
      if (err.code === 'messaging/registration-token-not-registered') {
        await this.userRepo.clearDeviceToken(userId);
      }
    }
  }
}
```

| Queue | Jobs | Concurrency | Priority |
|---|---|---|---|
| `match` | Match creation, auto-accept processing | 10 | High |
| `notification` | FCM/APNs push notifications | 20 | Medium |
| `email` | (Future) Email notifications | 5 | Low |
| `cleanup` | Expired OTP removal, stale session cleanup | 1 | Low |

---

## 13. Deployment Pipeline

### 13.1 CI/CD (GitHub Actions)

```yaml
name: ShiftMatch API CI/CD

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgis/postgis:16-3.4
        env: { POSTGRES_PASSWORD: test }
      redis:
        image: redis:7-alpine
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: npm ci
      - run: npm run lint
      - run: npm run test -- --coverage
      - run: npm run test:e2e

  build:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: docker build -t shiftmatch-api:${{ github.sha }} .
      - run: docker tag shiftmatch-api:${{ github.sha }} ghcr.io/shiftmatch/api:latest
      - run: docker push ghcr.io/shiftmatch/api:latest

  deploy:
    needs: build
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: digitalsnap/kubernetes-actions@v2
        with:
          kubeconfig: ${{ secrets.KUBECONFIG }}
          manifest: k8s/deployment.yaml
          image: ghcr.io/shiftmatch/api:${{ github.sha }}
```

### 13.2 Docker Multi-stage Build

```dockerfile
# Stage 1: Build
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
COPY tsconfig*.json ./
COPY packages/ ./packages/
RUN npm ci
COPY apps/shift-service/ ./apps/shift-service/
RUN npm run build --workspace=shift-service

# Stage 2: Production
FROM node:22-alpine AS production
WORKDIR /app
RUN apk add --no-cache tini
COPY --from=builder /app/apps/shift-service/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package*.json ./
EXPOSE 4000
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/main.js"]
```

### 13.3 Kubernetes Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: shiftmatch-api
  namespace: production
spec:
  replicas: 4
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0    # Zero-downtime
  selector:
    matchLabels:
      app: shiftmatch-api
  template:
    metadata:
      labels:
        app: shiftmatch-api
    spec:
      containers:
        - name: api
          image: ghcr.io/shiftmatch/api:latest
          ports:
            - containerPort: 4000
          env:
            - name: NODE_ENV
              value: production
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef:
                  name: db-secret
                  key: url
            - name: REDIS_URL
              valueFrom:
                secretKeyRef:
                  name: redis-secret
                  key: url
          resources:
            requests:
              cpu: "500m"
              memory: "512Mi"
            limits:
              cpu: "1000m"
              memory: "1Gi"
          livenessProbe:
            httpGet:
              path: /health
              port: 4000
            initialDelaySeconds: 10
            periodSeconds: 15
          readinessProbe:
            httpGet:
              path: /ready
              port: 4000
            initialDelaySeconds: 5
            periodSeconds: 10
          startupProbe:
            httpGet:
              path: /startup
              port: 4000
            failureThreshold: 30
            periodSeconds: 5
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: shiftmatch-api-hpa
  namespace: production
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: shiftmatch-api
  minReplicas: 4
  maxReplicas: 20
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
    - type: Resource
      resource:
        name: memory
        target:
          type: Utilization
          averageUtilization: 80
```

---

## 14. Monitoring & Observability

### 14.1 Key Metrics

| Metric | Source | Alert Threshold |
|---|---|---|
| **API p95 latency** | Prometheus / Grafana | >500ms for 5 minutes |
| **API error rate** | Prometheus | >1% for 5 minutes |
| **OTP success rate** | Custom metric | <90% for 10 minutes |
| **Database connection pool %** | PostgreSQL exporter | >80% for 5 minutes |
| **Redis memory usage** | Redis exporter | >80% for 10 minutes |
| **BullMQ queue depth** | BullMQ Dashboard | >1000 jobs in `match` queue |
| **WebSocket connections** | Custom metric | Drop by >20% in 1 minute |
| **4xx rate** | Prometheus | Spike >10x baseline |
| **5xx rate** | Prometheus | >0.5% for 5 minutes |

### 14.2 Health Check Endpoints

```typescript
// GET /health — Liveness probe
{ "status": "ok", "uptime": 12345, "timestamp": "..." }

// GET /ready — Readiness probe
{
  "status": "ok",
  "checks": {
    "database": { "status": "ok", "latencyMs": 2 },
    "redis": { "status": "ok", "latencyMs": 1 },
    "s3": { "status": "ok" }
  }
}

// GET /startup — Startup probe (heavier)
{ "status": "ok", "migrationsRan": 3, "seedsApplied": true }
```

### 14.3 Structured Logging (Winston + Correlation ID)

```typescript
// main.ts
app.use((req, res, next) => {
  req['requestId'] = uuid();
  res.setHeader('X-Request-Id', req['requestId']);
  next();
});

// logger format
app.useLogger(new WinstonLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  defaultMeta: { service: 'shiftmatch-api' },
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
  ]
}));

// Example log line
{
  "timestamp": "2026-05-19T12:00:00.123Z",
  "level": "info",
  "message": "Request completed",
  "service": "shiftmatch-api",
  "requestId": "req_abc123",
  "method": "POST",
  "path": "/api/v1/auth/otp/request",
  "statusCode": 200,
  "latencyMs": 45,
  "userId": "usr_xyz",
  "role": "worker"
}
```

---

## Appendix A: Shared Zod Schemas

### `packages/shared-types/src/auth.schema.ts`

```typescript
import { z } from 'zod';

export const PhoneSchema = z.string().regex(
  /^\+[1-9]\d{6,14}$/,
  'Phone must be in E.164 format'
);

export const OtpCodeSchema = z.string().length(6).regex(/^\d{6}$/);

export const OtpRequestSchema = z.object({
  phone: PhoneSchema
});

export const OtpVerifySchema = z.object({
  phone: PhoneSchema,
  code: OtpCodeSchema
});

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(1)
});

export type OtpRequestDto = z.infer<typeof OtpRequestSchema>;
export type OtpVerifyDto = z.infer<typeof OtpVerifySchema>;
export type RefreshTokenDto = z.infer<typeof RefreshTokenSchema>;
```

### `packages/shared-types/src/user.schema.ts`

```typescript
import { z } from 'zod';

export const UpdateUserSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().email().optional()
});

export const WorkerProfileCreateSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email().optional(),
  skills: z.array(z.string().uuid()).min(1).max(20),
  hourlyRate: z.number().positive().max(9999),
  maxDistance: z.number().positive().max(500).default(25),
  bio: z.string().max(500).optional(),
  experience: z.number().int().min(0).max(50).optional(),
  locationLat: z.number().min(-90).max(90),
  locationLng: z.number().min(-180).max(180)
});

export const WorkerProfileUpdateSchema = WorkerProfileCreateSchema.partial();

export const EmployerProfileCreateSchema = z.object({
  companyName: z.string().min(1).max(255),
  industry: z.string().max(100).optional(),
  description: z.string().max(1000).optional(),
  locationLat: z.number().min(-90).max(90).optional(),
  locationLng: z.number().min(-180).max(180).optional()
});
```

### `packages/shared-types/src/shift.schema.ts`

```typescript
import { z } from 'zod';

export const ShiftStatus = z.enum(['open', 'applied', 'filled', 'cancelled', 'completed']);

export const CreateShiftSchema = z.object({
  title: z.string().min(3).max(255),
  description: z.string().max(2000).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  hourlyRate: z.number().positive().max(9999),
  skills: z.array(z.string().uuid()).min(1).max(20),
  locationName: z.string().max(255).optional(),
  locationLat: z.number().min(-90).max(90),
  locationLng: z.number().min(-180).max(180)
}).refine(
  data => data.endTime > data.startTime,
  { message: 'endTime must be after startTime', path: ['endTime'] }
);

export const UpdateShiftSchema = CreateShiftSchema.partial();

export const ShiftQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  distance: z.coerce.number().positive().max(500).optional(),
  skills: z.string().optional(),
  rateMin: z.coerce.number().positive().optional(),
  rateMax: z.coerce.number().positive().optional(),
  status: ShiftStatus.default('open'),
  sort: z.enum(['date', 'rate', 'distance']).default('date'),
  order: z.enum(['asc', 'desc']).default('desc')
});

export const SwipeSchema = z.object({
  shiftId: z.string().uuid(),
  direction: z.enum(['left', 'right'])
});
```

### `packages/shared-types/src/message.schema.ts`

```typescript
import { z } from 'zod';

export const SendMessageSchema = z.object({
  content: z.string().min(1).max(2000).trim()
});

export const MessageQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(50),
  before: z.string().datetime().optional()
});
```

---

## Appendix B: Environment Variables

```bash
# .env.example

# App
NODE_ENV=development
PORT=4000
API_PREFIX=/api/v1
CORS_ORIGIN=http://localhost:3000

# Database
DATABASE_URL=postgres://shiftmatch:password@localhost:5432/shiftmatch
DATABASE_REPLICA_1_URL=postgres://shiftmatch:password@replica1:5432/shiftmatch
DATABASE_REPLICA_2_URL=postgres://shiftmatch:password@replica2:5432/shiftmatch
DATABASE_POOL_MIN=2
DATABASE_POOL_MAX=20

# Redis
REDIS_URL=redis://localhost:6379/0
REDIS_PASSWORD=

# JWT
JWT_ACCESS_SECRET=your-access-secret-min-32-chars
JWT_REFRESH_SECRET=your-refresh-secret-min-32-chars
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=30d

# Twilio
TWILIO_ACCOUNT_SID=ACxxxxxxxx
TWILIO_AUTH_TOKEN=your-auth-token
TWILIO_PHONE_NUMBER=+1234567890

# S3 / R2
S3_ENDPOINT=https://r2.cloudflarestorage.com
S3_REGION=auto
S3_ACCESS_KEY=your-access-key
S3_SECRET_KEY=your-secret-key
S3_BUCKET=shiftmatch-assets
CDN_URL=https://cdn.shiftmatch.app

# Push Notifications
FCM_SERVER_KEY=your-fcm-server-key
APNS_KEY_ID=your-key-id
APNS_TEAM_ID=your-team-id
APNS_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\n...

# Rate Limiting
RATE_LIMIT_API_MAX=100
RATE_LIMIT_API_WINDOW_MS=60000
RATE_LIMIT_SWIPE_MAX=100
RATE_LIMIT_SWIPE_WINDOW_MS=3600000
RATE_LIMIT_OTP_WINDOW_MS=60000

# Monitoring
SENTRY_DSN=https://xxx@sentry.io/yyy
DATADOG_API_KEY=your-datadog-key
```

---

## Appendix C: Quick Reference — All Routes

| Method | Path | Auth | Role | Rate Limit | Description |
|---|---|---|---|---|---|
| POST | `/auth/otp/request` | ✗ | — | 1/60s/phone | Request OTP |
| POST | `/auth/otp/verify` | ✗ | — | 5/300s/code | Verify OTP |
| POST | `/auth/refresh` | ✗ | — | 10/60s/IP | Refresh tokens |
| POST | `/auth/logout` | ✓ | Any | — | Revoke tokens |
| GET | `/users/me` | ✓ | Any | 30/60s | Get current user |
| PATCH | `/users/me` | ✓ | Any | 10/60s | Update profile |
| POST | `/users/me/avatar` | ✓ | Any | 5/60s | Upload avatar |
| POST | `/users/worker/profile` | ✓ | Any | 5/60s | Create worker profile |
| PATCH | `/users/worker/profile` | ✓ | Worker | 10/60s | Update worker profile |
| GET | `/users/employer/profile` | ✓ | Employer | 30/60s | Get employer profile |
| PATCH | `/users/employer/profile` | ✓ | Employer | 10/60s | Update employer profile |
| POST | `/shifts` | ✓ | Employer | 50/hour | Create shift |
| GET | `/shifts` | ✓ | Any | 30/60s | List shifts |
| GET | `/shifts/:id` | ✓ | Any | 30/60s | Get shift details |
| PATCH | `/shifts/:id` | ✓ | Employer(owner) | 10/60s | Update shift |
| DELETE | `/shifts/:id` | ✓ | Employer(owner) | 5/60s | Delete shift |
| POST | `/swipes` | ✓ | Worker | 100/hour | Record swipe |
| GET | `/matches` | ✓ | Any | 30/60s | List matches |
| GET | `/matches/:id/messages` | ✓ | Participant | 30/60s | Get messages |
| POST | `/matches/:id/messages` | ✓ | Participant | 6/60s/room | Send message |
| GET | `/health` | ✗ | — | — | Liveness check |
| GET | `/ready` | ✗ | — | — | Readiness check |
| GET | `/startup` | ✗ | — | — | Startup probe |

---

*End of Architecture Document — ShiftMatch V3 Backend*
