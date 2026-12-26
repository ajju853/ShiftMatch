# ShiftMatch — Mobile / Web Feature Matrix

Date: 2026-12-26 · Surfaces: Mobile Worker (Android RN), Mobile Employer (Android RN),
Web Worker (RN Web), Web Employer (RN Web), Admin Web (RN Web, internal only).
Legend: ● full · ◐ limited/read-mostly · ○ not offered · [Gap] not yet built.
One RN codebase (TECHNOLOGY_RESEARCH.md §2); API is the contract — no surface-only rules.
Data access = server-side role/ownership/DTO enforcement on every surface.

| Feature (FR) | Mob Worker | Mob Employer | Web Worker | Web Employer | Admin Web | API dependency | Data access | Offline | Acceptance |
|---|---|---|---|---|---|---|---|---|---|
| OTP login/signup (AUTH-001/002) | ● | ● | ● | ● | ◐ seeded only | POST /auth/otp/* | Public, rate-limited | ○ | AC Auth |
| Session refresh/logout (AUTH-003/004) | ● Keychain | ● Keychain | ● | ● | ● | /auth/refresh, /logout | Own session | ○ | Rotation reuse 401 |
| Account deletion/export (AUTH-006) | ● | ● | ● + public web page [Gap] | ● | ◐ view audit | DELETE /me, export [Gap] | Own only | ○ | Anonymised, login blocked |
| Profile + photo (WORKER-001/002, EMPLOYER-001) | ● | ● | ● | ● | ◐ view/suspend | GET/PATCH /me, POST /me/photo | Own; counterpart DTO post-match | ◐ cached own profile | Role fields only, EXIF stripped |
| Availability (WORKER-003) | ● | ○ | ● | ○ | ○ | GET/PUT /me/availability | Own | ◐ view | Used in feed/accept [Gap] |
| Reliability stats (WORKER-004) | ● own | ◐ candidate view | ● own | ◐ candidate view | ● | /me, candidates | Aggregates only | ◐ cached | Null if no history |
| Create/clone/template shift (SHIFT-001, GAP-015) | ○ | ● | ○ | ● bulk-friendly | ○ | POST /shifts, clone [Gap] | Employer own | ○ | Validation + idempotency |
| Feed + filters + swipe (SHIFT-002, MATCH-001/007) | ● primary | ○ | ● buttons | ○ | ○ | GET /shifts, POST swipe | Worker; area-level venue | ◐ cached cards, swipe queued never auto-applied [Hypothesis] | Scored, filters, no exact pin |
| My shifts / detail / patch / cancel (SHIFT-003..006) | ◐ detail post-match | ● | ◐ detail | ● | ◐ moderate | /shifts/mine, /{id}, PATCH, cancel | Owner; worker matched only | ◐ confirmed detail cached | Patch integrity GAP-002 |
| Candidates, accept/reject/bulk (EMPLOYER-003, MATCH-002/003, GAP-016) | ○ | ● | ○ | ● primary for bulk | ○ | candidates, accept/reject | Owner; no phone pre-match | ○ | Capacity hard, dense standby |
| My matches, reconfirm, cancel (MATCH-004/005, BOOKING-001) | ● | ● | ● | ● | ◐ view | /matches/mine, reconfirm, cancel | Parties only | ◐ confirmed shift cached | Reason+notify GAP-005 |
| Attendance + ratings (BOOKING-003/004) | ◐ contest/rate | ● mark/rate | ◐ contest/rate | ● bulk [Gap] | ◐ correct/waive | attendance, rating | Owner/parties | ○ | One fee, contest window |
| Chat + receipts + report/block (CHAT-001..004) | ● | ● | ● | ● | ◐ report queue [Gap] | messages REST/WS, read, report [Gap] | Matched parties; admin on report | ◐ read cached, send needs network | Gate 403, dedupe, block rules |
| Notifications + prefs + push (NOTIF-001..004) | ● push [Gap FCM] | ● push [Gap] | ◐ in-app | ◐ in-app | ◐ job log | /notifications/*, device tokens [Gap] | Own; no phone payload | ◐ cached list | Outbox after commit |
| Fees/invoices/pay/refund (EMPLOYER-002, PAYMENT-001..006) | ○ never pays; ◐ earnings statement [Gap] | ● | ○ / ◐ statement | ● primary, GST PDF [Gap] | ● approve/process/waive | /employer/fees, invoices, pay, webhook | Employer own; admin audited | ○ | GAP-004/021/022/040 |
| Favourites/repeat invite (EMPLOYER-004) | ◐ receive invite | ● [Gap] | ◐ | ● [Gap] | ○ | favourites [Gap] | Employer own; block overrides | ○ | Invite→candidate fast-track |
| Disputes/support (ADMIN-005, GAP-041) | ● file | ● file | ● | ● | ● resolve | /disputes, /admin/disputes | Reporter + admin | ○ | Fee hold, ageing, audit |
| Admin metrics/users/verify/moderate/audit/flags (ADMIN-001..004/006, GAP-024/028) | ○ | ○ | ○ | ○ | ● only | /admin/* | Admin role only, never public | ○ | Seed excluded, audit every mutation |
| Help/privacy/terms/deletion pages | ● in-app | ● in-app | ● public web | ● public web | ◐ publish | Static + API versions | Public | ◐ cached | EN/HI/MR summaries |

Offline principle: confirmed-shift details and own profile readable offline; money,
acceptance, attendance and swipe actions require server confirmation — never fake success.
Responsive: employer/admin web must handle desktop bulk tables; mobile one-handed,
≥44dp, Hindi/Marathi worker UI (GAP-031/032). Acceptance column refs ACCEPTANCE_CRITERIA.md.
