# ShiftMatch — State Machines (verified against backend code as read)

Date: 2026-12-26 · Source: `backend/app/models.py` enums + routers/services grep read
2026-12-26 (plain text; repo not edited). Current code is newer than gap analysis
(45 tests then; 89 per coordinator): `CancellationReason`, `FeeStatus.held/waived`,
`InvoiceStatus.void`, `today_ist()` usage and accept/promotion guards are present —
so GAP-001/003/005/006 appear at least partially addressed. **Each transition below
marked [Verify] needs a named regression test before being claimed Implemented.**

## Enums in code
- Role: worker | employer | admin (admin never public registration)
- ShiftCategory: promoter | usher | event_hospitality | cafe | warehouse | retail | other
- ShiftStatus: open | cancelled | hidden
- SwipeAction: like | pass | super_like
- MatchStatus: pending_employer | matched | confirmed | standby | attended | no_show |
  cancelled | rejected | withdrawn | expired
- FeeStatus: owed | held | paid | waived
- InvoiceStatus: unpaid | pending | paid | failed | refund_requested | refund_approved |
  refunded | void
- PaymentStatus: pending | paid | failed | refunded
- DisputeStatus: open | resolved | rejected
- CancellationReason: schedule_conflict | personal_emergency | illness | travel_issue |
  venue_changed | event_cancelled | staffing_no_longer_needed | worker_unavailable |
  employer_request | policy_violation | other

## 1. Swipe
(none) --like/super_like--> match pending_employer (unique worker+shift row reused)
(none|pending|standby) --pass--> withdrawn [standby pass renumbers — Verify density]
withdrawn|rejected|expired|cancelled --re-like--> pending_employer (same row reopened)
Guards: shift open + date ≥ today IST + not over; employer cannot swipe (403);
blocked pair cannot re-match [Gap GAP-010 — no block entity in enums read].

## 2. Application / Shortlist (pending_employer is both)
pending_employer --employer accept, slot free, no conflict--> matched
pending_employer --employer accept, slots full--> standby (position assigned)
pending_employer|standby --employer reject--> rejected
pending_employer --48h expiry or shift start (scheduler)--> expired [Gap GAP-007 running]
There is no separate shortlist state; candidate ranking (super-like, score) is ordering,
not state. Adding shortlist requires schema + FR change — do not overload pending.

## 3. Booking / Confirmed
matched --worker reconfirm in window (3d before → shift day)--> confirmed
matched|confirmed --cancel (either party, reason)--> cancelled → promote standby
standby --slot frees, eligible (open/future/no conflict/available)--> matched
  [timed offer + auto-advance: Gap GAP-017; current promotion appears immediate — Verify]
Capacity invariant: count(matched+confirmed+attended) ≤ slots, enforced under
lock/FOR UPDATE + recount; parallel accepts tested. Duplicates prevented by
unique (worker, shift). Double-booking: overlapping matched/confirmed blocks accept
and promotion [Verify promotion conflict skip + notification, GAP-003].

## 4. Attendance / Completion
matched|confirmed --employer attended (on/after date IST)--> attended → fee created (owed)
matched|confirmed --employer no_show--> no_show → no fee, reliability falls
attended|no_show --admin dispute correction--> flips state; fee created (owed) or
  held/owed fee → waived [in code admin.py — Verify audit + notify]
Completion = attended (+ optional ratings once per side, only after attended;
  no_show/employer-cancel rating: Gap GAP-006 symmetry).
Contest: worker dispute within window → fee held, excluded from invoices
  [held exists — Verify window, trigger, release on expiry/resolution].

## 5. Shift
open --employer cancel--> cancelled (active matches cancelled, standby released)
open --admin hide--> hidden --admin unhide--> open
open|hidden --admin cancel--> cancelled
Patch guards: hidden/cancelled/past immutable; slots ≥ filled; material change
  notify/re-accept [Verify GAP-002]. No completed/closed shift state — past open
  shifts are filtered by date; consider explicit closure for reporting [Hypothesis].

## 6. Payment / Fee / Invoice
Fee: (attended) --> owed --invoice paid--> paid; owed --dispute/contest--> held
  --resolved for employer--> owed; held|owed --admin waive--> waived (audited);
  paid --refund processed--> owed [re-billable today; waive-vs-rebill policy Gap GAP-022].
  Exactly one fee per match (unique match_id). Fee amount frozen at creation;
  config change affects future fees only.
Invoice: unpaid --pay initiate--> pending --webhook captured--> paid;
  pending --webhook failed--> failed --retry initiate--> pending;
  paid --refund request--> refund_requested --admin approve--> refund_approved
  --admin process--> refunded (payment refunded, fees owed);
  pending/unpaid --fee held/waived--> void [in code — Verify new invoice regeneration].
Payment: pending --> paid | failed; paid --> refunded.
Duplicate callbacks: webhook event_id dedupe + idempotency key on initiate;
  terminal guard: paid/refund states immutable by late failed/captured [Verify GAP-004
  amount/currency/order match + quarantine]. GET must never mutate invoice [Verify].
Payment failure: invoice failed is retryable; employer overdue hold [Gap GAP-040];
  no worker payment state exists — by design (WORKER-005).

## 7. Review (ratings)
(none) --rate 1–5 after attended, once per side--> rating row (immutable in v1;
  edit/delete: not offered). Averages + show_up_rate derived, ratings not in score.

## 8. Verification / Suspension / Dispute
Employer: unverified --admin verify--> is_verified (badge); gating/limits [Gap GAP-011];
  unverify path [Verify]. Worker ID-verified badge: not in enums read [Gap].
User: active --admin suspend--> suspended (OTP/refresh/token blocked) --unsuspend--> active;
  active --delete--> anonymised/deleted (future matches cancelled + promotion,
  tokens revoked). Graduated reliability consequences: P2 GAP-039, no shadow-bans.
Dispute: open --admin resolve--> resolved | rejected; typed categories, evidence,
  fee hold, counterparty response, reopen [Gap GAP-023].

## 9. Replacement / no-show / conflicts (cross-machine)
Worker cancels late or no-shows → slot cannot be refilled after start; standby only
helps pre-start. Replacement flow = cancel → promote eligible standby → reconfirm →
attendance. Employer cancels shift → all active cancelled + notified [Verify GAP-005
notifications on every path incl. admin moderate-cancel and account deletion].
Schedule conflict = overlapping matched/confirmed; travel buffer/rest rules [Gap GAP-018].

## 10. Gap flags vs GAP P0/P1
P0 GAP-001 IST: today_ist present [Verify all comparisons incl. expiry]. GAP-002 patch:
guards present in shifts.py [Verify material-change notify]. GAP-003 accept/promotion:
shift-state + conflict checks present [Verify standby density, suspended/blocked].
GAP-004 webhook: terminal/void logic present [Verify amount/currency]. GAP-005 cancel:
reason enum present [Verify notify + late flag]. GAP-006 attendance: held/waived +
admin correction present [Verify contest window + dispute hold trigger].
P1 still open per enums/code read: report/block entity, verification gating, timed
standby offers, scheduler/outbox/FCM, GST invoice fields, credit hold, org seats.
