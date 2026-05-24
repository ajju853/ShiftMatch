# =============================================================================
# ShiftMatch V3 — Multi-service Dockerfile (NestJS Monorepo)
# =============================================================================
#
# Build args:
#   SERVICE — one of: auth-service, shift-service, message-service
#
# Targets:
#   production  — Optimized, minimal image
#   development — Hot-reload with nodemon
# =============================================================================

ARG SERVICE=auth-service

# ── Base stage ──────────────────────────────────────────────────────────────
FROM node:22-alpine AS base

LABEL maintainer="ShiftMatch Team"
LABEL description="ShiftMatch V3 Backend Service"

# Install system dependencies
RUN apk add --no-cache tini curl

WORKDIR /app

COPY package*.json tsconfig*.json ./
COPY packages/ ./packages/

# ── Dependencies stage ─────────────────────────────────────────────────────
FROM base AS dependencies

RUN npm ci --only=production --no-audit --no-fund

# Dev dependencies (for development target)
FROM dependencies AS dev-dependencies
RUN npm ci --no-audit --no-fund

# ── Production stage ───────────────────────────────────────────────────────
FROM base AS production

ARG SERVICE

COPY --from=dependencies /app/node_modules ./node_modules

# Copy the specific service
COPY apps/${SERVICE}/ ./apps/${SERVICE}/

# Build the service
RUN npm run build --workspace=${SERVICE}

# Cleanup dev dependencies
RUN npm prune --omit=dev

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S appuser -u 1001 && \
    chown -R appuser:nodejs /app

USER appuser

EXPOSE 4000

ENTRYPOINT ["tini", "--"]
CMD ["node", "apps/${SERVICE}/dist/main.js"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -f http://localhost:4000/health || exit 1

# ── Development stage ─────────────────────────────────────────────────────
FROM base AS development

ARG SERVICE

RUN npm install -g nodemon

COPY --from=dev-dependencies /app/node_modules ./node_modules

# Copy all apps (for workspace resolution)
COPY apps/ ./apps/

EXPOSE 4000

ENTRYPOINT ["tini", "--"]
CMD ["nodemon", "--legacy-watch", "apps/${SERVICE}/src/main.ts"]
