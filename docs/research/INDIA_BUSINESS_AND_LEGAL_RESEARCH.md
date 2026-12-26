# ShiftMatch — India Business & Legal Research

Date: 2026-12-26 · **Research only — not legal/tax advice. Never claim compliance.**
Qualified Indian legal + CA review is required before charging money, collecting ID
documents, or launching publicly. Items marked **[Verify]** must be confirmed against
Gazette/official sources by counsel; secondary sources below can be wrong or stale.

## 1. DPDP Act 2023 + DPDP Rules 2025 — what is in force when
- **[Evidence, Medium]** DPDP Rules notified 13 Nov 2025 (G.S.R. 846(E)); commencement in
  three tranches: Rules 1, 2, 17–21 (Board machinery) in force 13 Nov 2025; Rule 4
  (Consent Manager registration) 13 Nov 2026; **data-fiduciary obligations (Rules 3, 5–16,
  22, 23: notice/consent, security safeguards, breach intimation, retention/erasure,
  data-principal rights, transfers) commence 13 May 2027**, aligned with Act ss.3–17 etc.
  Sources read 2026-12-26:
  https://www.pwc.in/assets/pdfs/news-alert/regulatory-insights/2025/pwc_india_regulatory_insights_16_november_2025_meity_notifies_digital_personal_data_protection_rules_2025.pdf ;
  https://lexcomply.com/feeds/dpdp-rules-compliance-requirements ;
  https://www.bitscore.in/tools/dpdp-commencement (sources verified 16 Nov 2026 by that site).
- **Implication:** most DPDP fiduciary duties are not yet enforceable on 2026-12-26, but
  building to them now is cheaper than retrofit, and Play Store + IT Rules + contract/
  consumer law duties already apply. Do not market "DPDP compliant" — at most "designed
  with DPDP requirements in mind, under legal review".
- Build list (GAP-033): itemised plain-language notice (EN/HI/MR), free/specific/informed/
  unambiguous consent, consent version+timestamp stored, purpose limitation, data
  minimisation, access/correction/erasure, consent withdrawal, grievance contact published,
  security safeguards (encryption, access control, logging/monitoring, backups, processor
  contracts), breach intimation workflow (Board + affected principals; note CERT-In 6-hour
  reporting is a separate duty **[Verify applicability]**), retention schedule + purge jobs,
  children's data (age gate 18+ policy **[Verify]** — DPDP treats <18 as child requiring
  verifiable parental consent), cross-border transfer check for hosting/analytics vendors.
- Penalties under DPDP can reach ₹250 cr for specified breaches (prior report §7) —
  proportionality for a solo startup is a counsel question, not a reason to ignore.

## 2. Consent, retention, deletion (product requirements)
- Consent per purpose: account/OTP, matching, chat, notifications/push, photo display to
  matched counterpart, analytics (if any). No bundled consent for unrelated purposes.
- Retention table (define with counsel, then enforce by purge jobs): OTP codes (minutes),
  refresh tokens (revoked/expired), notifications, chat logs, dispute evidence, fee/invoice/
  audit records (tax/accounting retention likely longer than account life — anonymise PII,
  retain financial record), photos (delete on replace/deletion), logs (Rule 6 references
  1-year log retention for safeguards **[Verify]**).
- Deletion: in-app (AUTH-006) + public web request page (Play requirement), anonymisation,
  future matches cancelled, tokens revoked, files deleted; export-my-data JSON.
  Deactivation ≠ deletion. Confirm identity proportionately; do not demand Aadhaar for deletion.

## 3. Identity / Aadhaar / KYC
- **[Evidence, Medium]** Do not collect/store full Aadhaar numbers or biometrics in v1.
  Offline verification (OVSE) requires explicit consent, stated purpose, consent logs,
  alternative ID offered, service not denied for refusing Aadhaar if other ID provided;
  stored copies masked/irretrievable; QR signature verification. Online Aadhaar auth is a
  licensed AUA/KUA regime — not for a solo app. Prior report §7 (PIB/UIDAI, index).
- Employer verification (GST/PAN/shop proof) and worker ID-verified badge: manual admin
  review v1, record proof *type* + outcome, minimise stored document copies, encrypt at
  rest, restrict admin access, audit views. Licensed BGV vendor later, employer-paid.
- PAN/GSTIN collection for invoicing only, with purpose stated.

## 4. Terms, cancellation, refunds (consumer/contract)
- Terms of service + privacy policy: public, non-PDF, linked in-app and Play Console;
  versioned acceptance at signup; Hindi/Marathi summary for worker-critical terms
  (no fee ever, wage paid by employer directly, cancellation/no-show consequences).
- Cancellation policy must be explicit before booking: cutoff windows, late-cancel
  recording, employer late-cancel visibility, no punitive worker charges (workers never
  pay — consequences are reliability/admin review, not money). Ajju-approved policy values.
- Refunds: platform-fee refund conditions (e.g. attendance overturned on dispute, duplicate
  charge, platform error), partial refunds, credit notes, timelines, reject-with-reason.
  Wage disputes are between employer and worker; platform provides record + dispute channel
  but must not promise wage guarantee unless counsel approves that liability.
- Grievance officer/contact + response timelines published (IT Rules intermediary
  expectations **[Verify applicability]**; GAP-041). Content/chat moderation + report/block.

## 5. Payments, invoicing, GST, tax
- **[Verify with CA]** GST registration threshold and whether ShiftMatch must register
  before first fee (inter-state supply, e-commerce/marketplace provisions, and place-of-
  supply rules can change the answer); SAC classification for platform/staffing-adjacent
  services; 18% GST commonly applies to staffing services (prior report §5) — confirm rate
  for a matching/platform fee that does not include wages.
- Tax invoice: sequential numbering, platform + employer GSTIN, place of supply, SAC,
  taxable value vs GST split, PDF; credit notes for refunds/waivers (GAP-021/022).
  Decide whether ₹149–249 is GST-inclusive or plus GST — state it before posting.
- Razorpay fees 2% + GST on fee (TECHNOLOGY_RESEARCH.md §8); settlement T+2; refunds
  retain original gateway fee/GST generally — price refund policy accordingly.
- No wage routing → no TDS on worker wages by platform, no payout float; employer remains
  responsible for wage payment, minimum wage, and any TDS/contractor obligations **[Verify]**.
  If wage routing is ever added: fresh legal/licensing/tax review, Ajju approval.
- Income-tax, Shops & Establishments (Maharashtra), professional tax, MSME/Udyam,
  current-account and payment-aggregator onboarding KYC: CA checklist before live payments.

## 6. Staffing / platform / labour obligations
- **[Evidence, Medium]** Four labour codes in force 21 Nov 2025, incl. Code on Social
  Security 2020; Social Security (Central) Rules 2026 notified 8 May 2026. Aggregator
  contribution 1–2% of annual turnover capped at 5% of amounts paid/payable to gig/platform
  workers; commencement date/rate per category to be notified; eligibility 90 days (one
  aggregator) / 120 days (multiple). Aggregator registration + worker data upload on
  government portal (e-Shram/Shram Suvidha) duties reported with 45-day window from Rules.
  Sources read 2026-12-26: https://lokeshbhardwajlawoffices.com/article-aggregator-obligations-for-gig-workers-in-2026
  (reviewed 14 Dec 2026); https://labour-codes-by-vivek.github.io/social-security-code/section-114/ ;
  https://www.indianhrm.com/guides/gig-workers-social-security-code .
- **Open question for counsel:** is a pure matching platform that does not pay wages, set
  pay, or guarantee fill an "aggregator" for Seventh Schedule categories, and what
  registration/data duties apply now vs on scheme notification? Structure matters:
  who contracts with the worker, who sets pay/hours, who disciplines, who pays.
  Product choices (pay display, reliability consequences, suspension) can shift classification.
- State laws: Karnataka Platform Based Gig Workers Act 2025 (welfare fee, notice before
  termination; challenged, no stay reported Jul 2026), Rajasthan 2023, Bihar 2025,
  Telangana 2026 (prior report §7). **Maharashtra: no equivalent gig fee found in sources
  read — [Verify] before Pune launch and before any expansion city.**
- Minimum wages/hours: do not list sub-minimum shifts; Maharashtra schedule/zone rates
  update periodically (hotels/restaurants Zone I ~₹13,921–15,532/month Jan–Jun 2026,
  prior report §3) **[Verify current notification]**; overtime, weekly off, late-night
  transport and women's safety requirements for event work **[Verify]**.
- Contract Labour / staffing licensing: if ShiftMatch ever supplies workers as contractor
  rather than introducing parties, licensing and principal-employer obligations may attach.
  Keep v1 as introduction/matching + fee for attendance-confirmed introduction, as counsel advises.
- POSH / harassment: employer duties at venue vs platform report/block + escalation —
  define in terms and operations; one incident handling plan before launch.

## 7. Play Store / app policy
Privacy policy URL, Data Safety form (incl. SDK collection), account deletion in-app +
web URL, target API level, permissions justification, no deceptive fee claims,
"workers never pay" must be true in every flow including support scripts.

## 8. Pre-launch legal/CA checklist (owner: Ajju + counsel)
1. Entity/registration, GST, bank/Razorpay onboarding, invoice format + SAC + rate.
2. Terms/privacy/consent notices (EN/HI/MR), cancellation/refund policy, grievance officer.
3. DPDP gap review against 13 May 2027 duties; retention schedule; breach playbook.
4. Aggregator/labour classification opinion; Maharashtra state-law check; minimum-wage floor.
5. Aadhaar/ID verification SOP (no storage default); BGV vendor contract if used.
6. Insurance consideration (event-day incidents) — broker quote, Ajju decision.
No item above is satisfied by this document.
