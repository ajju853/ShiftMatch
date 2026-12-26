# ShiftMatch V3 — DevOps Architecture & CI/CD Pipeline

> **Author:** DevOps Automator  
> **Date:** May 2026  
> **Status:** Fully automated with zero-downtime capability  
> **Monitoring:** Comprehensive observability and alerting active

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [CI/CD Pipeline](#2-cicd-pipeline)
3. [Fastlane Configuration](#3-fastlane-configuration)
4. [Environment & Secrets Management](#4-environment--secrets-management)
5. [Infrastructure as Code](#5-infrastructure-as-code)
6. [Deployment Target Comparison](#6-deployment-target-comparison)
7. [Monitoring & Alerting](#7-monitoring--alerting)
8. [OTA Updates (CodePush vs EAS)](#8-ota-updates-codepush-vs-eas)
9. [Runbooks](#9-runbooks)
10. [Security & Compliance](#10-security--compliance)

---

## 1. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         GitHub / VCS                                │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌───────────────────┐  │
│  │   PR CI  │  │  Release │  │ Security │  │  Release          │  │
│  │  .ci.yml │  │ .release │  │  Audit   │  │  GitHub Release   │  │
│  └──────────┘  └──────────┘  └──────────┘  └───────────────────┘  │
└──────────────────────┬──────────────────────────────────────────────┘
                       │
          ┌────────────┴────────────┐
          ▼                         ▼
┌──────────────────┐   ┌──────────────────────────┐
│   Fastlane CLI   │   │   Docker Build & Push    │
│  (Android Build) │   │   (API Backend Image)    │
│  + Sign + Upload │   │   → ECR / Artifact Reg   │
└──────┬───────────┘   └──────────┬───────────────┘
       │                          │
       ▼                          ▼
┌──────────────────┐   ┌──────────────────────────┐
│ Google Play      │   │   AWS ECS / Cloud Run    │
│ Console (Inter-  │   │   (Server Deployment)    │
│ nal Testing)     │   │   + RDS + Redis          │
└──────────────────┘   └──────────────────────────┘
       │
       ▼
┌──────────────────┐
│ Firebase App     │
│ Distribution     │
│ (Beta Testers)   │
└──────────────────┘

Observability Stack:
┌─────────┐ ┌───────────┐ ┌───────────┐ ┌────────┐
│ Sentry  │ │ Prometheus│ │ CloudWatch│ │ Grafana│
│ Crashes │ │ Metrics   │ │  Logs     │ │ Dashboards│
└─────────┘ └───────────┘ └───────────┘ └────────┘
```

### Tech Stack

| Component           | Technology                               |
|---------------------|------------------------------------------|
| **Mobile App**      | React Native (TypeScript)                |
| **Backend API**     | NestJS (Node.js 22 LTS, TypeScript)      |
| **Database**        | PostgreSQL 16 + PostGIS (geo-queries)    |
| **Cache / Queue**   | Redis 7 + BullMQ                         |
| **Runtime**         | Node.js 22 LTS                           |
| **CI/CD**           | GitHub Actions                           |
| **Mobile Build**    | Fastlane (Android)                       |
| **Container Reg.**  | ghcr.io (GitHub Container Registry)      |
| **Orchestration**   | Kubernetes (K8s) via Kustomize           |
| **Infra as Code**   | Terraform (AWS) / Cloud Build (GCP)      |
| **Compute (alt.)**  | AWS ECS Fargate OR Google Cloud Run      |
| **Monitoring**      | Sentry + Prometheus + Grafana + CloudWatch |
| **Logging**         | Winston (structured JSON)                |
| **OTA Updates**     | EAS Update (recommended)                 |

---

## 2. CI/CD Pipeline

### 2.1 Pull Request CI (`ci.yml`)

**Trigger:** Pull request to `main` or `develop`

| Stage | Tool | Timeout | Purpose |
|-------|------|---------|---------|
| Lint | ESLint + Prettier | 10m | Code style & quality |
| TypeScript | tsc --noEmit | 10m | Type safety |
| Unit Tests | Jest (coverage) | 15m | Logic verification |
| Android Build | Gradle assembleDebug | 30m | Build verification |
| Security Audit | npm audit / Snyk | 5m | Vulnerability check |
| API Smoke | Jest (API calls) | 10m | Integration check (optional) |

### 2.2 Release Pipeline (`release.yml`)

**Trigger:** Git tag `v*.*.*` or manual `workflow_dispatch`

```
Tag Push (v1.2.3)
    │
    ▼
┌──────────────┐
│   Validate   │── Runs full CI suite (reuses ci.yml)
└──────┬───────┘
       │
       ▼
┌──────────────┐
│    Build     │── Fastlane build_aab / build_apk
│  (Signed)    │── Decodes keystore from secret
└──────┬───────┘
       │
       ├────────────────────────────────────┐
       ▼                                    ▼
┌──────────────────┐              ┌──────────────────┐
│ Google Play      │              │ Firebase App     │
│ Internal Testing │              │ Distribution     │
└──────────────────┘              └──────────────────┘
       │                                    │
       └──────────────┬─────────────────────┘
                      ▼
             ┌──────────────────┐
             │ GitHub Release   │
             │ + Release Notes  │
             └──────────────────┘
```

### 2.3 Key GitHub Secrets Required

| Secret | Description | Source |
|--------|-------------|--------|
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded JKS keystore | `scripts/generate-keystore.sh` |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password | Generated by script |
| `ANDROID_KEY_ALIAS` | Key alias name | Generated by script |
| `ANDROID_KEY_PASSWORD` | Key password | Generated by script |
| `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | Play Console service account JSON | Google Cloud IAM |
| `FIREBASE_TOKEN` | Firebase CLI token | `firebase login:ci` |
| `FIREBASE_APP_ID` | Firebase app ID | Firebase Console |
| `ENV_PRODUCTION` | Production env vars | `scripts/setup-env.sh production` |
| `ENV_STAGING` | Staging env vars | `scripts/setup-env.sh staging` |
| `SLACK_WEBHOOK_URL` | Slack notification URL | Slack App config |

---

## 3. Fastlane Configuration

### 3.1 Lanes

| Fastlane Lane | Description |
|---------------|-------------|
| `build_aab` | Build signed Android App Bundle |
| `build_apk` | Build signed APK |
| `upload_play_store_internal` | Upload AAB to Play Console (Internal) |
| `upload_firebase` | Upload APK to Firebase App Distribution |
| `deploy_all` | Full pipeline: build + Play Store + Firebase |
| `run_tests` | Run Android unit tests |

### 3.2 Fastlane Directory Structure

```
fastlane/
├── Appfile          # Package + service account config
├── Fastfile         # Lane definitions
├── Matchfile        # Code signing strategy (iOS future)
├── Pluginfile       # Firebase plugin dependency
└── Gemfile          # Ruby gems
```

### 3.3 Code Signing Strategy

```
┌─────────────────────────────────────────────┐
│            Keystore Strategy                │
├─────────────────────────────────────────────┤
│                                             │
│  1. Generate keystore locally:              │
│     ./scripts/generate-keystore.sh          │
│                                             │
│  2. Encode as base64:                       │
│     base64 upload-keystore.jks              │
│                                             │
│  3. Store in GitHub Secret:                 │
│     ANDROID_KEYSTORE_BASE64                 │
│                                             │
│  4. CI pipeline decodes it at build time:   │
│     echo $SECRET | base64 -d > keystore.jks │
│                                             │
│  5. Fastlane injects via Gradle props:      │
│     android.injected.signing.*              │
│                                             │
│  ⚠️  NEVER commit keystore to git.          │
│  ⚠️  Add *.jks to .gitignore.               │
└─────────────────────────────────────────────┘
```

---

## 4. Environment & Secrets Management

### 4.1 Environment Files

| File | Purpose | Where Used |
|------|---------|------------|
| `.env` | Local development | `npm start` |
| `.env.staging` | Staging environment | CI/CD, Fastlane |
| `.env.production` | Production environment | CI/CD, Fastlane |

### 4.2 Secret Management in Production

```
┌──────────────────────────────────────────────────────────────┐
│                  Secret Storage Strategy                     │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  Option A: AWS Parameter Store (chosen for ECS)              │
│  ──────────────────────────────────────────────────          │
│  • /shiftmatch/DATABASE_URL   (SecureString)                 │
│  • /shiftmatch/REDIS_URL      (SecureString)                 │
│  • /shiftmatch/JWT_SECRET     (SecureString)                 │
│  • /shiftmatch/SENTRY_DSN     (SecureString)                 │
│                                                              │
│  ECS tasks read via IAM role → access only what they need.  │
│  SSM keys encrypted with KMS.                                │
│                                                              │
│  Option B: Google Secret Manager (for Cloud Run)             │
│  ──────────────────────────────────────────────────          │
│  • shiftmatch-database-url                                   │
│  • shiftmatch-redis-url                                      │
│  • shiftmatch-jwt-secret                                     │
│  • shiftmatch-sentry-dsn                                     │
│                                                              │
│  Cloud Run injects as environment variables at deploy time.  │
│                                                              │
│  CI Secrets (GitHub Encrypted):                              │
│  ───────────────────────────────────                         │
│  ANDROID_KEYSTORE_BASE64, GOOGLE_PLAY_SERVICE_ACCOUNT...     │
└──────────────────────────────────────────────────────────────┘
```

---

## 5. Infrastructure as Code

### 5.1 Local Development (Docker Compose)

```
infra/docker/
├── docker-compose.yml    # PostgreSQL, Redis, API + API-dev
├── api.Dockerfile        # Multi-stage Dockerfile (dev + prod)
└── init-db.sql           # DB init script
```

**Service mesh:**

```
┌──────────────┐     ┌──────────────┐
│  PostgreSQL  │◄────│  API Server  │
│   :5432      │     │   :3000      │
└──────────────┘     └──────┬───────┘
                            │
┌──────────────┐            │
│    Redis     │◄───────────┘
│   :6379      │
└──────────────┘
```

### 5.2 Production — AWS ECS (Terraform)

```
infra/ecs/terraform/
├── main.tf          # VPC, ECS, RDS, Redis, ALB, Auto-scaling
└── variables.tf     # Configurable parameters
```

**Architecture:**

```
        Users
          │
          ▼
    ┌──────────┐
    │  CloudFront (CDN) — optional future
    └────┬─────┘
         │
    ┌────▼─────┐
    │  ALB     │  (SSL termination)
    └────┬─────┘
         │
    ┌────▼──────────────────┐
    │  ECS Fargate Service  │
    │  (Auto-scales 2-10)   │
    │  API Containers       │
    └────┬──────────────────┘
         │
    ┌────┴─────┐    ┌──────────┐
    │  RDS     │    │  Redis   │
    │PostgreSQL│    │ElastiCache│
    └──────────┘    └──────────┘
```

---

## 6. Deployment Target Comparison

### 6.1 Cost Analysis (Monthly Estimates)

| Component | AWS ECS Fargate | Google Cloud Run | Traditional VPS |
|-----------|----------------|------------------|-----------------|
| **Compute (base)** | ~$35/mo (2 tasks × 0.5 vCPU + 1GB) | ~$20/mo (2 instances, 1 vCPU) | ~$10-15/mo (1 VPS) |
| **PostgreSQL** | ~$17/mo (db.t4g.micro, 20GB) | $10-20/mo (Cloud SQL mini) | Bundled in VPS |
| **Redis** | ~$15/mo (cache.t4g.micro) | ~$15/mo (Memorystore) | Bundled or self-hosted |
| **ALB / LB** | ~$22/mo (ALB base + data) | $0 (included in Cloud Run) | N/A (reverse proxy) |
| **Container Registry** | ~$1/mo (ECR) | ~$1/mo (Artifact Registry) | N/A |
| **NAT Gateway** | ~$32/mo | $0 (Cloud Run uses VPC egress) | N/A |
| **Logging** | ~$5/mo (CloudWatch) | ~$3/mo (Cloud Logging) | ~$2/mo (self-hosted) |
| **Total Estimate** | **~$127+/mo** | **~$49-61/mo** | **~$15-25/mo** |

### 6.2 Scaling Characteristics

| Scenario | Users | API Requests/sec | AWS ECS | Cloud Run | VPS |
|----------|-------|-----------------|---------|-----------|-----|
| **Launch** | 1,000 | ~5 req/s | 2 tasks (0.5 vCPU) | 2 min instances | 1 VPS (2 vCPU) |
| **Growth** | 10,000 | ~50 req/s | 4 tasks (1 vCPU) | 4-8 instances | 2-3 VPS + LB |
| **Scale** | 100,000 | ~500 req/s | 10 tasks (2 vCPU) | 20-50 instances | 5+ VPS cluster |

### 6.3 Recommendation

| Phase | Recommendation | Rationale |
|-------|---------------|-----------|
| **MVP / 0-1K users** | **VPS (DigitalOcean / Linode)** | $15-25/mo, simple setup, single server with Docker Compose |
| **Growth / 1K-10K users** | **Google Cloud Run** | Serverless, scales to zero, no infra management, great dev UX |
| **Scale / 10K-100K+ users** | **AWS ECS Fargate** | Full control, VPC isolation, RDS + ElastiCache managed services, enterprise compliance |

**Our recommendation for ShiftMatch:** Start with **Google Cloud Run** — it hits the sweet spot of cost-effectiveness, minimal ops overhead, and auto-scaling capabilities. The serverless model means you only pay for what you use, and the integrated Cloud Build + Secret Manager workflow is seamless for a React Native + Node.js stack.

---

## 7. Monitoring & Alerting

### 7.1 Observability Stack

```
┌──────────────────────────────────────────────────────────────────┐
│                    Observability Stack                           │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────┐    ┌─────────────┐    ┌───────────────────┐       │
│  │  Sentry  │    │  Prometheus │    │ CloudWatch/Cloud  │       │
│  │ Crashes  │    │  Metrics    │    │ Logging           │       │
│  │ Errors   │    │  + Grafana  │    │ (structured logs) │       │
│  └────┬─────┘    └──────┬──────┘    └────────┬──────────┘       │
│       │                 │                    │                  │
│       └──────────┬──────┴────────────────────┘                  │
│                  │                                               │
│          ┌───────▼────────┐                                      │
│          │  Alertmanager  │                                      │
│          └───────┬────────┘                                      │
│                  │                                               │
│          ┌───────┴────────┐                                      │
│          │  Slack + PD    │                                      │
│          └────────────────┘                                      │
└──────────────────────────────────────────────────────────────────┘
```

### 7.2 Sentry Setup (Crash Reporting)

**React Native Client:**
```
@sentry/react-native setup:
  - DSN from sentry.io project
  - Environment: development / staging / production
  - Traces sample rate: 20% (production), 100% (dev)
  - Session replay enabled
  - Attach screenshots on crash
```

**Node.js Backend:**
```
@sentry/node setup:
  - DSN from sentry.io project
  - HTTP request tracing integration
  - Error grouping by fingerprint
```

### 7.3 Alert Thresholds

| Alert | Metric | Threshold | Severity | Channel |
|-------|--------|-----------|----------|---------|
| **Crash-free Rate** | Sentry crash-free sessions | < 99.5% over 1h | **CRITICAL** | Mobile Slack + PagerDuty |
| **Error Rate** | HTTP 5xx ratio | > 5% over 5m | **CRITICAL** | Backend Slack + PD |
| **Response Time** | p95 latency | > 500ms over 5m | Warning | Backend Slack |
| **Instance Down** | up == 0 | 1 minute | **CRITICAL** | Backend Slack + PD |
| **CPU Usage** | avg CPU > 80% | 10 minutes | Warning | Backend Slack |
| **Memory Usage** | > 85% | 10 minutes | Warning | Backend Slack |
| **Disk Space** | < 10% free | 5 minutes | **CRITICAL** | Backend Slack + PD |
| **PostgreSQL Down** | pg_up == 0 | 1 minute | **CRITICAL** | Backend Slack + PD |
| **Redis Memory** | > 85% of max | 5 minutes | Warning | Backend Slack |

### 7.4 Dashboard Recommendations

| Dashboard | Panels | Tool |
|-----------|--------|------|
| **Mobile App Health** | Crash-free rate, Error count, DAU, Session duration | Sentry |
| **API Performance** | Request rate, Latency (p50/p95/p99), Error rate, Status codes | Grafana |
| **Infrastructure** | CPU, Memory, Disk, Network I/O, Instance count | Grafana |
| **Database** | Connections, Query performance, Replication lag, Cache hit ratio | Grafana |
| **Business** | Active users, Shifts matched, Revenue events (custom metrics) | Grafana |

---

## 8. OTA Updates (CodePush vs EAS Update)

### 8.1 Comparison

| Feature | CodePush (Microsoft) | EAS Update (Expo) |
|---------|---------------------|-------------------|
| **Platform** | React Native only | React Native (Expo + bare) |
| **Bundle updates** | JS bundle only | JS bundle + assets |
| **Rollback** | Manual via CLI | Automatic + manual |
| **Branching** | Staging / Production | Channel-based (channels) |
| **Version targeting** | SemVer ranges | Platform version + channel |
| **Distribution** | Self-hosted or App Center | EAS servers |
| **Pricing** | Free (App Center) | Free tier (30 updates/mo) |
| **Ease of setup** | Moderate | Easy (if using Expo) |
| **GitHub Actions integration** | App Center CLI | `eas update` CLI |

### 8.2 Recommendation

> **Use EAS Update** — it's the modern approach, tightly integrated with the React Native ecosystem, supports asset bundling, has robust channel/rollback management, and is actively maintained by Expo. CodePush is legacy (App Center is being deprecated).

### 8.3 OTA vs App Store Update Decision Matrix

| Scenario | Method | Rationale |
|----------|--------|-----------|
| Bug fix (JS-only) | **OTA** | Instant delivery, no review |
| UI change (JS/TS) | **OTA** | Bundle update, immediate |
| Native module change | **App Store** | Requires native compilation |
| Safety-critical fix | **App Store + OTA fallback** | App Store for core, OTA for UI |
| New feature (minor) | **OTA** | Fast iteration cycle |
| New feature (major) | **App Store** | Requires full testing + review |
| Security patch | **OTA first, App Store follow** | Fix now, full release later |
| A/B test | **OTA** | Channel-based targeting |

### 8.4 Rollback Strategy

```
┌──────────────────────────────────────────────────────────────────┐
│                    OTA Rollback Strategy                        │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│  1. Detection:                                                   │
│     • Sentry crash rate spike > 99.5% threshold                  │
│     • Custom event: "ota_update:failed" logged on client         │
│     • Manual report from QA/testers                              │
│                                                                  │
│  2. Automated rollback (via alert trigger):                      │
│     • If crash-free rate drops below 99.0% within 1h of update: │
│       - GitHub Actions workflow triggered via webhook           │
│       - `eas update:rollback --channel production --to <prev>`  │
│       - Slack notification sent to #alerts-mobile               │
│                                                                  │
│  3. Manual rollback:                                             │
│     eas channel:edit production --branch <previous-branch>       │
│     OR                                                            │
│     eas update:rollback --channel production                     │
│                                                                  │
│  4. Post-rollback:                                               │
│     • Pin the bad update in Sentry (ignore future events)        │
│     • Create hotfix branch from the rolled-back commit           │
│     • Deploy fix after testing                                    │
│                                                                  │
│  Channel Strategy:                                               │
│  ────────────────                                                │
│  production ──► latest stable branch only                        │
│  staging    ──► release candidates, QA testing                   │
│  develop    ──► feature branches, dev testing                    │
│  beta       ──► TestFlight-like, invited testers                 │
│                                                                  │
│  Each channel points to a specific git branch. Rollback =        │
│  point channel to a previous known-good branch/commit.           │
└──────────────────────────────────────────────────────────────────┘
```

---

## 9. Runbooks

### 9.1 First-Time Setup

```bash
# 1. Clone and install
git clone https://github.com/shiftmatch/shiftmatch-v3.git
cd shiftmatch-v3
npm install

# 2. Create local environment
./scripts/setup-env.sh development

# 3. Start infrastructure
docker compose -f infra/docker/docker-compose.yml up -d postgres redis

# 4. Run migrations
npx prisma migrate dev  # or whatever ORM you use

# 5. Start development
npx react-native start
npx react-native run-android
```

### 9.2 Making a Release

```bash
# 1. Create a release branch
git checkout -b release/v1.2.3 develop

# 2. Bump version
npm version 1.2.3

# 3. Create tag (triggers release pipeline)
git tag -a v1.2.3 -m "Release v1.2.3"
git push origin v1.2.3
```

### 9.3 Emergency Hotfix

```bash
# 1. Branch from production tag
git checkout -b hotfix/crash-fix v1.2.3

# 2. Fix the issue, commit

# 3. Bump patch version
npm version 1.2.4

# 4. Push tag to trigger release
git tag -a v1.2.4 -m "Hotfix v1.2.4"
git push origin v1.2.4

# 5. If JS-only change, also push OTA update
eas update --branch production --message "Hotfix v1.2.4"
```

### 9.4 Incident Response

```
CRITICAL Alert Received
    │
    ├─ Is instance down?
    │   ├─ Yes → Check CloudWatch / Cloud Logging
    │   │        → Roll back ECS/Cloud Run to previous version
    │   │        → Investigate logs
    │   └─ No  → Continue
    │
    ├─ Is crash rate elevated?
    │   ├─ Yes → Check Sentry for new error
    │   │        → OTA rollback if recent update
    │   │        → App Store hotfix for native crashes
    │   └─ No  → Continue
    │
    └─ Is latency high?
        ├─ Yes → Check database query performance
        │        → Check Redis cache hit ratio
        │        → Scale up instances
        └─ No  → Monitor and close
```

### 9.5 Rollback Procedure (Full App Store)

```bash
# 1. Identify the bad version
# 2. Go to Google Play Console → Internal Testing
# 3. Promote a previous good build to internal
# 4. OR upload the previous APK/AAB from GitHub Releases
# 5. Communicate with testers via Slack
```

---

## 10. Security & Compliance

### 10.1 Pipeline Security Gates

```
Commit → PR
  ├── ESLint (code quality)
  ├── tsc (type safety)
  ├── Jest (test coverage)
  ├── npm audit (vulnerability)
  ├── Snyk (SAST/SCA) ← optional
  └── Branch protection (required reviews)
        │
        ▼
  Merge → main
        │
        ▼
  Tag → Release
  ├── Build signed artifact
  ├── Upload to Play Console (draft)
  └── Upload to Firebase
```

### 10.2 Secrets Protection

- **No secrets in code** — blocked by `.gitignore` + pre-commit hooks
- **All secrets encrypted at rest** — GitHub Secrets, AWS SSM KMS, Google Secret Manager
- **Least privilege IAM** — ECS/Cloud Run roles only have access to their required secrets
- **Keystore** — never committed, decoded from base64 at build time only

### 10.3 Compliance Checklist

| Requirement | Implementation |
|-------------|---------------|
| **Audit Trail** | GitHub Actions logs, CloudTrail/Audit Logs, Sentry history |
| **Access Control** | Branch protection, required PR reviews, IAM roles |
| **Data Encryption** | RDS/Cloud SQL encrypted at rest, ALB HTTPS, secrets encrypted |
| **Backup & Recovery** | RDS automated backups (30 days), snapshot before migration |
| **Vulnerability Scanning** | npm audit in CI, Snyk/Trivy optional |
| **Dependency Management** | Dependabot auto-PRs for vulnerable deps |
| **Incident Response** | Alertmanager → Slack + PagerDuty, runbooks documented |

---

## Directory Structure

```
D:\Shiftmatch 1\
│
├── .github/
│   └── workflows/
│       ├── ci.yml                 # PR checks: lint, ts, jest, build
│       └── release.yml            # Tag-based release pipeline
│
├── fastlane/
│   ├── Appfile                    # Fastlane app config
│   ├── Fastfile                   # Build + deploy lanes
│   ├── Matchfile                  # Code signing strategy
│   ├── Pluginfile                 # Firebase plugin
│   └── Gemfile                    # Ruby dependencies
│
├── infra/
│   ├── docker/
│   │   ├── docker-compose.yml     # Local dev stack (PostGIS + Redis + 3 microservices)
│   │   ├── services.Dockerfile    # Multi-service NestJS Dockerfile
│   │   └── init-db.sql            # DB init script
│   ├── k8s/
│   │   ├── kustomization.yaml     # Root Kustomize config
│   │   ├── base/
│   │   │   ├── namespace.yaml
│   │   │   ├── auth-service/      # Deployment + Service + HPA (port 4000)
│   │   │   ├── shift-service/     # Deployment + Service + HPA (port 4000)
│   │   │   └── message-service/   # Deployment + Service + HPA (port 4000, WS)
│   │   └── overlays/
│   │       ├── production/        # 3-4 replicas, prod config
│   │       └── staging/           # 1 replica, staging config
│   ├── ecs/
│   │   ├── ecs-task-definition.json   # ECS Fargate task (port 4000)
│   │   └── terraform/
│   │       ├── main.tf                # AWS infra: VPC, ECS, RDS, Redis, ALB
│   │       └── variables.tf           # Terraform variables
│   ├── cloud-run/
│   │   └── cloudbuild.yaml        # Cloud Run deployment (GC build)
│   └── monitoring/
│       ├── prometheus.yml         # Scrape configs (3 services on 4000)
│       ├── alert-rules.yml        # Alert thresholds
│       ├── alertmanager.yml       # Slack + PagerDuty routing
│       └── sentry-setup.js        # Sentry config (RN + NestJS)
│
├── scripts/
│   ├── setup-env.sh               # Full env generator (23+ vars)
│   └── generate-keystore.sh       # Android keystore creation
│
└── docs/
    └── DEVOPS-ARCHITECTURE.md     # This file (living document)
```

---

> **DevOps Automator**  
> *"Automate everything, monitor everything, and always have a rollback."*
