# ShiftMatch — Market Research

Distilled 2026-12-26 from the India research report
(`~/workspace/research_notes/shiftmatch-india-gig-market-20261226-1137/report.md`,
sources cited inline there, read 2026-12-26) plus web research on global players
(sources below, searched 2026-12-26). Estimates are labelled *estimate*.

## 1. India: the landscape

India's gig workforce was ~12 million in FY25 (7.7m FY21), projected 23.5m by 2029-30
(NITI Aayog); ~40% earn under ₹15,000/month. The consistent lesson: **workers do not
pay, small employers pay reluctantly and little, and liquidity is local.**

| Player | Model | Who pays | Status / lesson |
|---|---|---|---|
| Apna | Blue/grey-collar job marketplace, pincode matching | Employer: posts from ₹699/15d, pay-per-hire | $1.1bn valuation 2021; revenue fell ~₹188cr FY23 → ~₹140cr FY24/25; supply virality ≠ revenue |
| WorkIndia | Job board, direct call/WhatsApp to HR, Hindi+English | Employer: ₹2,350/30d–₹11,000/365d, per-contact | FY25 ₹80cr revenue, ₹23.1cr loss; closest to sustainable job board |
| Gigin | AI hiring + background verification for enterprise | Employer, usage-based | Pivoted from worker marketplace to enterprise BGV |
| BetterPlace | Full-stack frontline workforce + staffing | Enterprise SaaS + staffing margin | FY25 ₹1,451cr revenue (mostly pass-through), ₹161cr loss; scale without profit |
| Vahan.ai | WhatsApp/AI recruitment for gig platforms | Enterprise per-hire | Customer is the platform, not the SME |
| Smartstaff / Taskmo | Workforce SaaS / on-demand staffing | Enterprise | Struggling/absorbed (Taskmo→Quess 2024); contractor + WhatsApp group is the real incumbent |
| Awign | Managed work-as-a-service | Enterprise, outcome-based | ₹203.8cr FY25 revenue, ₹65.9cr loss; managed ops ≠ marketplace |
| Urban Company | Managed home services | Customer; partner commission | Best-documented earnings (~₹28,322/month avg partner) but heavy ops, not replicable solo |
| Zomato/Swiggy fleets | Closed gig fleets, per-order pay | Platform | Incentives war ShiftMatch cannot enter |

Failures pattern (Babajob, Aasaanjobs/Waah/OLX People): job-board liquidity without a
transaction, monetising thin-margin SMBs, high-touch sales. Survivors: (a) job boards
monetising employers, (b) managed staffing/payroll for enterprises, (c) acquired.
**Nobody has made a pure open swipe-to-match shift marketplace for small employers work
nationally** — ShiftMatch's opening is narrow and local, not national.

Cold-start lessons: supply first and free; hyperlocal (jobs within ~10 km fill/show/stay
better); Hindi/regional language; WhatsApp/call beats long forms; anchor demand from a
few agencies beats broad employer acquisition.

Fill/no-show numbers (vendor claims, treat as upper-bound pain): day-1 no-show/ghosting
30–50%, monthly churn 10–20%, temp attrition 35–40%/month in festive surge reporting,
replacement cost ₹3–8k per rehire. Design consequence: standby bench, morning
reconfirmation, attendance-based reliability — already in the product.

## 2. Beachhead decision

**Pune × event & brand-promotion shifts** (promoters, registration/usher, event
hospitality). Pay anchors: Pune promoter ₹1,200–1,800/day, hospitality ₹1,500–2,000;
agency coordination fees 15–25% and contract-staffing markup 8–12% imply headroom for a
₹149–₹249 per-filled-shift fee (*estimate* to validate). Cafe weekend shifts
(~₹700–1,000/shift *estimate*) are the second category/pivot; warehouse (₹550–850/shift,
enterprise gatekeepers), delivery (closed fleets), housekeeping (in-home trust) are not
first. Launch in one corridor, not all Pune. Seasonality: weddings Nov–Feb, expo/festive
peaks, monsoon lull.

Worker side: phone OTP only; Hindi+English minimum, Marathi differentiator in Pune;
same-day UPI at shift end is the trust product; any worker fee reads as scam
(registration-fee frauds ₹900–2,500 are endemic) — "no fee ever" messaging required;
do not collect/store full Aadhaar in v1; women's safety (verified employer, exact venue,
reporting manager, end time, late-shift transport, report/block) is a feature.

Employer side: pain is day-of no-show, not candidate volume; sell reliability, not
"swipe". Bypass risk is structural — per-shift value (standby replacement, payment
record, 2-tap repeat booking, reliability scores) must beat a saved phone number.

Monetisation: per attendance-confirmed filled shift ₹149–₹249 (*estimate*), first
shifts free per agency; subscription only after repeat volume; never per-match/per-chat
(incentivises fake matches); never worker-side; wage commission only with payroll/legal
capacity. Compliance notes (DPDP Act duties from 13 May 2027, Code on Social Security
aggregator contribution 1–2% capped 5%, Karnataka gig fee vs none found for Maharashtra,
Play Store account deletion): SECURITY_AND_PRIVACY.md. Practical costs: MSG91 OTP
₹0.25/OTP at 5k pack (verified live 2026-12-26) vs Firebase ~₹6.50/SMS; hosting
Hetzner ~$7/month or Supabase Pro $25/month; total ₹900–₹1,800/month at 1k users,
₹2,500–₹6,000 at 10k (*estimates*).

## 3. Global players (web research, 2026-12-26)

| Player | Model | Onboarding / trust | Matching | Payments | Who pays |
|---|---|---|---|---|---|
| **Instawork** (US/CA) | On-demand staffing marketplace; Pros are W-2 via staffing subsidiary (some 1099 by market) | Background + identity checks, skill quizzes/AI interviews, ratings, lateness tracking, GPS clock-in, paid backup workers | Algorithm decides who sees a shift (history, training, ratings); favourites/roster, Top Pro early access | Weekly default, same-day Instapay; card hold on accept, charge after shift | Employer all-in hourly bill rate incl. undisclosed take rate, taxes, insurance; conversion fee $2,500 → $1,000 after 320h. No subscription |
| **Wonolo** (US) | On-demand staffing, 1099 + W-2 (Grow2) in one platform; light-industrial first | Background checks, badges (Wonolo U), ratings, GPS check-in | ML matching on skills/badges/attendance/proximity; predictive no-show model (~80% claimed) | 1–2 business days; worker Trust & Safety fee $0.65–0.70/hr reported | Employer markup 45% (1099) / 55% (W-2) of worker pay per customer agreement; late-cancel up to 50% |
| **Bluecrew** (US, Employbridge) | Workforce-as-a-service; workers are W-2 employees of Employbridge | I-9/W-4, background-check consent, safety training, E-Verify | Algorithmic matching on quality/fit from work history | Weekly Fridays; On Demand Pay up to 75% early for $1.25/request | Employer markup on W-2 wages (not published); full employment admin bundled |
| **JobGet** (US; owns Snagajob) | Mobile-first hourly job marketplace, not shift staffing | Profile + resume, one-tap apply, direct manager messaging, interview scheduling + reminders | AI skills matching (JobGenie), swipe-to-apply | No wage handling; GetCash gamification for seekers | Employer advertising ~$16/day Standard, $23/day Pro, pay-per-qualified-applicant; enterprise ATS products |
| **Snagajob** (US, JobGet since Nov 2024) | Hourly job board | Employer verification (business docs), screening questions, Easy Apply | Search + sponsored ranking | No wage handling | Free postings; sponsored pay-per-Apply-click with budgets from $5/day; no published per-click price |
| **Indeed Flex** (US/UK, ex-Syft) | Temporary staffing marketplace; W-2 (US) / PAYE employment business (UK) | Virtual verification interviews, right-to-work checks, ratings pools | AI Smart Matching, talent pools, geolocation attendance | Weekly + Same Day Pay (50% within 1h, fee-free US; £1.50 optional Instant Pay UK) | Employer per-shift fee; UK published 15% of staff pay + statutory on-costs, 4h minimum, permanent intro fee; US quote-based |

Sources: Instawork — https://www.teardown.ai/companies/instawork ·
https://gtmunpacked.com/what-is/instawork/ · https://akta.pro/company-profiles/0000du3/instawork ·
https://startups.rip/company/instawork. Wonolo — https://akta.pro/company-profiles/00005nh/wonolo ·
https://velavix.com/blog/best-temporary-staffing-agencies/ ·
https://www.whatjobs.com/news/what-reviews-wonolo-2026-the-responsive-marketplace-for-frontline-staffing/.
Bluecrew — https://gigjobs.com/articles/bluecrew-review ·
https://www.employbridge.com/faq-and-support · https://akta.pro/company-profiles/0004wpl/bluecrew.
JobGet — https://akta.pro/company-profiles/0000cqr/jobget ·
https://fundraisingfox.com/companies/jobget. Snagajob — https://avahr.com/snagajob-reviews/ ·
https://bestforsmallbusiness.reviews/hiring-scheduling/snagajob/ ·
https://www.techradar.com/pro/snagajob-review. Indeed Flex —
https://akta.pro/company-profiles/00069lw/indeed-flex ·
https://indeedflex.com/career-hub/guides/indeed-flex-vs-wonolo ·
https://joincrewpool.com/guides/crewpool-vs-gaffr-vs-indeed-flex-vs-hap/.
Secondary/aggregator sources; company claims (fill/show rates, worker counts) unverified.

## 4. What ShiftMatch borrows / avoids

Borrows: employer-pays-per-filled-shift (Instawork/Indeed Flex transaction model, scaled
to a flat ₹149–₹249 instead of 15–55% markup because ShiftMatch does not employ, insure
or payroll the worker); backup/standby workers as the reliability mechanism (Instawork);
attendance history + ratings in ranking (all staffing players); favourites/repeat booking
as anti-bypass (Instawork roster, Wonolo preferred lists — Planned); swipe/one-tap apply
(JobGet) with direct chat only after accept; same-day pay expectation-setting (employer
pays worker directly; ShiftMatch states it on the card).

Avoids: W-2/PAYE employment, payroll, insurance and background-check operations
(Bluecrew/Indeed Flex/Instawork cost structure — the loss-making managed model in India
too); worker-side fees of any kind, including Wonolo-style trust-and-safety deductions
(scam signal in India); pay-per-click/per-applicant advertising (Snagajob/JobGet —
employers pay for clicks, not attendance, and feel cheated on no-show); national launch
and category sprawl; setting worker wages dynamically (classification risk).

## 5. Could not verify

Exact take rates (Instawork, Bluecrew, Indeed Flex US); audited fill/no-show series for
Indian SME shift work; whether Pune agencies will pay ₹149–₹249/shift (requires
pre-sales); current Maharashtra gig-legislation status beyond "none found";
Smartstaff/BetterPlace financial splits (conflicting secondary summaries).
