# ShiftMatch — User Personas (hypotheses, not interview findings)

Date: 2026-12-26 · **No interviews were conducted for this document.** Every persona is a
labelled **[Hypothesis]** built from market research (MARKET_RESEARCH.md), competitor
patterns, and the beachhead decision. Names are fictional composites. Validate or kill
each persona in concierge pre-sales before treating any attribute as fact.
Standing rules: workers never pay; only two public roles (Worker, Employer); Admin internal.

## Worker personas

### W1 — First-time gig worker [Hypothesis]
- Context: 18–24, first paid work outside family/known contacts; Android phone, prepaid data.
- Goals: first income without being scammed; clear pay/date/venue before committing.
- Fears: registration-fee fraud, unknown venue, not being paid, travelling far for nothing.
- Needs: "No fee ever" in Hindi/Marathi, verified employer badge, exact reporting point +
  manager name, pay timing on card, phone masked until match.
- Product implications: OTP login, ≤2-min profile, trust copy on every screen, dispute path.
- Validation: concierge onboarding observation; drop-off at profile/photo step.

### W2 — Student part-timer [Hypothesis]
- Context: Pune college student, weekend/evening availability, exam-period gaps.
- Goals: pocket money / experience that fits classes; shifts near hostel/college.
- Constraints: cannot do weekday/day shifts in term; transport cost eats low pay.
- Needs: availability windows actually used in feed, distance/area filter, weekend-first
  discovery, fast reconfirm, same-day pay expectation.
- Product implications: WORKER-003 availability in ranking (GAP-018), area filter (GAP-013).
- Validation: college/hostel sign-up conversion; weekend vs weekday apply rate.

### W3 — Experienced temp worker [Hypothesis]
- Context: has done promoter/usher/hospitality gigs via agencies/WhatsApp groups.
- Goals: steadier flow of good shifts, repeat work with good employers, reputation that travels.
- Fears: platform adds friction vs WhatsApp; ratings used punitively; late cancellation by employer.
- Needs: reliability history visible, favourites/repeat booking, employer late-cancel record,
  contest window on no-show marking.
- Product implications: WORKER-004 stats, EMPLOYER-004 favourites, GAP-005/006 fairness.
- Validation: repeat-booking rate; bypass behaviour after first match.

### W4 — Brand promoter [Hypothesis]
- Context: mall activations, roadshows, sampling; grooming/language brief matters.
- Goals: ₹1,200–1,800/day shifts, clear brief (dress, language, target), supervisor on site.
- Risks: gendered pricing/harassment, photo misuse, unpaid extra hours.
- Needs: brief on card, venue + supervisor identity, end time honoured, report/block,
  no sharing phone/photos beyond matched employer.
- Product implications: shift brief fields, CHAT-004 report/block (P1), photo privacy (GAP-026/037).
- Validation: agency brief completeness; safety report themes (handle with care).

### W5 — Hospitality / event-support worker [Hypothesis]
- Context: usher, registration, banquet/cafe support; late-night shifts common.
- Goals: predictable hours, food/transport clarity, weekly repeat shifts.
- Needs: end-time + transport-home note for late shifts, overtime priced on card,
  minimum-wage-respecting pay display.
- Product implications: shift fields for meals/transport/OT [Hypothesis — not in current schema;
  see MASTER_PRODUCT_REQUIREMENTS.md future items].
- Validation: late-shift acceptance vs transport note presence.

### W6 — Limited digital literacy / low-end device user [Hypothesis]
- Context: Marathi/Hindi-first, shared or low-end Android, intermittent connectivity,
  limited reading confidence.
- Goals: understand pay/date/place without reading long English text.
- Needs: Marathi/Hindi worker UI (GAP-032), large touch targets, like/pass buttons equal
  to swipe (GAP-031), icons + numbers over paragraphs, voice/call fallback [Hypothesis],
  offline-tolerant viewing of confirmed shift details.
- Product implications: i18n + accessibility P1; never swipe-only.
- Validation: task-completion test with 5 users on low-end devices (planned, not done).

## Employer personas

### E1 — Small business owner (cafe/retail) [Hypothesis]
- Context: owner-operator, hires 1–3 extra hands for weekends/festive peaks.
- Goals: reliable person Saturday, minimal admin, pay only if they show.
- Constraints: low willingness-to-pay; compares against ₹699 post / WhatsApp contacts.
- Needs: 2-minute shift posting, clone last weekend's shift, clear ₹ fee before posting.
- Implications: clone/template (GAP-015), fee transparency, first-shifts-free trial [Hypothesis].

### E2 — Event organiser / agency coordinator (beachhead primary) [Hypothesis]
- Context: runs mall activations, expos, weddings; needs 5–50 promoters/ushers per day,
  often at 48h notice; gate passes may need profiles ahead.
- Goals: filled roster on the day, standby cover, one place to manage candidates.
- Pains: no-show/ghosting, last-minute surge, quality/grooming/language mismatch.
- Needs: bulk accept/attendance (GAP-016), standby queue with timed promotion (GAP-017),
  favourites pool (GAP-019), GST invoice (GAP-021), candidate reliability at a glance.
- Validation: agency pre-sales; shifts/weekend; willingness to pay ₹149–249.

### E3 — Recruitment manager (mid-size firm) [Hypothesis]
- Context: recurring frontline hiring, some process/compliance expectations.
- Goals: pipeline + records, verified candidates, reporting.
- Needs: export/statement, verification badges, audit trail. Likely post-beachhead segment;
  do not build enterprise ATS features for v1.

### E4 — Hospitality manager [Hypothesis]
- Context: hotel/banquet/cafe chain outlet; weekend/banquet surges.
- Goals: trained, groomed staff; repeat pool; attendance proof.
- Needs: category experience history, repeat booking, late-shift transport norms.
- Note: chains may hire centrally — outlet-level access is a hypothesis to test.

### E5 — Retail operations manager [Hypothesis]
- Context: mall/store festive + weekend promoter/sales support.
- Goals: footfall conversion staff, brand-brief compliance.
- Needs: brief + language skills, multi-store repeat posting (clone), supervisor view [future].

### E6 — Bulk-hiring operator [Hypothesis]
- Context: expo/festive surge, 50–500 slots, short window.
- Goals: volume fill with standby depth, bulk actions, single invoice.
- Needs: bulk accept/attendance, standby cap/visibility, credit terms with limits (GAP-040).
- Risk: bulk demand can swamp corridor supply and distort fill metrics; cap via flags (GAP-028).

## Anti-personas (explicitly not served in v1)
- Workers asked to pay any fee/deposit/premium — never; report-and-block path instead.
- Employers wanting wage routing/payroll/compliance outsourcing — managed staffing, not v1.
- Premium hostess-only / gender-priced demand — safety/reputation risk, excluded.
- National/enterprise multi-city hiring — corridor first.
- Anyone under 18 — age gate policy to confirm legally (see legal doc; DPDP children rules).

## Persona → requirement trace (summary)
W1/W6 → AUTH-001/002, WORKER-001/005, GAP-031/032 · W2 → WORKER-003, GAP-013/018 ·
W3/W4/W5 → WORKER-004, BOOKING-001..004, CHAT-004, GAP-005/006/010/011 ·
E1/E2/E5 → SHIFT-001..006, MATCH-002..004, GAP-015/016/019 · E2/E6 → GAP-017/021/040 ·
E3/E4 → ADMIN-003, GAP-021/024 (post-beachhead weight).
