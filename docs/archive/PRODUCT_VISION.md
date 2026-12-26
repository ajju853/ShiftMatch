# ShiftMatch — Product Vision

Status key used across all docs: **Implemented** = in code on `feat/complete-product`
(merged to master via PR #1 for the v1 core), **In progress** = being built in parallel,
**Planned** = not built. Date of record: 2026-12-26.

## One line

Swipe shifts. Match instantly. Show up. Get paid by the employer the same day.
ShiftMatch is a Tinder-style shift-matching marketplace for gig work in India,
starting with **Pune × event & brand-promotion shifts** (promoters, registration/usher,
event hospitality/support).

## The problem

- Event agencies, malls, expo and wedding organisers in Pune need 5–50 extra hands for
  1–3 days, often confirmed days before the event. Their current channel is a contractor
  with a WhatsApp group.
- The failure mode is not finding names; it is **no-show on the day** (vendor claims of
  30–50% day-1 ghosting in Indian blue-collar hiring; see MARKET_RESEARCH.md). A peak-day
  shift cannot be re-staffed at 9 am.
- Workers (students, young part-timers) want nearby, clearly-priced, short shifts without
  paying any "registration fee" — fee-charging is the signature of job scams in India.

## The product bet

**Swipe is the interface; reliability is the product.** The swipe deck makes applying
frictionless, but what an employer pays for is: a ranked candidate list, a standby bench
that auto-promotes on cancellation, a reconfirmation step before the shift, an
attendance record, and a show-up rate per worker.

## Business model (decided)

- **Workers never pay.** No fee, no premium tier, ever. (BR-001)
- **Employer pays ₹149–₹249 per attendance-confirmed filled shift** (default ₹199,
  `FEE_PER_FILLED_SHIFT_INR` in `backend/app/config.py`, range-validated).
  No fee for a swipe, a match, a booking, or a no-show. (BR-002)
- **No wage routing in v1.** Employer pays the worker directly (UPI/cash); ShiftMatch
  only keeps the fee ledger (`fees` table, `GET /employer/fees`). This avoids payroll,
  GST-on-wages and employer-classification obligations until volume justifies them.
- Unit sanity (estimate): 500 filled shifts/month × ₹199 ≈ ₹99,500/month gross;
  100/month ≈ ₹19,900 — still covers running costs (₹900–₹6,000/month, MARKET_RESEARCH §8).

## Beachhead and expansion

1. **Now:** one Pune corridor (Baner–Hinjewadi–Wakad *or* Koregaon Park–Viman Nagar–Kharadi),
   event/promotion shifts. Liquidity is local: jobs within ~10 km fill and show better.
2. **Second category:** Pune cafe/restaurant weekend shifts (year-round, repeat weekly)
   if agency pre-sales fail or as the retention layer.
3. **Second city:** Mumbai events. Not Bengaluru first (state gig-welfare fee, enterprise
   gatekeepers), not warehouse/delivery/housekeeping first (see MARKET_RESEARCH §3).

Validation gate (estimate, from research): 5 agencies/organisers committing ≥200 paid
shifts/month and ~300 workers onboarded from 2–3 colleges/hostels, with a manual
concierge test measuring show-up rate before scaling the app.

## What ShiftMatch is not

- Not a job board (no listings that sit for weeks; every shift has a date, slots, pay).
- Not a staffing agency (no fill guarantee, no payroll, no training, no replacements
  promised by humans — standby promotion is the mechanism).
- Not a wage/payment platform in v1.
- Not national at launch. One city, one category, one corridor.

## Success metrics (targets to validate, not yet measured)

| Metric | Why | Initial target (estimate) |
|---|---|---|
| Show-up rate (attended / confirmed) | The product | ≥ 85% |
| Fill rate (slots attended / slots posted) | Employer trust | ≥ 80% |
| Time to first candidate | Liquidity | < 4 hours |
| Repeat employer rate (2nd shift posted) | Retention / anti-bypass | ≥ 50% |
| Worker repeat rate (2nd shift attended) | Supply quality | ≥ 40% |
| Fee collection rate (paid / owed) | Revenue reality | ≥ 90% |

## Current state (2026-12-26)

Implemented: phone-OTP auth, worker/employer profiles, shift CRUD, compatibility-scored
feed, swipe → match → standby → reconfirm → attendance → fee ledger, chat (REST +
WebSocket), two-way ratings, React Native + web frontend wired to the real API.
In progress: seed data, admin role/APIs + dashboard, notifications, payments sandbox,
availability/conflict detection, match expiration, chat read receipts, photo upload,
account deletion, Android build, security review, production prep.
