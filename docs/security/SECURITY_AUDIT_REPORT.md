# ShiftMatch — Security Audit Report (Phase 12)

Date: 2026-12-26 · Branch: `feat/complete-product` · Base: `43a4d4a`
Scope: local code audit of `backend/app` (FastAPI), `src/` (RN/web client),
`android/`, `infra/`, dependency manifests. Method: manual code review of
every router + targeted regression tests (`backend/tests/test_phase12_security.py`,
25 tests). Baselines: backend pytest 412, Jest 85.

**This is an internal audit, not an external penetration test.** An
independent pentest (and a DAST run against a deployed staging build) is
required before production launch — see Residual Risks.

## Release gate verdict

**PASS_WITH_ACCEPTED_RISK** — no unresolved Critical/High finding remains.
1 Critical + 4 High findings were fixed and regression-tested. Medium/Low
residuals are documented below with owners; none is a known authz bypass or
sensitive-data exposure.

| ID | Severity | Title | Status |
|---|---|---|---|
| SEC-01 | Critical | Prod booted on known dev secrets / CORS `*` / dev SMS | Fixed |
| SEC-02 | High | CORS credentials+`*`, no security headers, docs in prod | Fixed |
| SEC-03 | High | Session revocation gaps (logout/suspend/refresh-reuse/JWT claims) | Fixed |
| SEC-04 | High | OTP race/replay, no per-IP throttle | Fixed |
| SEC-05 | — | Mass assignment / privilege escalation | Verified, no defect |
| SEC-06 | High | WebSocket auth only at handshake | Fixed |
| SEC-07 | Medium | Function-level authz/state guards (moderate, report, dispute refs); core IDOR clean | Fixed |
| SEC-08 | Medium | Sensitive exposure: fee→worker, conflict leak, audit phone, notification data, PII in logs | Fixed |
| SEC-09 | Medium | Push token shared across accounts | Fixed |
| SEC-10 | Medium | Webhook malformed-shape 500s, bool amount, unbounded body | Fixed |
| SEC-11 | Medium | Upload polyglot trailing payload, unbounded bodies, venue move after confirm | Fixed |
| SEC-12 | Medium | Supply chain: scanners unavailable, unpinned ranges, python-jose/ecdsa | Partially fixed / accepted |
| SEC-13 | Low | Client/MASVS residuals (WS token in query, AsyncStorage profile) | Accepted, documented |
| SEC-14 | High | DPDP: no export, suspended erasure blocked, weak erasure/retention | Fixed |

## Findings detail

### SEC-01 Critical — production default secrets
- Repro: `ENV=prod` with no other env booted fine; JWT secret, Razorpay
  webhook secret and CORS were known dev defaults from source. Anyone could
  forge an admin JWT or a `payment.captured` webhook. `infra/` configs set
  `JWT_ACCESS_SECRET` (a name the app never reads), making this likely, and
  `backend/docker-compose.yml` shipped placeholder secrets with `ENV=prod`.
- Impact: full admin takeover / fake paid invoices on a naive deploy.
- Root cause: dev-convenience defaults, no prod guard (KNOWN_ISSUES G3).
- Fix: `Settings._fail_closed_in_prod` — prod refuses to boot unless JWT
  secret ≥32 random chars, explicit CORS origins, MSG91 configured, real
  webhook secret; `ENV` restricted to dev|prod; HS256 pinned; token/OTP
  lifetimes bounded. Compose now requires secrets via `${VAR:?}`; Dockerfile
  runs non-root.
- Test: `test_sec01_prod_refuses_dev_defaults`. Status: **Fixed**.

### SEC-02 High — CORS/headers/docs
- Repro: `allow_origins=["*"], allow_credentials=True, methods/headers=["*"]`;
  no security headers; `/docs`+OpenAPI published in every env; API PII
  responses cacheable.
- Fix: credentials off (Bearer auth, no cookies → CSRF N/A, documented),
  explicit methods/headers, `X-Total-Count` exposed; middleware adds
  nosniff/frame-deny/referrer/permissions/CORP, CSP `default-src 'none'`
  (non-docs), `Cache-Control: no-store`, HSTS in prod; docs/OpenAPI dev-only;
  3MB body cap (413).
- Test: `test_sec02_security_headers_cors_and_body_cap`. Status: **Fixed**.

### SEC-03 High — session lifecycle
- Repro: logout left the access token valid ≤30min; suspension did not
  revoke refresh tokens and unsuspend revived old access tokens; refresh
  rotation reuse only 401'd (theft undetected, family alive); JWTs had no
  iss/aud and algorithm came from config. Parallel refresh could replay.
- Fix: iss/aud/exp/iat/sub/jti required, HS256 pinned in code; `token_version`
  claim bumped on suspend/delete (old tokens die permanently); refresh
  tokens revoked on suspend; reuse of a rotated refresh token revokes the
  whole family; logout denylists the access jti (`revoked_access_tokens`);
  auth mutations serialised (`auth_lock`). Suspended users still get 403
  (contract), revoked-after-unsuspend gets 401.
- Tests: `test_sec03_*` (4). Status: **Fixed**. Note: pre-Phase-12 tokens
  are invalidated (re-login) — acceptable pre-launch.

### SEC-04 High — OTP abuse
- Repro: request/verify were check-then-act without serialisation (parallel
  guesses bypassed attempt cap; parallel correct OTP minted many sessions;
  parallel requests bypassed the 3/10min cap); a correct OTP for a
  suspended/deleted/role-less account was not consumed (replayable); new OTP
  did not supersede old rows explicitly; no per-IP throttle (SMS bombing
  across many phones from one IP). Enumeration: request response is uniform;
  verify only distinguishes status after a correct code — accepted.
- Fix: `auth_serialized` on all auth mutations; new OTP supersedes prior
  unconsumed; correct code consumed on every outcome; constant-time hash
  compare; per-IP limits (request 60/10min, verify 120/10min, socket peer
  only — X-Forwarded-For never trusted).
- Tests: `test_sec04_*` (2). Status: **Fixed**. Residual: distributed
  SMS bombing needs provider-side limits/CAPTCHA at launch (Medium, owner Ajju).

### SEC-05 Verified — mass assignment / privilege escalation
- `StrictModel(extra=forbid)` on all inputs; profile patch role-scoped;
  worker→employer→admin escalation attempts (patch `role/is_verified/phone/
  token_version/photo_url`, OTP verify with `role=admin` as existing worker,
  shift create with `employer_id/status`) all rejected/ignored safely.
  Admin self-registration remains blocked unless `ADMIN_PHONE` matches.
- Test: `test_sec05_mass_assignment_and_role_escalation`. Status: **No defect**.

### SEC-06 High — WebSocket auth
- Repro: token/user/block/match-status checked only at handshake; a user
  suspended/blocked/cancelled mid-connection kept sending; token expiry
  ignored; unbounded frames buffered before the 2000-char check;
  non-string `client_msg_id` coerced; duplicate-insert race crashed socket.
- Fix: per-frame recheck (token validity, user status, token_version,
  chat access incl. block), 8KB frame cap, strict `client_msg_id`,
  IntegrityError dedupe.
- Test: `test_sec06_ws_recheck_and_frame_guards`. Status: **Fixed**.
  Residual: token in query string (logs) — see SEC-13.

### SEC-07 Medium — IDOR/BOLA + function-level authz
- Core matrix verified clean and now regression-tested: worker↔worker,
  employer↔employer, cross-role, chat participants, payment/invoice
  ownership (404), notification ownership (404), all `/admin/*` denied to
  worker+employer. DTOs never expose phone pre-accept, expected rate,
  GSTIN to non-owners, or full device tokens.
- Defects fixed: admin `unhide` resurrected cancelled shifts; closed
  reports could be re-resolved/overwritten; disputes could attach to any
  shift (drive-by); reports could name a non-counterpart with a match_id;
  refund approve/process + report resolve were not serialised (double
  refund race); unbounded list endpoints (reports/blocks/devices/fees/
  invoices) now paginated; admin user list capped 500→100 (visibility R1).
- Tests: `test_sec07_*` (3). Status: **Fixed**.

### SEC-08 Medium — sensitive data exposure
- Fixed: fee-waive notification sent the platform fee amount to the worker
  (visibility matrix: workers never see the fee); accept-conflict error
  leaked the worker's other booking title/schedule; audit log stored full
  phone (now `phone_last4`); `notification.data` carried free-text cancel
  notes to clients/FCM (now allowlisted ids/codes/amounts); push stub logged
  token prefix + title/body/data; SMS/auth logs carried full phone (now
  last-4; dev OTP code still logged in dev only, prod guard prevents dev
  SMS); `push_error` echoed provider exception text (now generic).
- Verified clean: feed/candidates phone+rate+exact venue, match phone
  reveal only post-accept, check-in coords coarse (3dp) + consent-gated,
  GSTIN only to owning employer/admin, error envelope leaks no internals.
- Tests: `test_sec08_*` (4). Status: **Fixed**.

### SEC-09 Medium — device token ownership
- Repro: same push token could live on many accounts; a shared/resold phone
  kept receiving the previous owner's notifications.
- Fix: registering a token transfers it (deletes other accounts' rows);
  hashed `device_token_history` preserves the shared-device fraud signal
  without retaining live tokens on stale accounts.
- Test: `test_sec09_device_token_transfer` (+ Phase 9 fraud test still green).
  Status: **Fixed**.

### SEC-10 Medium — webhook robustness
- Signature verify was already HMAC-SHA256 + `compare_digest` over raw body,
  amount/currency exact-match, terminal-state guard, idempotent event ids.
- Fixed: signed-but-malformed JSON shapes 500'd (`payload` list, non-dict
  entity, non-string event id); bool `amount` could compare equal to 1;
  unbounded body. Now 400/quarantine/413 respectively.
- Test: `test_sec10_webhook_malformed_shapes_never_500`. Status: **Fixed**.

### SEC-11 Medium — upload / injection / DoS
- Already present: magic-byte validation, EXIF/XMP strip, 2MB cap, rate
  limit, server-generated filenames, ORM-only queries (no raw SQL string
  building), LIKE escaping, strict input types/bounds.
- Fixed: JPEG trailing payload after EOI kept (polyglot) — now truncated;
  WebP kept unknown chunks — now chunk allowlist; photo read bounded
  (`max+1`); replaced/deleted local photo files removed (basename-only);
  shift `lat/lng` could move after worker confirmation — now locked with
  schedule fields; worker-city `ilike` wildcard escape; rate limits added
  for shift-create/dispute/device/export; global 3MB body cap (SEC-02).
  SSRF: no user-controlled URLs are fetched server-side (provider endpoints
  are fixed; S3 endpoint is operator config). Stored XSS: content is served
  as JSON / RN text; no `dangerouslySetInnerHTML`/`innerHTML`/`eval` in
  client; uploads served with nosniff.
- Tests: `test_sec11_*` (3). Status: **Fixed**.

### SEC-12 Medium — supply chain (honest scanner status)
- **pip-audit: NOT RUN** (not installed; no network install attempted).
  **bandit/SAST tool: NOT RUN** (not installed) — manual SAST grep instead:
  no eval/exec/pickle/yaml.load/subprocess/shell, no raw-SQL construction,
  no unsafe deserialization. **npm audit: FAILED TO RUN** — registry
  returned `403 policy_denied` for the audit endpoint (2026-12-26); results
  are therefore unknown, not clean. **Secret scan:** manual grep + tracked-
  file check — no real secrets committed; dev defaults + aspirational
  `infra/` placeholders only (SEC-01). No gitleaks/trufflehog available.
- SBOM generated: `docs/security/sbom-python.json` (pip list, 45 dists),
  `sbom-npm.json` (`npm ls --all`, 1151 pkgs). Licenses:
  `LICENSES-python.md`, `LICENSES-npm.md` — permissive except psycopg
  LGPL-3.0 (dynamic use, fine), certifi MPL-2.0, one npm `exit@0.1.2`
  license UNKNOWN in lockfile metadata (transitive dev tooling; verify).
- Risks: requirements are version ranges, not pinned/hashed (reproducibility
  + substitution risk); python-jose maintenance/ecdsa transitive (HS256 path
  doesn't use ecdsa; alg pinned) — migrate to PyJWT before launch (G4);
  React Native 0.73.4 is old — plan upgrade. Pin + hash-lock and run
  pip-audit/npm audit in CI where registry access works (Phase 15).
- Status: **Partially fixed / accepted** (SBOM+licenses done; scanners blocked).

### SEC-13 Low — client / MASVS residuals
- Good: tokens in Keychain (separate services), web tokens in-memory only
  (not localStorage), `allowBackup=false`, cleartext off in release +
  network security config, coarse location only, release signing from env,
  prod API URL is HTTPS, no WebView/deep-link handlers found.
- Residuals (accepted, pre-launch fixes): WS token in query string can land
  in proxy logs (move to first-frame auth or short-lived WS ticket);
  user profile JSON in AsyncStorage (PII at rest on device — minimise/encrypt);
  no certificate pinning, root/jailbreak detection, or screenshot protection
  (MASVS L2 items, decide at launch); feed `lat/lng` query params may be
  logged by proxies (scrub in prod log config); admin has no MFA (OTP only —
  consider hardware-key/TOTP for the single admin before hiring).
- Status: **Accepted with documented owner (Ajju) + launch checklist**.

### SEC-14 High — privacy / DPDP
- Repro: no data-export endpoint; suspended users could not delete/export
  (403 from auth dependency); deletion left notifications, prefs, OTP rows,
  blocks, check-in coordinates, authored rating comments and the photo file;
  no consent record; no retention purge for OTP/refresh rows (phone PII).
- Fix: `GET /me/export` (own data, no secrets/hashes/full device tokens,
  rate-limited, suspended allowed); deletion allowed while suspended and
  scrubs the above + bumps token_version; consent version/timestamp recorded
  at first OTP login; jobs purge OTP rows 7d after expiry, refresh rows 30d
  after expiry, denylist at expiry. Retained after deletion (documented in
  export response): chat history (counterpart record), disputes/reports
  (evidence), fees/invoices/audit (tax/fraud). S3 photo objects need a
  lifecycle rule (local files are deleted).
- Tests: `test_sec14_*` (3). Status: **Fixed**. Legal review of notice/
  retention periods remains an Ajju/business-owner action.

## Residual risks (accepted, need Ajju decision before launch)
1. Independent pentest + DAST on staging — not done (internal audit only).
2. Single-process locks + in-memory rate limiter: run 1 API worker or move
   to Postgres row locks/Redis before horizontal scaling.
3. Distributed OTP/SMS abuse: provider limits + CAPTCHA decision.
4. python-jose → PyJWT; pin/hash dependencies; CI SCA (pip-audit/npm audit).
5. Admin MFA, sub-role DTOs (support/finance/security) at first hire (R1).
6. WS ticket auth, AsyncStorage PII, cert pinning (SEC-13).
7. `infra/` aspirational microservice configs don't match the monolith
   (wrong env names) — delete or rewrite in Phase 15; do not deploy as-is.
8. Audit log is append-only by convention, not tamper-evident storage.
