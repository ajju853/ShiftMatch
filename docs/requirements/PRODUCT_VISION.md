# ShiftMatch — Product Vision
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

## One line
Swipe shifts. Match instantly. Show up. Get paid by the employer the same day. Tinder-style shift-matching for gig work in India, beachhead **Pune × event/brand-promotion** (promoters, usher/registration, event hospitality).
## Problem
Agencies/malls/expo/wedding organisers need 5–50 hands for 1–3 days; incumbent is contractor + WhatsApp group. Failure mode is day-of **no-show** (vendor claims 30–50% day-1 ghosting — upper-bound pain, see [MARKET_RESEARCH](MARKET_RESEARCH.md)), not finding names. Workers want nearby, clearly-priced short shifts and never a registration fee (fee-charging = job-scam signature in India).
## Bet
**Swipe is the interface; reliability is the product** — ranked candidates, standby bench auto-promoting on cancel, reconfirmation, attendance record, show-up rate.
## Business model (decided)
- Workers **never pay** (WORKER-005/BR-001). Employer pays **₹149–249 per attendance-confirmed filled shift, default ₹199**; no fee on swipe/match/booking/no-show.
- No wage routing v1: employer pays worker directly (UPI/cash); ShiftMatch keeps fee ledger/invoices only.
- Unit sanity (*estimate*): 500 filled/month × ₹199 ≈ ₹99,500 gross; 100/month ≈ ₹19,900 vs running costs est. ₹900–6,000/month.
## Beachhead & expansion
1. One Pune corridor (Baner–Hinjewadi–Wakad *or* Koregaon Park–Viman Nagar–Kharadi), events. Liquidity local (~10 km).
2. Pune cafe weekend shifts (retention/second category). 3. Mumbai events. Not Bengaluru/warehouse/delivery/housekeeping first.
Validation gate (*estimate*): 5 agencies committing ≥200 paid shifts/month, ~300 workers from 2–3 colleges/hostels, concierge show-up measurement before scaling.
## Not this
Not a job board, not a staffing agency (no fill guarantee/payroll/training), not a wage platform v1, not national at launch.
## Success metrics (targets to validate, NOT measured)
Show-up ≥85% · fill ≥80% · time-to-first-candidate <4h · repeat employer ≥50% · worker repeat ≥40% · fee collection ≥90%.
## Current state 2026-12-26
Implemented backend: OTP auth, profiles, shifts, score 35/25/20/10/10, swipe/match/standby/reconfirm/attendance/fee, chat REST+WS+read receipts, ratings, admin+metrics+disputes+audit, notifications, payments **sandbox**, availability+conflict block, match expiration, photo upload, account deletion, seed (32 workers/12 employers/56 shifts). 45 backend tests pass. Frontend RN 0.73.4 wired (worker/employer). **Not yet:** admin UI, notifications UI, Android (Phases 4–5), real SMS/payments/push.
Links: [COMPLETE_PRD](COMPLETE_PRD.md) · [BUSINESS_REQUIREMENTS](BUSINESS_REQUIREMENTS.md) · [MARKET_RESEARCH](MARKET_RESEARCH.md)
