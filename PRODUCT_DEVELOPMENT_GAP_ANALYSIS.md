# ShiftMatch — Full-Scale Product Development Gap Analysis

Date: 2026-12-26 · Analyst: product/architecture (subagent) · Status: PROPOSAL for coordinator review
Judged against approved decisions only: Pune × event/brand-promotion beachhead, one corridor
first; workers NEVER pay; employer ₹149–249 (default ₹199) per attendance-confirmed filled
shift; NO wage routing in v1; solo developer, near-zero budget.
Priority key: **P0** core correctness/security (fix before building on top) · **P1** initial
commercial release (needed to charge money / launch in the corridor) · **P2** post-launch ·
**P3** future / explicitly not now. Effort = solo-dev days, S ≤2d, M 3–7d, L >7d.

## Method & evidence base
Read: MASTER_PLAN.md, KNOWN_ISSUES.md, PROJECT_STATUS.md, README.md, COMPLETE_PRD.md,
FUNCTIONAL_REQUIREMENTS.md (53 IDs), HLD.md, DATABASE_DESIGN.md, API_SPECIFICATION.md,
DATA_RETENTION.md, `backend/app/models.py` (17 tables), all 10 routers, services.py,
config/main/storage/push/notify/payments/ratelimit/deps, schemas.py, test counts
(45 tests: auth 7, chat 4, match_flow 6, phase2 21, shifts 7). Statuses below are from
code, not docs. **Doc drift found:** KNOWN_ISSUES G1/G2/G5/G8/G9/G10/G11 appear FIXED in
code (WorkerPublicOut no-phone, auth on GET /shifts/{id}, ratelimit.py, role-blind patch
guard users.py:46, StrictModel extra=forbid, errors.py envelope, bulk stats G11) but are
still listed open — see GAP-042. Do not re-implement them.

## Executive summary
The core loop is genuinely built (OTP, scored feed, swipe/accept/standby/reconfirm/
attendance/fee, chat+receipts, ratings, admin/disputes/audit, notifications+FCM stub,
sandbox payments, availability storage, expiry functions, photo upload, deletion, seed).
The gaps are not "more features" — they are: (1) six correctness holes in money/time/state
transitions, (2) launch blockers around trust (verification, report/block, cancellation
policy, unpaid-fee credit hold), real integrations (SMS/FCM/Razorpay/object storage),
scheduler actually running, backups/observability, and (3) agency-workflow basics
(clone/template, bulk accept, favourites) that decide whether a Pune event agency rebooks.
Enterprise machinery (multi-tenancy, Kafka, cache tier, BI warehouse, ML recommendations)
is correctly absent and mostly P2/P3 — building it now would burn the solo budget.

**Counts: 42 findings — P0: 6 · P1: 30 · P2: 6 (three of which, GAP-020/025/036, have
their enterprise slice explicitly P3/deferred).**
Areas 1–25 all covered; GAP-037…042 are additional gaps found independently.

## Already implemented — do NOT duplicate
Standby queue + auto-promotion (matches.py `_promote_standby`), availability conflict block
on accept (services.worker_conflict), match expiry + reconfirm reminders as functions
(services.py), fee-once-per-match unique constraint, payment idempotency key + webhook
event dedupe, chat client_msg_id dedupe, phone reveal only post-accept, admin
metrics/suspend/verify/moderate/disputes/audit, in-app notifications + preferences,
account deletion anonymisation, rate limits (swipe/chat/photo + OTP), error envelope,
strict input schemas, bulk-query serializers. Findings below are only what is *beyond* these.

---

## P0 — Core correctness / security

### GAP-001 · Area 18 Localization/timezone · P0
- **Status: Partial (bug).** Timestamps UTC-aware (models.py `_now`), but shift date+time are
  naive IST wall-clock and are compared as UTC: `expire_stale_matches` combines
  date+start_time with `tzinfo=timezone.utc` (services.py:301) → pending matches expire
  5h30m late. `date_type.today()` (server-local) used in shifts create/feed/swipe,
  reconfirm, attendance, reminders — on a UTC VPS "today" flips at 05:30 IST, so same-day
  shifts vanish/appear wrongly and attendance opens a day early/late.
- **Value:** Every expiry, reconfirm window, attendance and feed decision in the only
  corridor (IST) is off by hours. Silent, trust-destroying, worse after VPS deploy.
- **Deps:** none. **Effort:** S, 1d. **Risks:** seed/tests assuming naive today.
- **Acceptance:** single `now_ist()/today_ist()` helper (ZoneInfo Asia/Kolkata) used
  everywhere; shift start stored/derived as aware IST; API documents times as IST.
- **Tests:** freeze clock at 00:30 IST / 23:30 IST boundary; expiry at exact shift start IST.

### GAP-002 · Area 6 Scheduling / shift integrity · P0
- **Status: Partial (bug).** `patch_shift` (shifts.py:107) blindly setattr's any field: can
  move date into past, end ≤ start, cut pay after workers matched, shrink slots below
  filled, change city/area — no validation, no notification to matched/standby workers.
  FR doc admits "slots below filled not blocked (known gap)".
- **Value:** Bait-and-switch pay/location after acceptance kills worker trust and invites
  disputes the platform cannot adjudicate. Agencies *will* edit shifts.
- **Deps:** GAP-005 notification pattern. **Effort:** S–M, 2d. **Risks:** legitimate edits
  (venue tweak) must stay easy.
- **Acceptance:** patch revalidates create rules; slots ≥ filled; pay/date/time/area change
  after first match either blocked or requires re-acceptance + notifies all affected;
  cancelled/hidden/past shifts immutable.
- **Tests:** each forbidden patch 4xx; allowed patch notifies; slots=filled boundary.

### GAP-003 · Area 5/6 Waitlist & conflict resolution · P0
- **Status: Partial (bugs).** Accept (matches.py:82) never checks shift still open/future
  (cancelled/hidden/past shift can be accepted), worker suspended/deleted, or worker
  availability. `_promote_standby` promotes with **no conflict check** (promoted worker may
  already be confirmed on an overlapping shift — the exact thing accept blocks), no
  shift-state check, and renumbers by decrementing (gaps/duplicates after reject/cancel of
  a standby worker, cf. KNOWN_ISSUES G7). Swipe "pass" doesn't withdraw standby/matched;
  re-like after cancel returns a dead cancelled match.
- **Value:** Double-booked promoter = employer event understaffed = churn + no fee.
- **Deps:** GAP-001. **Effort:** M, 3d. **Risks:** promotion skipping conflicted worker
  needs policy (skip vs hold) — recommend skip-with-notification, keep position.
- **Acceptance:** all state transitions guard shift state + party status; promotion checks
  conflict + availability + future start, skips ineligible; standby positions always a
  dense 1..n; pass withdraws pending/standby.
- **Tests:** accept on cancelled shift; promote conflicted worker (skipped, next promoted);
  concurrent cancel+promote; position density after reject.

### GAP-004 · Area 14 Idempotency / 9 Refunds · P0 (before real money; sandbox today)
- **Status: Partial (bug).** Webhook (payments.py:153) verifies HMAC + dedupes event, but
  never verifies **amount/currency** against invoice, and has no state guard: a late
  `payment.failed` overwrites a paid invoice; `captured` after refund re-pays it.
  `_sync_invoice_from_fees` mutates invoice amount on GET and can add fees to a `pending`
  invoice whose order amount is already fixed → paid amount ≠ invoice amount.
- **Value:** First real Razorpay rupee must reconcile exactly; ₹199×volume errors are
  unrecoverable trust-wise for a solo operator.
- **Deps:** GAP-034 real Razorpay. **Effort:** S–M, 2d. **Risks:** provider retry ordering.
- **Acceptance:** webhook amount/currency/order must match invoice or event quarantined +
  admin alert; terminal states (paid/refunded) immutable by later events; invoice amount
  frozen once order created (new fees → new invoice); GET never mutates (explicit
  generate/refresh endpoint or sync on fee creation).
- **Tests:** wrong-amount webhook; failed-after-paid; captured-after-refund; fee added
  while pending.

### GAP-005 · Area 9 Cancellation workflows · P0
- **Status: Partial.** Cancel match/shift exist and free slots/promote standby, but: no
  reason, no timing policy (worker can cancel 5 min before start; employer can cancel
  after workers travelled), **counterpart is not notified** (matches.py cancel,
  shifts.py cancel_shift send nothing), no late-cancel record feeding reliability, no
  fee consequence either way, admin moderate-cancel also silent.
- **Value:** In event staffing the cancellation *is* the product failure. Silent cancels
  guarantee no-shows, angry agencies, and workers who never return.
- **Deps:** GAP-007/008 delivery. **Effort:** M, 3d. **Risks:** policy must be Ajju-approved
  (cutoff hours, strikes) — implement mechanics + config, default lenient.
- **Acceptance:** cancel requires reason code; counterpart + standby notified in-app/push;
  late-cancel flag (<config hours) recorded on user stats; employer late-cancel visible in
  employer rating/history; repeated late cancels → admin review queue (not auto-ban v1).
- **Tests:** notification rows created for each cancel path; late flag boundary; standby
  promotion still fires.

### GAP-006 · Area 8/11 Attendance, fee correctness, disputes · P0
- **Status: Partial.** Attendance is employer-unilateral (matches.py:179): one tap creates
  the ₹199 fee or brands worker no-show; no worker check-in/confirmation, no contest
  window, fee immediately invoiceable, `FeeStatus.waived` exists but no waive/adjust
  endpoint, dispute filing doesn't hold the fee. Rating only after attended (no-show/
  employer-cancel can't be rated).
- **Value:** Fee legitimacy is the whole business model ("pay only for attendance-
  confirmed"). Unilateral + incontestable = employers dispute every invoice, workers
  dispute every no-show.
- **Deps:** GAP-023 dispute hold. **Effort:** M, 4d. **Risks:** adding friction to happy
  path — keep one-tap, add window not approval step.
- **Acceptance:** attendance notifies worker with contest window (e.g. 48h) → dispute holds
  that fee out of invoices; admin can waive/adjust fee with audit; no-show contestable;
  employer can still pay undisputed fees.
- **Tests:** contested fee excluded from invoice sync; waive audited; window expiry releases.

## P1 — Initial commercial release

### GAP-007 · Area 13 Background jobs · P1
- **Status: Partial.** `expire_stale_matches`/`send_reconfirm_reminders` exist but nothing
  runs them (PRD: "scheduler Planned Phase 7"); no job table, retries, or dead-letter.
- **Value:** Without it, pending matches never expire and reconfirm reminders never send —
  fill rate silently rots. **Deps:** GAP-001. **Effort:** S, 1–2d (cron/systemd timer or
  APScheduler in-process; NOT Celery/Redis yet). **Risks:** double-run — make jobs
  idempotent (reminders already dedupe; expiry is naturally so) + advisory lock.
- **Acceptance:** scheduled expiry (≤15 min), reminders, plus GAP-033 purges; job run log
  visible to admin; failure alerts (GAP-029). **Tests:** run twice = same result; missed
  run catches up.

### GAP-008 · Area 13/14 Event-driven + transactional outbox · P1 (lite)
- **Status: Missing.** Notifications/push fire inline inside request transactions
  (notify.py sends push before caller commits — push can announce a rolled-back match);
  no retry, no delivery status, no device-token table (push is a log stub).
- **Value:** A promoted standby worker who never gets the push = unfilled shift.
  **Deps:** GAP-034 FCM. **Effort:** M, 3–4d for outbox table + worker loop in same
  process; full event bus = P3 (GAP-036). **Risks:** over-engineering — one table, one loop.
- **Acceptance:** domain change + outbox row commit atomically; dispatcher retries with
  backoff, records sent/failed; push only after commit. **Tests:** rollback sends nothing;
  provider failure retried then dead-lettered.

### GAP-009 · Area 14 Idempotency (general) · P1
- **Status: Partial.** Payments/webhook/chat dedupe; state guards cover accept/attendance
  repeats. But shift creation, dispute creation, rating (guard exists), invoice initiate
  without key → double-tap/retry creates duplicate shifts/disputes/orders.
- **Value:** Mobile networks in the field retry; duplicate shifts confuse workers and
  split candidates. **Deps:** none. **Effort:** S–M, 2d (Idempotency-Key table, 24h TTL).
- **Acceptance:** POST /shifts, /disputes, pay/initiate honour Idempotency-Key; frontend
  sends one per submit. **Tests:** same key+body = same resource; same key+different body 409.

### GAP-010 · Area 11 Moderation / chat safety · P1
- **Status: Missing** (CHAT-004 Planned). No report/block, no chat content controls, phone
  revealed post-accept with no safety valve. Disputes are the only path.
- **Value:** Brand-promotion workforce is heavily young women; one harassment incident with
  no block/report ends corridor word-of-mouth and creates legal exposure.
- **Deps:** admin queue exists. **Effort:** M, 3d. **Acceptance:** report user/message,
  block (hides future matches both ways, closes chat), admin review queue + audit,
  blocked pair never re-matched. **Tests:** block prevents swipe/accept/chat; report
  reaches admin with context snapshot.

### GAP-011 · Area 10 Fraud / identity verification · P1
- **Status: Partial.** Admin can verify employer (flag only) but unverified employers can
  post/hire freely; no business proof (GST/PAN/shop), no worker ID check, phone-OTP is
  sole identity, `is_verified` not used as a gate anywhere in shifts/matches routers.
- **Value:** Fake shifts harvesting worker phone numbers is the classic gig-platform scam;
  beachhead trust is the moat. **Deps:** Ajju policy on documents (manual review v1).
- **Effort:** M, 3–5d. **Acceptance:** unverified employer limits (e.g. ≤2 open shifts,
  "unverified" badge to workers) until admin verifies with recorded proof type; worker
  optional ID-verified badge; verification state in feed/candidate DTOs.
- **Tests:** limit enforcement; badge exposure; verify/unverify audited.

### GAP-012 · Area 10 Fraud/suspicious-activity monitoring · P1 (rules) / P2 (scoring)
- **Status: Missing.** No signals for: multi-account same device, OTP farming, fake-shift
  patterns (many matches, zero attendance), attendance collusion (employer+worker farming
  ratings), rating rings, scraped candidate lists. Rate limits exist (ratelimit.py,
  in-memory, single-process).
- **Value:** Solo operator needs a daily exception list, not a fraud ML platform.
- **Effort:** M, 3d rules + admin list. **Acceptance:** admin "risk queue" from cheap rules
  (new employer + many slots + no attendance; worker no-show streak; OTP request spikes;
  duplicate photo/name across phones); suspend path already exists.
- **Tests:** rule fixtures trigger queue entries; no auto-ban.

### GAP-013 · Area 2 Search · P1
- **Status: Partial.** Feed filters: category, area substring, implicit city; ranked by
  score; loads **all** open future shifts and scores in Python (shifts.py:63), slices
  after. No pay/date/skill/language filters, no text search, full/started/conflicting
  shifts still shown, no saved-search alerts.
- **Value:** Workers scan by pay + date + area; showing un-joinable shifts wastes the
  swipe session. **Effort:** M, 3d. **Acceptance:** filters pay_min, date range, skills,
  language; exclude full, started (GAP-001), worker-conflicting; SQL pre-filter + bounded
  candidate set before scoring (also GAP-030). Saved alerts P2.
- **Tests:** filter combos; exclusion cases; query count bounded.

### GAP-015 · Area 3 Recurring shifts + templates · P1 (clone/template) / P2 (RRULE)
- **Status: Missing.** One shift = one POST. Event agencies run the same promoter shift
  every Fri–Sun at the same mall.
- **Value:** Repeat posting is the agency's weekly chore; removing it is retention.
- **Effort:** S–M, 2–3d clone + "duplicate to dates" + saved template; true recurrence
  rules/edit-series P2. **Acceptance:** clone shift to N dates in one call (idempotent,
  GAP-009), template CRUD per employer. **Tests:** clone independence (edit one ≠ others).

### GAP-016 · Area 4 Bulk creation + assignment · P1 (bulk accept) / P2 (CSV)
- **Status: Partial.** Slots>1 exists, but accept/reject/attendance are one-by-one;
  20-promoter event = 20 taps ×3. No bulk invite of past workers.
- **Value:** Agency ops time is the competitor (WhatsApp groups). **Effort:** M, 3d.
- **Acceptance:** bulk accept/reject with per-item results (conflict/standby aware),
  bulk attendance, invite favourites (GAP-019) to a shift. CSV import P2.
- **Tests:** partial failure semantics; slot cap under bulk race.

### GAP-017 · Area 5 Waitlist beyond standby · P1
- **Status: Partial.** Standby + instant auto-promotion exist. Missing: promotion offer
  expiry/confirm window (promoted worker may be asleep/unavailable — slot sits blocked),
  standby expiry at shift start, standby worker notified of position changes, cap on
  standby depth, employer visibility of standby readiness.
- **Value:** Last-minute replacement is the #1 agency pain; silent auto-promote to an
  unavailable worker is worse than a timed offer to the next.
- **Deps:** GAP-003, 007, 008. **Effort:** M, 4d. **Acceptance:** promotion = offer with
  config window (e.g. 2h, shorter near start) → auto-advance on timeout; standby expires
  at start; position-change notifications. **Tests:** timeout cascade; accept-in-window.

### GAP-018 · Area 6 Availability actually used · P1
- **Status: Partial (stored, unused).** WorkerAvailability CRUD exists but is referenced
  **nowhere** in feed/accept/promotion (grep-verified). No overnight shifts
  (end ≤ start rejected — night events exist), no travel buffer between shifts, no
  max-hours/rest rules.
- **Value:** Availability that does nothing trains workers to ignore it; matching against
  it raises reconfirm/show-up rates. **Effort:** M, 3d. **Acceptance:** feed boosts/
  filters by availability match, accept warns/blocks outside availability (policy),
  overnight shift support (end next day) with conflict math correct.
- **Tests:** overnight overlap; availability filter; buffer conflict.

### GAP-019 · Area 7 Workforce management · P1 (favourites) / P2 (teams/seats)
- **Status: Missing** (EMPLOYER-004 Planned). No favourites/repeat booking, no worker
  pool, no employer team seats, no worker-side preferred employers.
- **Value:** Repeat booking of proven promoters is how agencies actually staff; it's also
  the cheapest fill-rate lever. **Effort:** M, 3–4d. **Acceptance:** favourite worker,
  re-invite to new shift (notification + fast-track candidate), repeat-booking history.
  Multi-seat employer accounts → GAP-020 P2. **Tests:** invite flow; block overrides favourite.

### GAP-021 · Area 8 Earnings/invoices/tax/reconciliation · P1
- **Status: Partial.** Fee ledger + grouped sandbox invoices exist. Missing: GST-compliant
  tax invoice (numbering series, SAC, GSTIN capture for employer + platform, place of
  supply, PDF), credit notes, worker earnings record (wage is offline — a statement of
  shifts/pay agreed still helps worker trust + disputes), employer statement/export,
  reconciliation report (fees vs invoices vs payments vs refunds).
- **Value:** Agencies will ask for a GST invoice before paying ₹199×50; without it,
  collections stall. No wage routing keeps TDS/payout scope out (correctly).
- **Deps:** Ajju GST registration decision + CA advice (flag, don't assume).
  **Effort:** M–L, 5–7d. **Acceptance:** sequential invoice numbers, PDF download,
  GST fields, monthly reconciliation export matching ledger to the rupee.
- **Tests:** numbering no gaps on rollback; totals tie-out fixture.

### GAP-022 · Area 9 Refund/cancellation money workflows · P1
- **Status: Partial.** Refund request→approve→process exists (sandbox); process returns
  fees to `owed` (re-billable — probably wrong for a goodwill refund; needs policy),
  no partial refund, no credit note, no auto-refund/waive when platform/employer cancels,
  no refund SLA/status visibility, no reject-refund path.
- **Value:** First refund argument decides employer trust. **Effort:** M, 3d.
- **Acceptance:** partial refund per fee, waive-vs-rebill explicit, credit note issued,
  employer sees refund timeline, admin reject with reason + notification.
- **Tests:** partial amounts; state machine illegal transitions.

### GAP-023 · Area 11 Dispute resolution · P1
- **Status: Partial.** Create/list/resolve + audit exist. Missing: categories, evidence
  (chat snapshot/photo), SLA/ageing, fee hold (GAP-006), counterparty response, outcome
  actions wired to money (waive/refund/suspend from dispute), reopen.
- **Value:** Solo operator resolving disputes from a bare text box won't scale past
  corridor week 2. **Effort:** M, 4d. **Acceptance:** typed disputes with linked
  match/fee, both-sides statements, resolution action executes money/state change + audit.
- **Tests:** resolution side-effects; ageing queue order.

### GAP-024 · Area 12 BI/analytics · P1 (light) / P2 (warehouse)
- **Status: Partial.** Admin metrics endpoint: counts + 4 rates + fee totals, all-time,
  no date range, no corridor/category/employer breakdown, no funnel timestamps
  (time-to-first-candidate, time-to-fill), no export, seed data pollutes metrics
  (`is_seed` not excluded — verify: metrics counts don't filter is_seed).
- **Value:** Beachhead decisions (which corridor/category fills?) need sliced funnel, not
  vanity totals. **Effort:** M, 3–4d SQL aggregates + CSV export; no BI tool purchase.
- **Acceptance:** date-ranged funnel by area/category, fill rate, no-show rate, repeat
  employer rate, seed excluded, CSV export. **Tests:** fixture-known aggregates.

### GAP-026 · Area 16 Object storage + media · P1
- **Status: Partial.** Local disk + static /uploads mount; content-type trusted from
  client (spoofable), no magic-byte check, no resize/thumbnail, EXIF (incl. GPS) retained
  in served photo, old photo not deleted, no orphan cleanup, breaks on multi-instance/
  ephemeral VPS disk.
- **Value:** Worker photo EXIF leaking home location + disk-full/lost photos on redeploy.
- **Effort:** M, 3–4d (S3-compatible adapter — Cloudflare R2/Backblaze free tier fits
  zero budget; Pillow re-encode strips EXIF + thumbnails). **Acceptance:** magic-byte
  validation, re-encoded stripped images, delete-on-replace/delete-account, storage
  adapter switch by env. **Tests:** spoofed type rejected; EXIF absent in output.

### GAP-027 · Area 17 API versioning · P1
- **Status: Missing.** Routes unversioned (`/shifts`…), FastAPI version="1.0.0" only;
  MASTER_PLAN Phase 3/4 ADR still open. Android release will freeze old clients in the wild.
- **Value:** Cheapest now, painful after Play Store. **Effort:** S–M, 2d.
- **Acceptance:** `/api/v1` prefix (old paths aliased during transition), deprecation
  policy doc, min-supported-app-version endpoint/force-upgrade response.
- **Tests:** contract tests run against v1; alias parity.

### GAP-028 · Area 19 Feature flags/config · P1 (kill switches) / P2 (experiments)
- **Status: Partial.** Env config good (fee range-validated); but fee/city/category/
  registration changes need redeploy; no kill switch for payments/SMS/swipe, no
  corridor gating (any city string accepted — beachhead focus unenforced).
- **Value:** Launch-week incident or corridor discipline needs a switch, not a deploy.
- **Effort:** S, 2d DB-backed flags + admin toggle + audit. **Acceptance:** flags for
  signups, shift posting, payments, push; allowed-cities config; fee change effective
  for future fees only + audited. **Tests:** flag off paths; cache TTL.

### GAP-029 · Area 20 Observability · P1
- **Status: Partial.** JSON logs + request log line; no request/correlation ID, no error
  tracking, no uptime/alerts, `/health` doesn't check DB, no metrics (latency/error
  rate/job lag), OTP logged in dev mode (must never in prod).
- **Value:** Solo dev learns about outages from angry agencies otherwise.
- **Effort:** S–M, 2–3d (Sentry free tier or self-hosted GlitchTip; UptimeRobot free;
  health=DB ping). **Acceptance:** error alert <5 min, health reflects DB, request IDs
  in logs + error responses, no OTP/PII in prod logs. **Tests:** forced 500 captured; health fails when DB down.

### GAP-031 · Area 22 Accessibility · P1 (basics)
- **Status: Missing.** Zero `accessibilityLabel` in src (grep-verified); swipe-only
  interaction has no button alternative audit; contrast/touch-target/font-scaling unchecked.
- **Value:** Low-end Android + sunlight + one-handed use is the real environment;
  Play Store quality bar too. **Effort:** M, 3d frontend. **Acceptance:** labels/roles on
  interactive elements, ≥44dp targets, dynamic type doesn't break cards, like/pass
  buttons equal to swipe. **Tests:** screen-reader smoke checklist; lint rule.

### GAP-032 · Area 22/18 i18n/l10n · P1
- **Status: Missing.** UI strings hardcoded (mixed English/Hinglish), en-IN number/date
  formatting partial; Hindi/Marathi UI on README roadmap. Shift `language` field exists
  but UI language doesn't.
- **Value:** Pune promoter/us­her workforce is Marathi/Hindi-first; English-only caps
  worker supply — the scarce side. **Effort:** M–L, 5–7d (extract strings + mr/hi for
  worker flows first; employer/admin English v1). **Acceptance:** worker journey fully
  mr/hi/en switchable, dates/numbers locale-formatted, notification templates localised.
- **Tests:** missing-key fallback; snapshot per locale.

### GAP-033 · Area 23 Data lifecycle/retention · P1
- **Status: Partial.** Deletion anonymises PII (good) but: no data export for user, no
  purge jobs (OTP/refresh/notifications — DATA_RETENTION admits Planned), chat retention
  policy TBD, no consent records (terms/privacy version accepted), photo file not deleted
  (GAP-026), DPDP notice/grievance flow absent.
- **Value:** Play Store data-safety + DPDP readiness; export is also a trust feature.
- **Effort:** M, 3–4d. **Acceptance:** export-my-data (JSON), scheduled purges per
  retention table, consent version stored at signup, deletion removes files + tokens +
  availability (partly done). **Tests:** purge boundaries; export completeness; deleted
  user unidentifiable in chat/ratings.

### GAP-034 · Area 24 Third-party integrations (real) · P1
- **Status: Partial (adapters + stubs).** MSG91 send code exists, key/DLT pending;
  Razorpay sandbox only; FCM stub, no device-token registration endpoint/table; no
  maps/geocoding (lat/lng manual), no WhatsApp fallback, no email.
- **Value:** No real OTP/push/payment = no commercial launch, full stop. Adapters make
  this wiring, not redesign. **Deps:** Ajju accounts/keys/money decisions (BLOCKED items
  in MASTER_PLAN terms). **Effort:** M, 4–6d code + Ajju onboarding time.
- **Acceptance:** real OTP with DLT template + delivery failure handling, FCM device
  tokens + invalid-token pruning, Razorpay live behind GAP-004 guards, provider
  timeouts/circuit-breaker + sandbox/live env separation. **Tests:** provider mock
  contract tests; token lifecycle.

### GAP-035 · Area 25 Disaster recovery / continuity · P1
- **Status: Missing.** docker-compose Postgres volume; no backup schedule, no restore
  test, no RPO/RTO, single VPS plan, uploads on local disk (GAP-026), secrets recovery
  undocumented. MASTER_PLAN Phase 13 already demands an actual restore test.
- **Value:** One disk failure = whole business + fee ledger gone. **Effort:** S–M, 2–3d.
- **Acceptance:** automated daily pg_dump to off-box storage (free-tier object storage),
  **restore actually executed** on clean instance with row-count verification, runbook
  (rebuild VPS, rotate secrets, provider contacts), RPO ≤24h / RTO ≤4h stated.
- **Tests:** restore drill evidence dated in docs/evidence.

### GAP-037 · Extra: location privacy · P1
- **Status: Partial.** Shift exact lat/lng returned to every worker in feed; worker
  location not stored (good) but feed accepts worker lat/lng per request (log exposure);
  employer exact venue pre-match may be unnecessary.
- **Value:** Venue/home-adjacent location scraping; DPDP minimisation.
- **Effort:** S, 1–2d. **Acceptance:** area-level location pre-match, exact pin after
  accept; worker coords never logged/persisted. **Tests:** DTO field presence by state.

### GAP-038 · Extra: profile completeness + skill taxonomy · P1
- **Status: Partial.** Skills/languages free-text JSON (scoring string-matches — "Promo"
  ≠ "promotion"), no profile-completeness gate before swipe/accept, no experience/
  category history, employer profile thin.
- **Value:** Score quality = match quality; free text silently degrades the 35-pt skill
  component. **Effort:** M, 3d. **Acceptance:** controlled skill taxonomy (seeded for
  event/promoter), synonyms normalised, completeness % + minimum to apply, category
  experience derived from attended history. **Tests:** taxonomy validation; score fixtures.

### GAP-040 · Extra: employer credit control / collections · P1
- **Status: Missing.** Employer can accumulate unlimited owed fees and keep posting/
  hiring; no due dates, reminders, overdue hold, credit limit, or pay-before-post for
  repeat defaulters. Invoice has no due_date.
- **Value:** ₹199 × 100 shifts unpaid = the business model failing quietly. Collections
  mechanics are revenue. **Effort:** M, 3d. **Acceptance:** invoice due date + reminder
  cadence (GAP-007), posting hold when overdue >config days/amount (admin override
  audited), employer sees balance/due clearly. **Tests:** hold triggers/releases on payment.

### GAP-041 · Extra: support & grievance operations · P1
- **Status: Missing.** No in-app help/contact, grievance officer details, support ticket
  distinct from dispute, status page, admin impersonation (correctly absent — keep absent).
- **Value:** IT Rules/DPDP grievance expectations + corridor users need a human path that
  isn't a dispute. **Effort:** S, 2d. **Acceptance:** help screen (FAQ + contact +
  grievance), support requests in admin queue with SLA ageing. **Tests:** submission→queue.

### GAP-042 · Extra: documentation/evidence drift · P1
- **Status: Partial.** KNOWN_ISSUES G1/G2/G5/G8/G9/G10/G11 fixed in code but open on
  paper; PRD says G1 High open; README roadmap lists photo/deletion as undone (backend
  done). Phase gates require evidence honesty.
- **Value:** Coordinator/Ajju decisions made from stale status waste phases.
- **Effort:** S, 1d. **Acceptance:** each G-item re-verified in code, closed with test
  reference or re-scoped; PRD/README status synced. **Tests:** regression tests named per closed G.

## P2 — Post-launch

### GAP-014 · Area 2 Recommendation engine depth · P2
- **Status: Partial.** Deterministic 35/25/20/10/10 score works and is explainable.
  Missing: cold-start handling beyond neutral defaults, score refresh when profile
  changes (match score frozen at swipe), fairness/exposure rotation, feedback learning
  (pass reasons), employer-side candidate ranking beyond score+super-like, A/B harness.
- **Value:** Real but second-order until corridor liquidity exists; premature ML on
  hundreds of rows is noise. **Effort:** M–L. **Acceptance (when built):** offline
  evaluation on logged outcomes before any weight change; pass-reason capture first (S).
- **Tests:** score regression fixtures; exposure distribution check.

### GAP-020 · Area 1 Multi-tenancy / agency sub-accounts · P2 (seats) / P3 (true multi-tenant)
- **Status: Missing — correctly.** Single-tenant marketplace; isolation is by
  employer_id/worker_id ownership checks (the right boundary). No org entity, so an
  agency's 3 coordinators share one login; no branch/franchise isolation.
- **Value:** Shared-login pain appears with first multi-coordinator agency; SaaS-style
  tenant isolation (schema-per-tenant etc.) has zero beachhead value.
- **Effort:** L if done properly (org + membership + role scoping every query).
- **Acceptance (P2 slice):** organisation with member seats + per-seat audit, shifts/fees
  owned by org. **Tests:** cross-org IDOR matrix. Do NOT build generic multi-tenancy.

### GAP-025 · Area 15 Cache strategy · P2 (HTTP) / P3 (Redis tier)
- **Status: Missing — correctly.** No cache anywhere; DB is source of truth, in-memory
  rate-limit/lock assume single process. Feed recomputes scores per request.
- **Value:** At corridor scale Postgres + indexes suffice; cache invalidation bugs would
  cost more than latency saved. **Effort:** S for ETag/Cache-Control on static-ish GETs.
- **Acceptance:** add caching only with measured p95 evidence (Phase 11), documented
  invalidation per resource. **Tests:** stale-read regression if introduced.

### GAP-030 · Area 21 Scalability/capacity · P2 (with P1 guardrails in GAP-013)
- **Status: Partial.** Sync SQLAlchemy, default pool, feed O(all shifts) in Python,
  process-local accept lock + rate limiter, WS connections in-process, no load test or
  capacity numbers, infra/ contains aspirational k8s/ECS for services that don't exist.
- **Value:** One VPS handles corridor launch; knowing the ceiling prevents surprise.
- **Effort:** M. **Acceptance:** load test (seeded, measured p50/p95/p99 — Phase 11),
  documented single-instance limits + scale-out trigger list (move lock/ratelimit/WS
  pub-sub to Redis only then), pool sizing, delete or quarantine fantasy infra/.
- **Tests:** 100 concurrent accepts one shift; feed at 10k shifts.

### GAP-036 · Area 13 Event-driven architecture (full) · P3
- **Status: Missing — correctly.** No Kafka/queues/microservices; monolith + outbox
  (GAP-008) + cron (GAP-007) is the right size. Revisit only on measured throughput or
  team growth. **Effort:** L. **Acceptance:** none now; decision recorded as ADR.

### GAP-039 · Extra: reliability consequences & symmetry · P2
- **Status: Partial.** Show-up rate feeds score; no graduated consequences (warning →
  visibility reduction → suspension review), employer cancellation/no-pay behaviour not
  scored symmetrically, rating inflation unaddressed.
- **Value:** Matters once volume makes manual admin review impossible; manual is fine and
  fairer at beachhead scale. **Effort:** M. **Acceptance:** transparent rules, appeal via
  dispute, no silent shadow-bans. **Tests:** threshold transitions.

## P3 — Future / explicitly not now
- **GAP-020 (true multi-tenant SaaS isolation)** — see above; P3.
- **GAP-025 (Redis cache tier)** — see above; P3 until measured need.
- **GAP-036 (event bus/microservices)** — see above; P3.
- Also deliberately deferred, no finding needed: wage routing/payouts (approved NO for
  v1 — revisit only with legal/licensing review), worker subscriptions (workers never
  pay), ML matching, multi-city expansion tooling beyond GAP-028 city gating, iOS
  (Android-first market), public web marketplace/SEO.

## Could not verify
- Frontend behaviour beyond grep (admin/notifications UI pending per PROJECT_STATUS;
  a11y/i18n judged from src search, not device testing).
- Whether seed rows pollute admin metrics in practice (code shows no is_seed filter in
  metrics; seed may not run in prod — flagged in GAP-024 to verify).
- Real MSG91/Razorpay/FCM behaviour (stubs/sandbox only), Android build (no android/),
  prod deployment/backups (none exists), GST/DPDP legal specifics (needs CA/legal advice,
  not asserted here).
- Test suite not re-run by this analyst (45 count verified by grep; coordinator states
  45/45 green).
