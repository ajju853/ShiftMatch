# ShiftMatch — Competitor Analysis

Date: 2026-12-26 · Indian evidence and international inspiration are kept separate.
**No design copying:** patterns below are described functionally; ShiftMatch UI must be
original (Phase 8 redesign). Prices read 2026-12-26 unless dated otherwise; prices change.

## 1. Indian competitors (evidence)

### 1.1 Summary table
| Player | Model | Mobile/Web | Who pays (published) | Shift-native? |
|---|---|---|---|---|
| Apna | Blue/grey-collar job marketplace + community, pincode matching | App-first; employer web | Employer: from ₹699/post, 15 days live; bundles ₹1,949/3 credits, ₹3,649/6, ₹7,099/13; enterprise/pay-per-hire | No — job listings |
| WorkIndia | Blue/grey-collar job board, direct call/WhatsApp to HR, Hindi+English | App + employer web | Employer: ₹2,350/30d, ₹4,999/90d, ₹11,000/365d, 1 active job; per-contact unlocks | No — job listings |
| Indeed India | General job board, sponsored jobs | Web + app, employer dashboard | Free posts (direct employers; agencies ineligible); sponsored budget pay-per-click/started application, billed monthly or at ₹500 | No |
| Job Hai (Info Edge) | Blue-collar job board | App + web | Free posting; freemium (paid plans not published in sources read) | No |
| Gigin | AI hiring + background verification for enterprise | Enterprise web | Employer usage/credit-based; free for seekers | No (pivoted from gig app) |
| BetterPlace | Frontline workforce SaaS + staffing (hire/verify/attendance/payroll) | Enterprise web/app | Enterprise SaaS + staffing margin; no public per-worker price | Managed, not open marketplace |
| Vahan.ai | WhatsApp/AI recruitment for gig platforms | WhatsApp-led | Enterprise per-hire/managed, not public | No — customer is the platform |
| Awign / Smartstaff / Taskmo | Managed work-as-a-service / workforce mgmt / on-demand staffing | Enterprise | Enterprise outcome/staffing margin | Managed; Taskmo acquired by Quess 2024, Smartstaff struggling/pivoted (conflicting reports) |

Sources: prior report §1 (index, 2026-12-26);
https://www.rekrutek.ai/compare/workindia-vs-apna/ (updated 20 Dec 2026);
http://egig.in/compare/indeed-alternatives and https://egig.in/compare/job-sites-india
(prices read 30–31 Oct 2026 by that site);
https://interviewersignal.com/blog/best-job-boards-india-for-employers-2027 (Dec 2026).
Confidence: Medium on published prices (multiple consistent secondaries), Low on scale/
profitability claims (company claims, conflicting filings summaries).

### 1.2 Dimension comparison (Indian players)
- **Onboarding:** Apna ~2-minute profile, phone-first, pincode radius; WorkIndia phone
  signup, Hindi+English, "call HR directly, no middlemen". Lesson: email/password and long
  forms kill worker conversion. ShiftMatch: phone OTP + minimal profile (AUTH/WORKER FRs).
- **Discovery:** Job-list search/filter + radius, not shift cards with date/time/pay/slots.
  Salary shown on listings is now table stakes in Pune (Apna/WorkIndia showed pay on 20/20
  sampled Pune listings, 30 Oct 2026 — egig.in). ShiftMatch must show pay/date/time/venue
  area/language on every card.
- **Matching:** Applicant lists + employer screening; no capacity/slots, standby, or
  reconfirmation concept. This is ShiftMatch's functional differentiation — if reliability
  is actually delivered.
- **Hiring workflow:** Call/WhatsApp off-platform (WorkIndia) = fast but no attendance,
  no-show, or payment record. Apna adds walk-in drives, WhatsApp invites, boosting for
  enterprise. ShiftMatch keeps workflow in-app (accept/standby/reconfirm/attendance) —
  more friction, but creates the reliability data employers pay for. Risk: employers prefer
  WhatsApp speed; mitigate with 1-tap actions and notifications, not forms.
- **Chat/notifications:** Largely off-platform (phone/WhatsApp) for job boards; enterprise
  tools use WhatsApp/AI voice in Indian languages (Vahan, Apna voice-AI pivot). ShiftMatch
  in-app chat + push is necessary for safety/audit, but a WhatsApp notification fallback is
  a credible P2 (see TECHNOLOGY_RESEARCH.md) — subject to template/consent rules.
- **Attendance/payments:** Job boards: none. Managed players: attendance/payroll/compliance
  is the product (BetterPlace/Smartstaff) — and the loss-making cost centre. ShiftMatch v1:
  employer-marked attendance triggers only the platform fee; wages paid employer→worker
  directly. Do not drift into payroll.
- **Ratings/trust:** Thin on job boards (profiles, verified badges); BGV is an enterprise
  upsell (Gigin Verifyin, BetterPlace). ShiftMatch: attendance-based reliability +
  two-way ratings + verified-employer badge; optional ID-verified badge later via vendor.
- **Pricing:** Employer-only everywhere; worker-free is universal. Published SME anchors
  ₹699/post and ₹2,350/month (above). Per-filled-shift ₹149–249 must be sold against
  agency markup (8–12% CTC; event coordination 15–25%), not against job-board posting.
- **UX strengths to learn from (not copy):** Apna supply-first virality, pincode matching,
  Hindi UI; WorkIndia direct-contact immediacy. **Weaknesses:** no shift capacity, no
  no-show management ("no-show management is on you" — 100hires summary), candidate spam,
  off-platform leakage with no record.

### 1.3 Indian opportunities for ShiftMatch
1. Shift-native capacity + standby + reconfirmation + attendance record — absent in boards.
2. Marathi worker UI (WorkIndia is Hindi/English) for Pune corridor.
3. Reliability score from attendance (not ratings alone), visible to both sides.
4. Per-attendance-confirmed pricing (pay only when worker shows) vs pay-to-post.
5. Safety: verified venue/employer, phone masked until match, report/block, late-shift
   transport note — especially for women in events.

## 2. International inspiration (NOT Indian evidence)

US shift marketplaces solve a different labour-law/payroll problem (W-2 vs 1099, platform
pays worker, insurance bundled). Their pricing does **not** transfer to Pune; their
workflow patterns may, adapted.

| Player | Model | Pricing (published, read via secondary 23 Dec 2026) | Pattern worth adapting |
|---|---|---|---|
| Instawork | Vetted hourly pool: hospitality, warehouse, retail, events; employer sets pay, platform floor rate per market/role; clock-in, approve hours, rate; platform pays worker | All-inclusive hourly bill rate = worker pay + 20–65% markup; some hospitality pages +$10/shift booking fee; permanent-hire packages from $600/post | Pay shown upfront; bill-rate transparency at booking; favourites/repeat workers; trial shift → direct hire path |
| GigSmart | Post shift, set pay, review workers before confirming; 1099 or W-2 via employer-of-record partner; background check add-on | 35% service fee (1099, $25/shift min), 45% (W-2, $45 min); BGC raises min to $35; fee shown before posting | Published fee maths before posting; review-before-confirm; favourited/repeat workers surfaced first ("Smart Hire AI" claim) |
| Indeed Flex | Shift marketplace arm of Indeed | Breakdown shown before confirm (secondary) | Fee breakdown before commitment |
| Qwick / Wonolo | Hospitality / frontline shift marketplaces | Qwick 22.5% per gig (secondary); Wonolo by quote | Category focus (Qwick hospitality) supports beachhead logic |

Sources: https://tekenza.com/blog/best-on-demand-staffing-companies/ (vendor pages read
23 Dec 2026 by that site); https://ainotely.com/lists/best-temp-staffing-apps/ (19 Dec 2026);
https://www.hackceleration.com/labs/use-case/restaurant-staffing-app ;
https://tavdex.com/blog/best-staffing-agencies/ (23 Dec 2026). Confidence: Medium-Low —
secondary compilations of vendor pages; fill-rate claims (e.g. GigSmart "92% last-minute
fill", Instawork "filled within six hours") are vendor claims, not audited.

**Explicit non-transfers:** percentage-of-wage markup with platform wage routing, W-2/EOR
employment, bundled insurance/taxes, US background-check norms, card holds. Adopting any
of these in India changes legal classification and cost structure (see legal doc) and
contradicts the no-wage-routing v1 decision.

## 3. Positioning statement [Hypothesis]
For Pune event agencies/organisers who lose money to day-of no-shows, ShiftMatch is a
shift-native booking tool with standby replacement and an attendance record, priced only
on attendance-confirmed shifts — unlike job boards that sell postings and leave no-show
management to the employer, and unlike managed staffing firms that require enterprise
contracts and payroll pass-through.

## 4. Could not verify
- Enterprise per-hire prices (Vahan, BetterPlace, Awign, Gigin) — not public.
- Audited fill/no-show rates for any player above.
- Current in-app UX details beyond public pages/listings (no accounts created, no live
  browser session used; search-index + prior research only).
