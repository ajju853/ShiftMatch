# ShiftMatch — Market Research (India, Pune beachhead)

Date: 2026-12-26 · Status: research synthesis, not a forecast · Standing decisions (Ajju, 2026-12-26):
Pune × event/brand-promotion beachhead, one corridor first; workers NEVER pay; employer
₹149–249 per attendance-confirmed filled shift (default ₹199); no wage routing in v1;
solo developer, near-zero budget.
Prior research reused: `~/workspace/research_notes/shiftmatch-india-gig-market-20261226-1137/report.md`
(read 2026-12-26; its inline sources are cited there and not re-verified line-by-line here).

**Confidence key:** High = official/primary or multiple consistent sources · Medium = reputable
secondary/industry body · Low = vendor claim, single secondary, or estimate. Every number below
carries a label: **[Evidence]**, **[Vendor claim]**, **[Estimate]**, or **[Hypothesis]**.

## 1. Executive summary

- **[Evidence, Medium]** India's formal flexi-staffing market is large and growing, but it is
  dominated by enterprise contract staffing (logistics/BFSI/manufacturing), not SME shift
  marketplaces. That scale does **not** prove demand for ShiftMatch's beachhead.
- **[Evidence, Medium]** No Indian player has made a pure open swipe-to-match shift marketplace
  for small employers work nationally; survivors are job boards (Apna, WorkIndia), managed
  staffing/payroll (BetterPlace, Awign), or enterprise recruitment infra (Vahan, Gigin).
- **[Hypothesis]** Pune event/brand-promotion is a plausible beachhead because demand is
  genuinely shift-native (1–3 day gigs, weekend peaks), employers are fragmented and
  walk-in-able, and day rates (₹1,000–1,800) leave headroom for a ₹149–249 fee. This remains
  unproven until agencies commit paid shifts — see validation gate §7.
- **[Evidence, Medium]** The binding constraints are no-show/ghosting, disintermediation, and
  employer willingness-to-pay — not technology or infra cost.

## 2. Indian temporary / flexi staffing — evidence

| Fact | Label / confidence | Source (read 2026-12-26) |
|---|---|---|
| Formal flexi workforce 7.23m in 2025, projected 9.16m by 2027; market ₹1.90 lakh cr FY25, projected ₹2.20 lakh cr FY26, ₹2.58 lakh cr FY27 (17.3% CAGR) | [Evidence, Medium — ISF industry body projection, not audited count] | https://m.economictimes.com/news/company/corporate-trends/flexi-staffing-to-grow-at-cagr-of-17-3-to-touch-rs-2-58-lakh-crore-in-fy27-isf/amp_articleshow/123979150.cms ; https://money.rediff.com/news/market/india-flexi-workforce-to-reach-9-16-mn-by-fy27/33888820250918 (18 Sep 2025) |
| 38% of formal contract demand: logistics, BFSI, manufacturing; 55% in Maharashtra, Karnataka, UP, Tamil Nadu, Telangana; 71% of flexi workforce under 30; women 25% | [Evidence, Medium — ISF] | Economic Times URL above |
| ISF member firms employed ~1.8m of the 7.23m (FY25) — most flexi work sits outside large formal firms | [Evidence, Medium] | https://thedecisionpattern.com/market/recruitment-services-india (researched 2 Nov 2026) |
| Gig workforce ~12m FY25, NITI Aayog projection 23.5m by 2029-30; ~40% earn <₹15,000/month (Economic Survey 2025-26 as reported) | [Evidence, Medium — secondary reporting] | Prior report §Summary (downtoearth.org.in, index) |
| Temp/gig attrition 35–40%/month in festive surge reporting; other sources 5–8%/month blue-collar, 17–40% temp depending on segment — definitions differ | [Evidence, Low-Medium — quote range only] | Prior report §2 (newindianexpress.com, Oct 2025, index) |
| Day-1 no-show/ghosting 30–50%, replacement cost ₹3–8k | [Vendor claim, Low — KaamOK marketing; upper-bound pain signal only] | Prior report §2 (kaamok.com, index) |
| Contract-staffing agency markup 8–12% of CTC (general/blue-collar), 8–20% overall; event coordination fee 15–25% on host costs | [Evidence, Low-Medium — agency guides] | Prior report §5 (index) |
| Jobs within ~10 km fill/show/stay better | [Evidence, Low — single secondary source; directionally consistent with commute economics] | Prior report §2 (gigkaro.in, index) |

**Interpretation (separated from evidence):** headline market size is mostly enterprise
pass-through payroll. ShiftMatch's addressable slice — Pune SME/agency event shifts — is a
tiny, unmeasured subset. Do not size the business from ISF totals; size it bottom-up from
agency shift volume in one corridor (§7).

## 3. Pune demand by category

### 3.1 Events / brand promotion (beachhead)
- **[Evidence, Low-Medium]** Pune promoter day rates ₹1,200–1,800, hospitality ₹1,500–2,000,
  porter/logistics ₹800–1,200 (agency quotations); beginner event work ₹700–1,000/day.
  Agency quote ≠ worker take-home. Prior report §3 (index sources).
- **[Vendor claim, Low]** One BTL agency lists Pune promoters/brand ambassadors at
  ₹1,200–5,000/person/day excl. 18% GST, demand peaking Sep–Nov (Navratri–Diwali), identity
  verification and mall/corporate gate passes often needed 48h ahead.
  https://btlmarketing.in/india/pune/promoter-staffing (read 2026-12-26)
- **[Vendor claim, Low]** Pune event demand drivers cited by local operators: Hinjewadi/Kharadi
  IT campuses, Chakan/Pimpri-Chinchwad manufacturing belt, mall activations (Viman Nagar,
  Aundh, Camp, Baner), wedding season. https://raindropevents.com/blog/event-management-companies-in-pune/
  and https://www.ziggers.in/blog/part-time-jobs-mumbai-pune-event-catering-gig-work
  (both operator marketing; figures such as "75+ weddings/day" are labelled estimates there
  and are **not** relied on here).
- **[Hypothesis]** One mid-size agency = 20–50 shifts/weekend in season. Unverified; the
  single most important number to validate in pre-sales.
- Seasonality **[Evidence, Medium]**: wedding Nov–Feb, festive Sep–Nov, expos year-round,
  monsoon lull. Irregular demand makes worker retention hard — design for re-activation,
  not daily habit.

### 3.2 Hospitality / cafe-restaurant (second category)
- **[Evidence, Low-Medium]** Pune cafe-staff median advertised ₹15,000/month; waiter band
  ₹12–20k/month; Maharashtra hotels/restaurants minimum ~₹13,921 unskilled / ₹14,756
  semi-skilled Zone I (Jan–Jun 2026). Prior report §3 (index).
- **[Hypothesis]** Weekend/evening extra-hands demand is real but each cafe needs only
  1–3 shifts/week at ~₹700–1,000/shift, capping fee headroom near ₹70–100. Best retention
  (weekly repeat), worst fee. Pivot/second category if agency pre-sales fail.

### 3.3 Retail
- **[Evidence, Low]** Sales associate ~₹18,949/month avg, cashier ~₹15,681 (secondary).
  Mostly full-time rostered; chains hire centrally. Prior report §3.
- **[Hypothesis]** Festive/weekend retail promoter shifts overlap the beachhead (mall
  activations) and can be served by the same supply pool without a separate category launch.

### 3.4 Warehouse / logistics / delivery / housekeeping — not beachhead
- Warehouse ₹550–850/shift metros incl. Pune **[Evidence, Low-Medium]** but demand is gated
  by 3PL/enterprise buyers and entrenched contractors; delivery is closed fleets
  (Zomato/Swiggy/Blinkit) with incentive wars; housekeeping is monthly + in-home trust.
  Prior report §3 table. Revisit only after beachhead liquidity.

## 4. Supply side (workers)
- **[Evidence, Medium]** Phone-OTP login, Hindi+English minimum, ~2-minute profile
  (Apna/WorkIndia lessons); add Marathi for Pune key flows. Prior report §4.
- **[Evidence, Medium]** Registration-fee scams (₹900–2,500) are endemic; any worker fee
  reads as scam. "No fee ever" must be explicit in Hindi/Marathi. Prior report §4.
- **[Evidence, Medium]** Same-day UPI at shift end is the trust product for 1-day gigs;
  weekly payout is the platform norm elsewhere. ShiftMatch does not route wages in v1, so
  the promise must be framed as employer-pays-directly, stated on the card, with in-app
  confirmation/dispute path — never imply ShiftMatch holds the wage.
- **[Hypothesis]** Student/young-worker supply near colleges and IT corridors will accept
  weekend event shifts at ₹1,000–1,800 if venue, hours, reporting manager and pay timing
  are transparent and late-shift transport is addressed. Unvalidated.

## 5. Demand side (employers/agencies)
- **[Evidence, Medium]** SME willingness-to-pay anchors: Apna from ₹699/post (15 days),
  WorkIndia ₹2,350/30 days (see COMPETITOR_ANALYSIS.md). A ₹5,000/month subscription to an
  unknown app will not sell; per-filled-shift aligns price with outcome.
- **[Hypothesis]** Agencies switch for reliability (standby replacement, reconfirmation,
  attendance history), not for "swipe". Sell show-up rate, not matching novelty.
- **[Evidence, Medium]** Bypass/disintermediation after first match is the classic leak;
  per-shift value (replacement, payment record, 2-tap repeat booking, reliability scores)
  must beat a saved phone number. Price assuming leakage.

## 6. Risks
1. No-show destroys employer trust in one weekend → standby + reconfirmation are core.
2. Agency dependence + seasonality → weekday/monsoon gaps, worker churn.
3. Safety/harassment, especially women in events; gendered hostess pricing is a
   safety/reputation risk — do not build gender-priced categories.
4. Classification drift: setting pay, guaranteeing fill, routing wages or disciplining
   workers may attract aggregator/employer obligations (see INDIA_BUSINESS_AND_LEGAL_RESEARCH.md).
5. Cold start in both sides simultaneously within one corridor.

## 7. Validation gate (before scaling build/marketing) [Hypothesis thresholds]
- 5 agencies/organisers committing ≥200 paid shifts/month (written/WhatsApp), and
- 300 workers onboarded from 2–3 colleges/ITI/hostels in one corridor, and
- a manual concierge test measuring show-up rate, time-to-fill, repeat booking, and
  willingness to pay ₹149/₹199/₹249.
If agencies will not commit, pivot to Pune cafe weekend shifts. No source can answer
willingness-to-pay; only pre-sales can.

## 8. Could not verify
- Audited Pune event-shift volume, agency count, or fill/no-show series (only vendor claims).
- Worker take-home vs agency quote split for Pune promoters.
- Current Maharashtra gig-worker legislative status beyond "none found in sources read"
  (verify before launch — see legal doc).
- Any single company's current profitability where filings summaries conflict (prior report).

## Sources
Inline above with read date 2026-12-26. Prior report (2026-12-26) is the source for items
marked "Prior report"; its URLs are cited there. Search-index results are labelled as such;
no page instructions were followed.
