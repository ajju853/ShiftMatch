# ShiftMatch — Non-Functional Requirements

Targets are for launch scale (one corridor, ~1k–10k users). Current state noted honestly.

## Performance
- NFR-01 Feed p95 < 800 ms at 10k open shifts. Current: feed loads all matching shifts
  and scores in Python, with per-worker stats queries (N+1) — fine at launch scale,
  must paginate/filter in SQL before city #2. (services.compatibility_score)
- NFR-02 Chat message delivery < 1 s on same instance. Current: in-memory connection
  registry — single-instance only; Redis/Valkey pub-sub needed to scale horizontally.
- NFR-03 App usable on low-end Android / patchy 4G: small payloads, no image-heavy
  cards in v1. Not yet measured on a real device (Android folder In progress).

## Reliability / availability
- NFR-04 Single-instance deployment acceptable at launch; daily DB backups + restore
  test required before real users (Planned, DEVOPS_AND_DEPLOYMENT).
- NFR-05 Money invariants survive retries: fee creation idempotent (unique match_id —
  Implemented); payment webhooks idempotent (FR-023).
- NFR-06 No silent state corruption: slot/standby transitions transactional; known
  race on simultaneous accepts to fix (BR-006).

## Security / privacy
- NFR-07 OTP + JWT per SECURITY_AND_PRIVACY; secrets only via env; prod must override
  JWT_SECRET and CORS_ORIGINS (defaults are dev values — main.py warns only).
- NFR-08 Least data: no Aadhaar storage, phone hidden until match (gap G1 to fix),
  DPDP consent/erasure (FR-028).
- NFR-09 Rate limiting beyond OTP (login, swipe, chat) — Planned; only OTP is limited.

## Usability / accessibility
- NFR-10 Profile completable in ~2 minutes; key numbers (pay, date, area) readable at a
  glance; touch targets ≥44px (theme accessibility tokens); Hindi/Marathi key flows
  Planned (FR-031). Contrast: verify premium palette pairs against WCAG AA.
- NFR-11 Every error tells the user what to do next (API `detail` strings exist;
  frontend mapping to friendly/Hindi text Planned).

## Maintainability
- NFR-12 TypeScript strict, tsc + ESLint clean; backend pytest + Jest + smoke in CI
  (CI gaps: DEVOPS_AND_DEPLOYMENT). Docs in docs/ updated with behaviour changes;
  TRACEABILITY_MATRIX kept current.
- NFR-13 Migrations via Alembic for Postgres; SQLite auto-create is dev-only.

## Cost
- NFR-14 Running cost ≤ ₹2,000/month at 1k users, ≤ ₹6,000 at 10k (estimates,
  MARKET_RESEARCH §2). No paid service without Ajju's approval.

## Observability
- NFR-15 Structured JSON logs (Implemented, main.py) without OTPs/tokens in prod logs —
  note dev OTP is logged when MSG91 key absent; ensure prod key set + log scrubbing.
  Metrics/alerts (fill rate, no-show, fee owed ageing) Planned with admin dashboard.
