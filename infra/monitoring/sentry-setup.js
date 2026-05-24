// =============================================================================
// Sentry Configuration — ShiftMatch V3 (React Native + Node.js API)
// =============================================================================
//
// This file documents the Sentry setup for error tracking and performance
// monitoring across both the React Native mobile app and the backend API.
//
// Install:
//   npm install @sentry/react-native @sentry/node
//   npx sentry-wizard -i reactNative
//
// React Native setup is in src/monitoring/sentry.ts.
// Backend setup is in api/src/monitoring/sentry.ts.
// =============================================================================

// ── React Native Client Config ─────────────────────────────────────────────
const reactNativeSentryConfig = {
  dsn: process.env.SENTRY_DSN || "__SENTRY_DSN__",

  // Environment: 'development', 'staging', 'production'
  environment: process.env.NODE_ENV || "development",

  // Release version — auto-detected from package.json
  release: `shiftmatch@${require("../../package.json").version}`,

  // Automatically track native crashes
  enableNativeCrashHandling: true,

  // Track app lifecycle events
  autoSessionTracking: true,

  // Session replay (for debugging crashes)
  sessionReplay: true,

  // Performance monitoring — sample rate for traces
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.2 : 1.0,

  // Profile capture (React Native)
  profilesSampleRate: 0.5,

  // Attach screenshots on crash
  attachScreenshot: true,

  // Breadcrumb tracking
  maxBreadcrumbs: 100,

  // Ignore specific errors (e.g., network timeouts)
  ignoreErrors: [
    "Network request failed",
    "Aborted",
    "AbortError",
    "Cancelled",
    "ChunkLoadError",
  ],

  // Deny specific URLs from being reported
  denyUrls: [],
};

// ── Node.js Backend Config ─────────────────────────────────────────────────
const backendSentryConfig = {
  dsn: process.env.SENTRY_DSN || "__SENTRY_DSN__",
  environment: process.env.NODE_ENV || "development",
  release: `shiftmatch-api@${require("../../package.json").version}`,

  // Performance monitoring
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,

  // Capture request bodies for debugging (sanitized)
  sendDefaultPii: false,

  // Integrations
  integrations: [
    // HTTP request tracing
    ...(process.env.NODE_ENV === "production"
      ? [require("@sentry/integrations").Http({ breadcrumbs: true, tracing: true })]
      : []),
  ],
};

// ── Alert Thresholds (configured via Sentry UI or Terraform) ──────────────
//
// When crash-free rate drops below threshold, Sentry sends webhook → Alertmanager → Slack
//
// Mobile App:
//   - Issue Alert:     Any new error type → #alerts-mobile
//   - Crash Rate:      Crash-free rate < 99.5% over 1 hour → CRITICAL → #alerts-mobile + PagerDuty
//   - Regression:      Previously resolved error reappears → #alerts-mobile
//
// Backend API:
//   - Issue Alert:     Any 5xx error > 10 times in 5 minutes → #alerts-backend
//   - Performance:     p95 response time > 1s → #alerts-backend
//   - Error Rate:      Error rate > 5% over 5 minutes → CRITICAL → #alerts-backend + PagerDuty

module.exports = {
  reactNativeSentryConfig,
  backendSentryConfig,
};
