# ShiftMatch — Functional Requirements

Each FR: status, acceptance criteria (AC). Key-workflow success/failure scenarios are in
COMPLETE_PRD §4. Traceability: TRACEABILITY_MATRIX.md.

## Implemented (v1 core, PR #1)

- **FR-001 OTP request.** AC: valid +91 mobile → 200, code hashed, 5-min TTL;
  >3 requests/10 min → 429; invalid phone → 422; `dev_otp` only in dev w/o MSG91 key.
- **FR-002 OTP verify / signup.** AC: correct code → access+refresh tokens + user;
  new user without role → 400; wrong code → 400, attempts counted, ≥5 → 429;
  expired → 400; existing user's role unchanged.
- **FR-003 Session.** AC: refresh rotates (old refresh → 401 on reuse); logout revokes;
  no/garbage token → 401; access 30 min, refresh 30 days (configurable).
- **FR-004 Profile.** AC: `GET/PATCH /me` round-trips worker fields (skills, languages,
  area, expected rate, photo_url) and employer fields (business name/type); response
  includes rating_avg/count, show_up_rate, shifts_completed.
- **FR-005 Create shift.** AC: employer only (worker → 403); 201 with slots_filled=0;
  past date / end≤start → 400; pay/slots bounds → 422.
- **FR-006 Worker feed.** AC: worker only; open, today+, same city (if worker city set),
  optional category/area/lat/lng filters; ranked by compatibility score desc;
  limit 1–200, offset paging. Failure: employer → 403.
- **FR-007 Swipe.** AC: like/super-like → pending_employer match; pass → withdrawn;
  re-like reopens same match; closed/past shift → 400; employer swipe → 403.
- **FR-008 Candidates.** AC: owner only (else 403); pending/matched/confirmed/standby/
  attended listed, super-like first then score desc, with worker stats.
- **FR-009 Accept / standby.** AC: pending + free slot → matched; pending + full →
  standby with position; non-pending → 400; non-owner → 403.
- **FR-010 Reject.** AC: pending/standby → rejected; other states → 400.
- **FR-011 Reconfirm.** AC: matched worker, within 3 days before…shift day → confirmed
  + reconfirmed_at; too early/late/wrong state → 400.
- **FR-012 Cancel + promote.** AC: either party cancels active states; freed slot
  promotes standby #1 and renumbers; terminal states → 400; outsider → 403.
- **FR-013 Attendance + fee.** AC: employer, matched/confirmed, on/after date;
  attended → attended + one fee row (default ₹199); no-show → no_show, no fee;
  before date → 400. Duplicate fee impossible (unique match_id).
- **FR-014 Fee ledger.** AC: employer sees own fees desc, total_owed, total_paid.
- **FR-015 Chat REST.** AC: matched pair in matched/confirmed/attended can list (time
  order) and send (1–2000 chars, 201); before accept/outsider → 403.
- **FR-016 Chat WebSocket.** AC: valid access token + chat access → live echo to all
  peers, persisted; bad token → close 4401; no access → 4403; body truncated 2000.
- **FR-017 Ratings.** AC: attended only, both sides once, 1–5 stars; repeat → 400;
  averages reflected in profile/candidates.
- **FR-018 Shift patch/cancel.** AC: owner patches title/description/pay/slots/skills/
  language; cancel sets shift cancelled + cancels active matches; non-owner → 403.
- **FR-019 My lists.** AC: `GET /shifts/mine` (employer, date desc);
  `GET /matches/mine` (either role, created desc, embedded shift).
- **FR-020 Health/OpenAPI.** AC: `GET /health` → {status:ok, env}; `/docs` serves
  generated OpenAPI.

## In progress (parallel teams, 2026-12-26)

- **FR-021 Admin role + APIs + dashboard.** AC (target): admin-only user/shift/match/fee
  management, fee paid/waived transitions, employer verification, report handling.
- **FR-022 Notifications.** Backend + UI: match accepted, standby promoted, reconfirm
  reminder, chat message, shift cancelled. AC: delivered via push (FCM) with opt-out;
  no notification leaks phone numbers.
- **FR-023 Payments sandbox.** Razorpay sandbox for employer fee collection: order,
  webhook verification, idempotent paid transition; wages never routed.
- **FR-024 Availability + conflict detection.** Worker availability windows; block/warn
  on overlapping confirmed shifts.
- **FR-025 Match expiration.** Pending matches and stale shifts expire by rule (BR-022).
- **FR-026 Chat read receipts.** Per-message read state for the pair.
- **FR-027 Photo upload.** Authenticated upload, type/size limits, stored URL in
  photo_url; no public listing.
- **FR-028 Account deletion.** In-app + web request; erasure/anonymisation with fee
  record retention (BR-023).
- **FR-029 Seed data.** Dev/demo workers, employers, shifts for testing and demos;
  never seeded in production.
- **FR-030 Android app.** android/ folder generated, real-device test, Play Store
  readiness (privacy policy, Data Safety, deletion page).

## Planned

- **FR-031 Hindi/Marathi UI** for key flows (pay, date/time, location, cancellation,
  no-fee messaging).
- **FR-032 Report/block** in chat and profiles, with admin review queue.
- **FR-033 Employer verification** badge (business proof) shown on shift cards.
- **FR-034 Repeat booking / favourites:** employer re-invites past attended workers;
  worker sees favourite employers first. Anti-bypass lever.
- **FR-035 Real SMS OTP** via MSG91 + DLT template (integration Implemented; account/
  template pending) and production config (secrets, CORS, backups).
