#!/usr/bin/env bash
# =============================================================================
# ShiftMatch V3 — Environment Setup Script
# =============================================================================
#
# Generates .env files aligned with the backend architecture.
#
# Usage:
#   ./scripts/setup-env.sh development     # Creates .env (local dev)
#   ./scripts/setup-env.sh staging         # Creates .env.staging
#   ./scripts/setup-env.sh production      # Creates .env.production
# =============================================================================

set -euo pipefail

ENV_TYPE="${1:-development}"

case "$ENV_TYPE" in
  development)
    echo "Creating .env for development..."
    cat > .env << 'ENVEOF'
# ═══════════════════════════════════════════════════════════════════════════
# ShiftMatch V3 — Development Environment
# ═══════════════════════════════════════════════════════════════════════════

# App
NODE_ENV=development
PORT=4000
API_PREFIX=/api/v1
CORS_ORIGIN=http://localhost:3000

# Database (PostgreSQL 16 + PostGIS via Docker Compose)
DATABASE_URL=postgres://shiftmatch:shiftmatch_dev@localhost:5432/shiftmatch
DATABASE_POOL_MIN=2
DATABASE_POOL_MAX=10

# Redis (via Docker Compose)
REDIS_URL=redis://localhost:6379/0
REDIS_PASSWORD=

# JWT
JWT_ACCESS_SECRET=dev-access-secret-change-in-production-min-32-chars!!
JWT_REFRESH_SECRET=dev-refresh-secret-change-in-production-min-32-chars!
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=30d

# Twilio — leave blank in dev, use Twilio test credentials
TWILIO_ACCOUNT_SID=AC00000000000000000000000000000000
TWILIO_AUTH_TOKEN=test-auth-token
TWILIO_PHONE_NUMBER=+15005550006

# S3 / Cloudflare R2
S3_ENDPOINT=http://localhost:9000
S3_REGION=auto
S3_ACCESS_KEY=minioadmin
S3_SECRET_KEY=minioadmin
S3_BUCKET=shiftmatch-assets-dev
CDN_URL=http://localhost:9000/shiftmatch-assets-dev

# Push Notifications
FCM_SERVER_KEY=
APNS_KEY_ID=
APNS_TEAM_ID=
APNS_PRIVATE_KEY=

# Rate Limiting
RATE_LIMIT_API_MAX=200
RATE_LIMIT_API_WINDOW_MS=60000
RATE_LIMIT_SWIPE_MAX=200
RATE_LIMIT_SWIPE_WINDOW_MS=3600000
RATE_LIMIT_OTP_MAX=5
RATE_LIMIT_OTP_WINDOW_MS=60000

# Monitoring
SENTRY_DSN=
LOG_LEVEL=debug

# Feature Flags
ENABLE_CRASH_REPORTING=false
ENABLE_ANALYTICS=false
ENVEOF
    ;;

  staging)
    echo "Creating .env.staging for staging..."
    cat > .env.staging << 'ENVEOF'
# ═══════════════════════════════════════════════════════════════════════════
# ShiftMatch V3 — Staging Environment
# ═══════════════════════════════════════════════════════════════════════════

# App
NODE_ENV=staging
PORT=4000
API_PREFIX=/api/v1
CORS_ORIGIN=https://staging.shiftmatch.app

# Database
DATABASE_URL=<replace-with-staging-database-url>
DATABASE_POOL_MIN=5
DATABASE_POOL_MAX=20

# Redis
REDIS_URL=<replace-with-staging-redis-url>

# JWT
JWT_ACCESS_SECRET=<replace-with-staging-access-secret>
JWT_REFRESH_SECRET=<replace-with-staging-refresh-secret>
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=30d

# Twilio
TWILIO_ACCOUNT_SID=<replace-with-twilio-sid>
TWILIO_AUTH_TOKEN=<replace-with-twilio-token>
TWILIO_PHONE_NUMBER=<replace-with-twilio-phone>

# S3 / R2
S3_ENDPOINT=https://r2.cloudflarestorage.com
S3_REGION=auto
S3_ACCESS_KEY=<replace-with-s3-key>
S3_SECRET_KEY=<replace-with-s3-secret>
S3_BUCKET=shiftmatch-assets-staging
CDN_URL=https://cdn-staging.shiftmatch.app

# Push Notifications
FCM_SERVER_KEY=<replace-with-fcm-key>

# Rate Limiting
RATE_LIMIT_API_MAX=150
RATE_LIMIT_API_WINDOW_MS=60000
RATE_LIMIT_SWIPE_MAX=150
RATE_LIMIT_SWIPE_WINDOW_MS=3600000

# Monitoring
SENTRY_DSN=<replace-with-sentry-dsn>
LOG_LEVEL=debug

# Feature Flags
ENABLE_CRASH_REPORTING=true
ENABLE_ANALYTICS=true
ENVEOF
    echo ""
    echo "⚠️  Edit .env.staging and fill in the secrets before using."
    ;;

  production)
    echo "Creating .env.production for production..."
    cat > .env.production << 'ENVEOF'
# ═══════════════════════════════════════════════════════════════════════════
# ShiftMatch V3 — Production Environment
# ═══════════════════════════════════════════════════════════════════════════

# App
NODE_ENV=production
PORT=4000
API_PREFIX=/api/v1
CORS_ORIGIN=https://shiftmatch.app

# Database
DATABASE_URL=<replace-with-production-database-url>
DATABASE_REPLICA_1_URL=<replace-with-production-replica-url>
DATABASE_POOL_MIN=10
DATABASE_POOL_MAX=50

# Redis
REDIS_URL=<replace-with-production-redis-url>

# JWT
JWT_ACCESS_SECRET=<replace-with-production-access-secret>
JWT_REFRESH_SECRET=<replace-with-production-refresh-secret>
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=30d

# Twilio
TWILIO_ACCOUNT_SID=<replace-with-twilio-sid>
TWILIO_AUTH_TOKEN=<replace-with-twilio-token>
TWILIO_PHONE_NUMBER=<replace-with-twilio-phone>

# S3 / R2
S3_ENDPOINT=https://r2.cloudflarestorage.com
S3_REGION=auto
S3_ACCESS_KEY=<replace-with-s3-key>
S3_SECRET_KEY=<replace-with-s3-secret>
S3_BUCKET=shiftmatch-assets-production
CDN_URL=https://cdn.shiftmatch.app

# Push Notifications
FCM_SERVER_KEY=<replace-with-fcm-key>
APNS_KEY_ID=<replace-with-apns-key-id>
APNS_TEAM_ID=<replace-with-apns-team-id>
APNS_PRIVATE_KEY=<replace-with-apns-private-key>

# Rate Limiting
RATE_LIMIT_API_MAX=100
RATE_LIMIT_API_WINDOW_MS=60000
RATE_LIMIT_SWIPE_MAX=100
RATE_LIMIT_SWIPE_WINDOW_MS=3600000
RATE_LIMIT_OTP_MAX=3
RATE_LIMIT_OTP_WINDOW_MS=60000

# Monitoring
SENTRY_DSN=<replace-with-sentry-dsn>
LOG_LEVEL=info

# Feature Flags
ENABLE_CRASH_REPORTING=true
ENABLE_ANALYTICS=true
ENVEOF
    echo ""
    echo "⚠️  Edit .env.production and fill in the secrets before using."
    ;;

  *)
    echo "Usage: $0 {development|staging|production}"
    exit 1
    ;;
esac

echo ""
echo "✅ Done. Created .env${ENV_TYPE:+.}${ENV_TYPE}"
echo ""
echo "Next steps:"
echo "  1. Edit the file to fill in your secrets"
echo "  2. For CI/CD, store each variable as a GitHub secret"
echo "  3. For Docker Compose: docker compose -f infra/docker/docker-compose.yml up -d"
