# ShiftMatch — Business Rules

Implemented in code unless marked Planned/In progress. Code refs are the authority.

- **BR-001 Workers never pay.** No worker fee, deposit, premium or deduction, ever.
  Revenue is employer-side only. (Product decision; no worker charge exists in code.)
- **BR-002 Fee only on attended.** Employer fee (₹149–₹249, default ₹199) is created
  exactly once, only when attendance is marked `attended`. Swipe, match, booking,
  cancellation, rejection and no-show create no fee. (`routers/matches.py:attendance`,
  unique `fees.match_id`)
- **BR-003 Swipe ≠ match.** Like/super-like creates `pending_employer` — an application,
  not a booking. Pass withdraws a pending match; re-like reopens the same match row.
  (`routers/shifts.py:swipe`, unique worker+shift)
- **BR-004 Match ≠ booking.** Employer accept makes `matched` (or `standby`); the worker
  must still reconfirm to become `confirmed`. Attendance can currently be marked from
  `matched` without reconfirm — accepted v1 behaviour, revisit if no-shows hide there.
- **BR-005 Booking ≠ attendance.** Only employer-marked attendance on/after the shift
  date settles the outcome: `attended` (fee) or `no_show` (no fee, reliability hit).
- **BR-006 Slots are hard.** At most `slots` matches may be `matched`/`confirmed`
  (attendance counting includes `attended` for `slots_filled`). Accepting beyond slots
  places the worker on standby, never overbooks. Known gap: no DB lock, so simultaneous
  accepts could race; patching `slots` below filled count is not blocked. Fix in
  security/concurrency review.
- **BR-007 Standby order.** Standby position is accept order (waiting count + 1).
  When an active match cancels, standby #1 is auto-promoted to `matched` and the rest
  renumber. Known gap: rejecting/cancelling a standby match does not renumber.
- **BR-008 Reconfirm window.** Reconfirm only from `matched`, from 3 days before the
  shift through shift day. Earlier/later → 400.
- **BR-009 Cancellation.** Worker or employer may cancel pending/matched/confirmed/
  standby matches. Employer cancelling a shift cancels all its pending/matched/
  confirmed/standby matches. No cancellation fee in v1 (Planned policy decision:
  late-cancel consequences for reliability score / employer fee credit).
- **BR-010 No-show.** Marked by employer on/after shift date from matched/confirmed.
  No fee; worker show-up rate = attended/(attended+no_show) falls, lowering the
  reliability component (10 pts) of future scores. No monetary penalty on workers.
- **BR-011 Chat gate.** Chat (REST + WS) only for the matched pair in
  matched/confirmed/attended. Pending/rejected/cancelled/standby → 403. Intent:
  phone hidden until match — currently violated by candidate payload (see
  SECURITY_AND_PRIVACY gap G1); fix before launch.
- **BR-012 Ratings.** Only after `attended`, both sides, once each, 1–5 stars.
  Average + count shown on profile; ratings do not enter the compatibility score
  (show-up rate does).
- **BR-013 No wage routing (v1).** `pay_inr` is what the employer pays the worker
  directly. ShiftMatch never holds wages; the ledger is only the matching fee.
- **BR-014 One match per worker per shift.** Unique (worker_id, shift_id) on swipes
  and matches; state changes reuse the row (withdraw/re-like/reject history is not kept).
- **BR-015 Ownership.** Only the owning employer can patch/cancel a shift, view
  candidates, accept/reject, mark attendance. Only the match's worker can reconfirm.
  Role checks: workers cannot create shifts or view employer data and vice versa.
  Known gap: `GET /shifts/{id}` is unauthenticated.
- **BR-016 OTP discipline.** Indian mobile (+91[6-9]…), 6-digit code, 5-minute TTL,
  max 5 attempts, max 3 requests/10 min/phone. Codes stored hashed. `dev_otp` returned
  only in dev without MSG91 key.
- **BR-017 Fee range.** `FEE_PER_FILLED_SHIFT_INR` must be 149–249 (config validator);
  changing it affects future fees only, existing ledger rows keep their amount.
- **BR-018 Shift validity.** Date not in past, end after start, pay ₹100–₹100,000,
  slots 1–500, title 3–160 chars. Feed shows only open, today-or-later shifts in the
  worker's city (if set), ranked by score. Sub-minimum-wage pay is not yet blocked —
  Planned validation against Maharashtra minimums.
- **BR-019 Super-like is priority, not a guarantee.** Super-likes rank first in the
  candidate list; employer still decides; slots/standby rules unchanged. No paid
  super-likes (BR-001).
- **BR-020 One role per account.** Phone number = account; role fixed at signup
  (worker|employer; admin In progress). Same person needing both roles needs two numbers
  in v1 — known limitation.
- **BR-021 Availability/conflict (In progress).** A worker must not be confirmed for
  overlapping shifts; double-booking detection is being built. Until then, conflicts are
  possible and cancellation is the remedy.
- **BR-022 Match expiration (In progress).** Pending matches/shifts must expire after
  the shift date instead of lingering; rules TBD by backend team.
- **BR-023 Account deletion (In progress).** Deletion must erase/anonymise personal
  data while retaining fee/tax records per policy (Play Store + DPDP).
