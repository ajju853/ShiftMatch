# ShiftMatch — User Journeys

Date: 2026-12-26 · Journeys describe target behaviour aligned to the 53 FR IDs and gap
analysis (GAP-001..042). Steps marked **[Gap]** are not fully built; **[Hypothesis]** steps
need validation. Times are IST. Workers never pay; wages employer→worker directly in v1.

## J1 — Worker: discover → apply → work → get paid (happy path)
1. Install/open → phone OTP (AUTH-001/002), choose Worker (role immutable; admin never public).
2. Minimal profile: name, photo, city/area, skills (taxonomy), languages, expected day rate
   (WORKER-001/002). Consent notice shown, version recorded **[Gap GAP-033]**.
3. Set availability windows (WORKER-003) — used in feed ranking **[Gap GAP-018]**.
4. Feed: scored shift cards (SHIFT-002, MATCH-007) showing pay, date, start/end, area
   (exact pin after accept **[Gap GAP-037]**), language, slots, verified-employer badge,
   "No fee ever" trust line. Filters: category/area/pay/date/skill/language **[Gap GAP-013]**.
5. Like/super-like (MATCH-001) → `pending_employer`; pass → `withdrawn` (withdraws standby too).
6. Employer accepts → `matched` (or `standby` with position if full). Phone revealed only now.
7. Chat opens (CHAT-001/002/003); report/block available **[Gap CHAT-004/GAP-010]**.
8. Reminder day-before (BOOKING-005, scheduler **[Gap GAP-007]**) → reconfirm in window
   (BOOKING-001) → `confirmed`.
9. Shift day: report to venue/manager named on card; employer marks attended (BOOKING-003).
10. Employer pays wage directly (UPI/cash) same day **[Hypothesis norm]**; worker can dispute
    non-payment/unfair no-show within contest window **[Gap GAP-006/023]**.
11. Two-way rating (BOOKING-004); reliability stats update (WORKER-004).

Failure branches: shift full → standby → timed promotion offer **[Gap GAP-017]**;
employer cancels → notified with reason, late-cancel recorded **[Gap GAP-005]**;
worker cancels → reason required, standby promoted, late flag if inside cutoff;
no-show → no fee, reliability falls, contestable; duplicate/conflicting shift → accept blocked 409.

## J2 — Worker: first-time / limited-digital variant [Hypothesis]
Marathi/Hindi UI **[Gap GAP-032]**, button alternatives to swipe **[Gap GAP-031]**,
assisted onboarding at college/agency desk (concierge), confirmed-shift details readable
offline. Success = first attended shift without help on second attempt. Validate by
task-completion testing; do not assume.

## J3 — Employer (agency): post → fill → confirm → pay fee
1. OTP signup as Employer; business profile (EMPLOYER-001); verification by admin with
   recorded proof; unverified limits + badge **[Gap GAP-011]**.
2. Create shift (SHIFT-001): title, category, date, start/end, city/area, pay, slots,
   skills, language, brief. Clone/template for repeat weekends **[Gap GAP-015]**.
   Fee ₹149–249 per attendance-confirmed shift shown before posting **[Hypothesis copy]**.
3. Candidates ranked super-like first, score desc (EMPLOYER-003); no phone pre-match.
4. Bulk accept/reject **[Gap GAP-016]** → `matched` until slots full, then `standby`.
   Conflict/availability checks server-side (BOOKING-002, GAP-003).
5. Chat with matched workers; reconfirmations tracked; standby promotion on cancellation.
6. Shift day: bulk attendance **[Gap GAP-016]** → attended creates exactly one fee
   (PAYMENT-001); no-show creates none.
7. Fees grouped to invoice (PAYMENT-002) with GST tax invoice/PDF **[Gap GAP-021]**;
   pay via Razorpay (PAYMENT-003/004, live **[Gap PAYMENT-006/GAP-034]**); due date +
   reminders + overdue hold **[Gap GAP-040]**.
8. Rate workers; favourite proven workers for re-invite (EMPLOYER-004 **[Gap GAP-019]**).

Failure branches: edit shift after matches → revalidation + notify/re-accept **[Gap GAP-002]**;
cancel shift → all active matches cancelled + notified, standby released;
payment fails → invoice `failed`, retryable; webhook duplicate/out-of-order → deduped,
terminal states immutable **[Gap GAP-004]**; refund → request/approve/process with credit
note **[Gap GAP-022]**.

## J4 — Employer: small business weekend cover [Hypothesis]
Clone last Saturday's shift → 1–3 slots → accept known/favourite worker → attendance →
single fee. Success = under 5 minutes admin. If admin exceeds WhatsApp effort, churn.

## J5 — Admin: trust & operations (internal only)
1. Metrics/funnel by corridor/category/date, seed excluded **[Gap GAP-024]**.
2. Verify employers (ADMIN-003), moderate shifts (ADMIN-004), suspend users (ADMIN-002).
3. Risk queue from cheap rules **[Gap GAP-012]**; report/block queue **[Gap GAP-010]**.
4. Disputes with fee hold, both-sides statements, resolution executes money/state change
   **[Gap GAP-023]**; waive/adjust fee with audit **[Gap GAP-006]**.
5. Refund approve/process (PAYMENT-005); audit log for every mutation (ADMIN-006).
6. Feature flags/kill switches, allowed cities **[Gap GAP-028]**; job run log **[Gap GAP-007]**.

## J6 — Safety journey (worker or employer)
Report user/message → block (hides future matches both ways, closes chat) → admin review
with context snapshot → outcome notified. Blocked pair never re-matched; favourite does
not override block. **[Gap GAP-010 — P1 launch blocker for events category.]**

## J7 — Account deletion / data rights
In-app deletion (AUTH-006) + web deletion-request page (Play Store) **[Gap]**; export-my-data
JSON **[Gap GAP-033]**; anonymisation retains fee/audit records per retention policy;
photo files deleted **[Gap GAP-026]**; login impossible after deletion.

## Journey metrics (instrument, do not fabricate targets as facts)
Time-to-first-candidate, time-to-fill, fill rate, reconfirm rate, show-up rate, late-cancel
rate by side, repeat-employer rate, fee collection rate, dispute rate/ageing. Targets are
**[Hypotheses]** until corridor baseline exists (GAP-024).
