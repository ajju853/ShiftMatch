# =============================================================================
# ShiftMatch API — Multi-stage Dockerfile
# =============================================================================
#
# Targets:
#   production  — Optimized, minimal image for deployment
#   development — Hot-reload enabled for local development
# =============================================================================

# ── Base stage ──────────────────────────────────────────────────────────────
FROM node:20-alpine AS base

LABEL maintainer="ShiftMatch Team"
LABEL description="ShiftMatch V3 Backend API"

# Install necessary system dependencies
RUN apk add --no-cache tini curl

WORKDIR /app

# Copy package files first for better caching
COPY api/package*.json ./

# ── Dependencies stage ─────────────────────────────────────────────────────
FROM base AS dependencies

RUN npm ci --only=production --no-audit --no-fund

# Dev dependencies (for development target)
FROM dependencies AS dev-dependencies
RUN npm ci --no-audit --no-fund

# ── Production stage ───────────────────────────────────────────────────────
FROM base AS production

COPY --from=dependencies /app/node_modules ./node_modules
COPY api/ .

# Create a non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S appuser -u 1001 && \
    chown -R appuser:nodejs /app

USER appuser

EXPOSE 3000

ENTRYPOINT ["tini", "--"]
CMD ["node", "src/server.js"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -f http://localhost:3000/health || exit 1

# ── Development stage ─────────────────────────────────────────────────────
FROM base AS development

RUN npm install -g nodemon

COPY --from=dev-dependencies /app/node_modules ./node_modules
COPY api/ .

EXPOSE 3000

ENTRYPOINT ["tini", "--"]
CMD ["nodemon", "--legacy-watch", "src/server.js"]
