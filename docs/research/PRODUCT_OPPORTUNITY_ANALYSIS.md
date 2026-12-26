# ShiftMatch — Product Opportunity Analysis

Date: 2026-12-26 · Standing decisions: workers NEVER pay (non-negotiable); employer
₹149–249/attendance-confirmed filled shift; no wage routing v1; Pune event/promoter
beachhead, one corridor; solo zero-budget. All revenue figures are **[Estimate]** scenarios,
not forecasts. Evidence base: MARKET_RESEARCH.md, COMPETITOR_ANALYSIS.md.

## 1. Opportunity framing
- Problem [Evidence, Medium]: event demand is shift-native and no-show-prone; job boards
  sell postings and leave no-show management to employers; managed staffing requires
  enterprise contracts/payroll. Gap: shift-native capacity + standby + reconfirmation +
  attendance record for SME/agency employers, priced on outcome.
- Wedge: one corridor, agencies/organisers, promoter/usher/event-hospitality shifts.
- Moat hypothesis: local liquidity + reliability data + repeat-booking habit. No network
  effect exists until corridor density is proven; do not claim one.
- Anti-opportunity: national job board, wage payroll, enterprise ATS, worker monetisation.

## 2. Business model comparison
Scoring: ● strong / ◐ mixed / ○ weak, judged for beachhead phase only.

| Model | Revenue quality | Adoption | Worker impact | Ops cost | Payment complexity | Legal risk | Verdict |
|---|---|---|---|---|---|---|---|
| **Per attendance-confirmed filled shift ₹149–249 (employer)** | ● outcome-aligned; ₹199×500/mo ≈ ₹99.5k/mo gross [Estimate] | ◐ needs trust/show-up proof; first shifts free helps | ● free, no wage deduction | ◐ attendance/dispute ops | ◐ invoice+gateway, no wage float | ◐ classification if marketed as guarantee | **Start here (approved)** |
| Per-shift posting fee | ◐ predictable, paid before value | ○ employers compare ₹699/15-day post; pay-for-nothing resentment | ● free | ● low | ● simple | ● low | Reject as primary; possible anti-spam deposit later [Hypothesis] |
| Success commission % of wage (no wage routing) | ◐ scales with pay | ○ wage is off-platform; under-reporting incentive | ◐ free if employer-paid; deduction risk in practice | ○ wage verification disputes | ○ collect on unverified base | ○ looks like staffing margin | Reject v1 |
| Commission with wage routing | ● control + take rate (intl. 20–65% markup context, not transferable) | ◐ same-day pay trust | ◐ fast pay but deduction perception | ○ payroll/support/float | ○ payouts, TDS, failures | ○ aggregator/employer, licensing | Explicitly not v1; revisit only with legal review + Ajju approval |
| Employer subscription (e.g. ₹2,350/mo anchor) | ● recurring | ○ cold-start killer for unknown app | ● free | ● low | ● recurring billing (+~0.99% subscription fee, Razorpay) | ● low | Later, for repeat agencies; bundle included shifts [Estimate] |
| Bulk shift packages / credits (prepaid) | ● cash upfront, volume discount | ◐ agencies with proven volume only | ● free | ◐ credit ledger, expiry/refund rules | ◐ prepaid liability, GST timing [Verify CA] | ◐ refund/consumer terms | Phase 2 after repeat volume; credits = filled shifts, not postings |
| Premium employer tools (favourites analytics, priority standby, multi-seat, exports) | ◐ upsell | ◐ only after core works | ● free if no pay-to-rank workers unfairly | ◐ build cost | ● add-on billing | ● low; fairness if ranking sold | Later; never sell worker visibility in a way that harms free workers' fair access [Policy hypothesis] |
| BGV/verification upsell (employer-paid, vendor) | ◐ margin on vendor | ◐ enterprise/agency demand | ◐ consent + privacy burden | ◐ vendor ops | ● pass-through | ○ Aadhaar/DPDP if mishandled | Later via licensed vendor only |
| Worker fee/premium | — | — | ○ scam signal, supply death | — | — | ○ | **Never (standing decision)** |
| Per-match / per-chat unlock | ○ incentivises fake matches | ○ employer feels cheated on no-show | ● free | ● low | ● simple | ● low | Reject |

## 3. Unit economics scenarios [Estimate — validate]
- 100 filled shifts/mo × ₹199 = ₹19,900 gross; gateway ~2.36% ≈ ₹470; infra+OTP
  ₹900–1,800/mo at 1k users (prior report §8). Covers running costs; not a salary.
- 500/mo × ₹199 = ₹99,500 gross. Constraint is agency sales + no-show ops time, not servers.
- Fee as % of ₹1,200 shift pay: ₹149=12.4%, ₹199=16.6%, ₹249=20.8% — inside event
  coordination-fee range (15–25%) at default, above general staffing markup (8–12% CTC).
  Price-test ₹149 vs ₹199 vs ₹249 by agency segment; do not discount by charging workers.
- Hidden costs: support/disputes (solo time), OTP abuse, standby incentives [Hypothesis],
  GST on fee (inclusive vs plus — CA decision), refund leakage, unpaid-fee collection.

## 4. Adoption / cold-start plan [Hypothesis]
Concierge first: 5 agencies + 300 workers, one corridor, WhatsApp+spreadsheet backup,
measure show-up/time-to-fill/repeat/willingness-to-pay; app workflow must beat WhatsApp
admin time. Supply first, free, hyperlocal (Apna/WorkIndia lesson); anchor demand from
agencies, not individual cafes. First 5 filled shifts free per agency [Estimate] to prove
show-up before first invoice.

## 5. Risks & kill/pivot criteria [Hypothesis thresholds]
- Agencies won't commit ≥200 paid shifts/mo → pivot cafe weekend shifts.
- Show-up rate not better than agency's WhatsApp baseline → reliability product failed; fix
  standby/reconfirm or stop charging.
- Bypass >50% of repeat bookings off-platform → strengthen per-shift value or reprice.
- Safety incident without report/block/verification in place → pause category (P1 gates first).
- Legal opinion says model = staffing/aggregator with unaffordable duties → restructure or stop.

## 6. Roadmap implication
Core → launch → future sequencing in docs/product/PRODUCT_ROADMAP.md and
FEATURE_PRIORITY_MATRIX.md. Monetisation beyond per-filled-shift is post-launch by design.
