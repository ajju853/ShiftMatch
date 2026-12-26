# ShiftMatch — Technology Research (for THIS repo)

Date: 2026-12-26 · Repo as read: React Native 0.73.4 + React 18.2 + react-native-web 0.21.2
+ webpack (index.web.js), Zustand, React Navigation 6, Keychain; FastAPI backend
(89 tests per coordinator; gap analysis counted 45 earlier — re-verify), SQLAlchemy,
Postgres target, chat REST+WebSocket, Razorpay-shaped sandbox, MSG91 adapter, FCM stub.
**Principle: no stack replacement without justification.** Solo, near-zero budget.

## 1. React Native / Expo / Android
- **[Evidence]** RN 0.73 = Expo SDK 50's RN version. New Architecture: default from 0.76,
  Legacy last allowed on 0.81 / Expo SDK 54, New-Architecture-only from 0.82.
  https://www.reactnative.com/react-native-new-architecture (reviewed Dec 2026, read 2026-12-26);
  https://www.codebaiz.com/blogs/react-native-new-architecture-migration (secondary).
- Repo is bare RN (no `expo` dependency in package.json as read), no android/ios folders
  yet per MASTER_PLAN Phase 5/10. Options:
  a) **Stay bare RN 0.73.4, generate android/ from matching template** — least churn now;
     upgrade path 0.73→0.81 (enable New Arch, test) → later, as a planned phase, not launch-week.
  b) **Adopt Expo (SDK 50 for 0.73, or jump)** — EAS builds/updates, config plugins,
     prebuild; but migration + EAS free-tier limits + learning cost for a solo dev mid-Phase-8.
  Recommendation: (a) for launch; evaluate Expo only if Android build/signing/OTA pain is
  measured. Do not upgrade RN and redesign UI in the same phase.
- Android-first (India market); iOS deferred (gap analysis P3). Permissions minimal:
  internet, notifications, coarse location only if used. Release signing documented,
  no keystore committed. Play: privacy policy, account deletion (in-app + web URL),
  Data Safety incl. SDKs.
- Low-end Android: Hermes (default), list virtualisation, image thumbnails, ≥44dp targets,
  dynamic type, accessibility labels (GAP-031 — currently zero labels per gap grep).

## 2. RN Web vs separate web (this repo)
- Current: one RN codebase → Android + RN Web via webpack; admin in RN-web app (Phase 4).
- **Keep RN Web for employer/admin** [Recommendation]: shared components/API client/types,
  solo-dev leverage; employer bulk actions need responsive tables/forms — verify Phase 8
  redesign handles desktop widths (docs/ui/RESPONSIVE_DESIGN_SPEC.md) rather than assuming.
- Separate Next.js/React web only if: SEO/public shift pages, employer acquisition landing
  pages, or admin complexity outgrows RN Web. A static marketing + privacy/deletion site
  can be plain HTML on the same VPS — no framework needed.
- Worker web: parity for viewing/responding is cheap via RN Web; primary worker surface
  remains Android app + push. See MOBILE_WEB_FEATURE_MATRIX.md.

## 3. FastAPI / Postgres
- Keep FastAPI + SQLAlchemy + Postgres. Sync SQLAlchemy + single process is adequate for
  corridor scale; document ceiling and scale-out triggers (GAP-030). Feed currently scores
  all open shifts in Python — SQL pre-filter + bounded candidate set (GAP-013) before any cache.
- Migrations for every DB change; test downgrade/rollback (Phase 13 audit area 18).
- API: explicit DTOs only, strict inputs, error envelope/codes, `/api/v1` prefix before
  Play release freezes old clients (GAP-027), Idempotency-Key on POST /shifts, /disputes,
  pay/initiate (GAP-009), contract tests on actual responses.
- Timezone: single Asia/Kolkata helper everywhere (GAP-001) — IST is a correctness issue,
  not localisation polish.

## 4. Realtime, notifications, background jobs
- Chat: REST + WebSocket in-process is fine single-instance; token-in-query is a known
  risk (G6) — prefer short-lived ticket/header auth where client allows; persist before broadcast.
- Notifications: in-app rows + preferences exist; push is FCM stub, no device-token table.
  Launch needs: device-token registration/pruning, FCM send, transactional outbox
  (domain change + outbox row atomic, dispatcher retries/backoff/dead-letter — GAP-008).
  Push must never announce a rolled-back transaction.
- Jobs: cron/systemd timer or APScheduler in-process (NOT Celery/Redis yet) for match
  expiry, reconfirm reminders, purges, invoice reminders; idempotent + advisory lock +
  run log (GAP-007). Full event bus/Kafka: explicitly P3 (GAP-036).
- WhatsApp fallback: credible for reconfirm/promotion alerts in India, but requires
  WhatsApp Business API, template approval, consent, per-message cost (~₹0.115 + GST
  secondary estimate, prior report §8). P2 after FCM works; never sole channel for safety.

## 5. Maps / geolocation
- v1 needs area/pincode + optional lat/lng, not a maps SDK. Distance in score (25 pts)
  can use haversine on stored coords. Exact venue pin only after accept (GAP-037);
  worker coords never persisted/logged.
- If maps added: OpenStreetMap tiles/Leaflet (web) + platform maps (Android) vs Google
  Maps billing risk on zero budget — decide with usage caps; geocoding cached server-side.
  No background location tracking — disproportionate for shift matching, DPDP/Play risk.

## 6. Storage / media
- Local disk + /uploads breaks on ephemeral/multi-instance and retains EXIF GPS.
  Move to S3-compatible object storage (Cloudflare R2 / Backblaze free tiers fit budget —
  verify current limits before committing), Pillow re-encode strips EXIF + thumbnails,
  magic-byte validation, delete on replace/account-delete (GAP-026).

## 7. Auth / security
- Phone OTP (MSG91 adapter exists; DLT/sender/template pending — allow days-weeks).
  MSG91 ₹0.25/OTP at 5k + GST verified live 2026-12-26 in prior report; Firebase Phone
  Auth ~$0.07/SMS India and Twilio Verify ~₹12/verified are non-starters at scale.
  Rate-limit per number/IP, long sessions (workers won't re-OTP daily; you pay each time).
- JWT access 30m + refresh 30d rotation, hashed jti; Keychain storage client-side
  (fix token-overwrite bug class); role/ownership checks every endpoint (IDOR matrix);
  admin never self-registers; suspended/deleted blocked at OTP/refresh/token.
- OWASP ASVS/API Top 10/MASVS audit per mission; secrets via env, never committed;
  webhook HMAC + amount/currency/state guards (GAP-004); upload validation; CORS allowlist;
  no OTP/PII in prod logs (GAP-029).

## 8. India payments
- Razorpay standard domestic: 2% + 18% GST on fee (2.36% effective), no setup/AMC;
  UPI also 2% platform fee on standard plan; settlement T+2; new-merchant 0% platform
  fee offer (activated ≥1 Jul 2026, first ₹5 lakh/90 days, GST not waived) — verify
  eligibility at onboarding. https://razorpay.com/blog/razorpay-payment-gateway-pricing-explained/
  (read 2026-12-26); secondary cross-check https://scalesaathi.in/guides/razorpay-charges/
  (checked 18 Nov 2026 by that site).
- On ₹199 fee, gateway cost ≈ ₹4.70 — immaterial vs collection failure. Optimise for
  successful collection (UPI, payment links, reminders, credit hold GAP-040), not MDR.
- No wage routing/payouts in v1 → no payout licensing/TDS-on-wages scope; employer fee
  invoicing still needs GST treatment (legal doc). Sandbox→live behind GAP-004 guards.

## 9. Testing / CI-CD
- Backend pytest (contract + authz matrix + concurrency: parallel accepts ≤ slots),
  Jest + tsc + lint frontend, E2E smoke worker/employer/admin against real backend.
- CI: workflow trigger must target `master` (known pending manual fix — GitHub App lacks
  workflows permission); backend pytest in CI. No fake builds: Android APK only if SDK present.
- Load test seeded DB, measured p50/p95/p99 before any cache/scale claim (GAP-025/030).

## 10. Deployment / monitoring (zero-budget realistic)
- Single VPS (Hetzner ~$7/mo class) app+Postgres, or Railway ~$10–22; Supabase Pro $25
  if managed Postgres preferred (prior report §8, prices verified/index 2026-12-26).
  Caddy/Nginx TLS, prod docker-compose, env checklist.
- Backups: daily pg_dump off-box + **actually tested restore**, RPO ≤24h/RTO ≤4h (GAP-035).
- Observability: Sentry free tier or GlitchTip, uptime check, /health = DB ping,
  request IDs (GAP-029). Feature flags/kill switches DB-backed (GAP-028).

## 11. Explicitly not now
Kafka/microservices, Redis cache tier, ML recommendations, multi-tenancy, iOS,
public web marketplace/SEO, wage payouts, background location. Each needs measured
need + Ajju approval (cost/legal) before adoption.
