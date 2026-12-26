# ShiftMatch — Market Research
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Distilled 2026-12-26 from India research report + global web research (sources in original flat doc, migrated in substance; estimates labelled).
## India landscape
Gig workforce ~12m FY25 → 23.5m by 2029-30 (NITI Aayog); ~40% earn <₹15,000/month. Lessons: workers do not pay, small employers pay reluctantly/little, liquidity is local.
| Player | Model | Lesson |
|---|---|---|
| Apna | Blue/grey-collar marketplace, employer posts from ₹699/15d | Supply virality ≠ revenue |
| WorkIndia | Job board, employer ₹2,350/30d–₹11,000/365d | Closest to sustainable job board |
| Gigin / Vahan.ai | Enterprise BGV / WhatsApp recruitment | Customer is enterprise/platform, not SME |
| BetterPlace / Awign / Smartstaff | Managed staffing/SaaS | Scale without profit; contractor+WhatsApp is real incumbent |
| Urban Company / Zomato-Swiggy | Managed services / closed fleets | Heavy ops / incentives war — not replicable solo |
Failures (Babajob, Aasaanjobs): liquidity without transaction, thin-margin SMB monetisation, high-touch sales. **No pure open swipe shift marketplace for small employers has worked nationally** — opening is narrow/local.
Cold start: supply first+free, hyperlocal ~10km, Hindi/regional, WhatsApp/call > forms, anchor agencies. Vendor-claimed day-1 no-show 30–50% (upper-bound) → standby/reconfirm/attendance design.
## Beachhead
Pune × event/promotion. Pay anchors promoter ₹1,200–1,800/day, hospitality ₹1,500–2,000; agency fees 15–25% imply headroom for ₹149–249 (*estimate*). Cafe second (~₹700–1,000/shift est.); warehouse/delivery/housekeeping not first. Seasonality weddings Nov–Feb, expo/festive peaks, monsoon lull. Worker: OTP only, Hindi+English min, Marathi differentiator, no-fee messaging, no full Aadhaar v1, women's safety features. Employer: sell reliability; bypass structural → per-shift value must beat saved number. Costs est.: MSG91 ₹0.25/OTP (5k pack, verified 2026-12-26), hosting ~$7–25/month, total ₹900–1,800/mo at 1k users, ₹2,500–6,000 at 10k (*estimates*).
## Global players (2026-12-26 web research, secondary sources)
Instawork/Wonolo/Bluecrew/Indeed Flex = staffing marketplaces, employer markup 15–55%, background checks, GPS clock-in, backup workers, weekly/same-day pay — cost structure ShiftMatch avoids. JobGet/Snagajob = job boards, pay-per-click/apply — employers pay for clicks not attendance, avoided. Borrow: employer-pays-per-filled-shift (flat ₹149–249, no employment/insurance/payroll), standby, attendance ranking, favourites (Planned), swipe + post-accept chat. Avoid: W-2/PAYE ops, worker fees, PPC ads, national sprawl, dynamic wage-setting.
## Could not verify
Exact take rates; audited Indian SME fill/no-show series; Pune agency willingness to pay (needs pre-sales); Maharashtra gig legislation beyond 'none found'; conflicting secondary financials.
