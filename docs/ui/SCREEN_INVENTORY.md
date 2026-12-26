# ShiftMatch — Screen Inventory

> 44 screens (SCR-001…SCR-044). Status verified against `src/screens/**` (10 files) and
> backend routers on 2026-12-26. **Implemented** = screen exists and is wired to real API.
> **Partial** = exists but incomplete (noted). **Planned (API ready)** = backend endpoint
> exists, UI absent. **Planned (no API)** = needs backend work too.
> Counts: **Implemented 10 · Partial 6 · Planned (API ready) 18 · Planned (no API) 10.**
>
> Per-screen fields: Purpose · Role · Components · Data/API (real endpoints) ·
> Permissions · Actions · Validation · States (L=loading, E=empty, Er=error, S=success;
> catalogue in Master Spec §9) · Responsive · Acceptance (test IDs in
> `UI_ACCEPTANCE_TESTS.md`). All screens: 401→refresh→login, offline banner, no blank
> screen, duplicate-submit disabled, Hinglish copy (worker/employer) / English (admin).

## Auth & onboarding

### SCR-001 Login (phone) — Implemented (`LoginScreen.tsx`)
Purpose: enter +91 mobile, request OTP. Role: public. Components: logo, phone input
(+91 prefix), CTA, terms line. API: `POST /auth/otp/request`. Permissions: public,
rate-limited server-side. Actions: request OTP → SCR-002. Validation: exactly 10 digits,
starts 6–9 (mirror `PHONE_RE`); inline error, not only Alert (Phase 8 fix). States:
L button spinner+disabled; Er invalid/429 with retry-after copy; S navigate. Responsive:
centred column max 480. Acceptance: UAT-AUTH-01…03.

### SCR-002 OTP verify — Implemented (`OTPScreen.tsx`)
Purpose: 6-digit code, sign in / sign up. Role: public. Components: 6 boxes
(auto-advance), resend + cooldown, dev-OTP label (`__DEV__` only). API:
`POST /auth/otp/verify`, resend via `POST /auth/otp/request`. Actions: verify →
returning user to role shell; new user → SCR-003. Validation: 6 digits, paste support
(add), wrong-code attempts → 429 copy. States: L overlay; Er wrong/expired/rate-limit
distinct copy; S route. Acceptance: UAT-AUTH-04…07.

### SCR-003 Role selection — Implemented (`RoleSelectionScreen.tsx`)
Purpose: new user picks Worker or Employer (permanent for this phone — copy must say
so). API: re-verify OTP with `role`. Components: two large selectable cards with
consequence copy. States: L per-card spinner; Er retry. Acceptance: UAT-AUTH-08.
Note: admin role is never selectable here (seeded/assigned only).

### SCR-004 Onboarding / profile setup — Planned (API ready)
Purpose: progressive completion after role pick (skippable, resumable from Profile).
Worker steps: name, city/area, skills, languages, expected rate, photo. Employer:
name, business name/type, city/area, photo. API: `PATCH /me`, `POST /me/photo`.
Validation mirrors `ProfilePatch` bounds; cross-role fields never shown. States: step
progress, save-per-step, skip. Acceptance: UAT-ONB-01…03. Rationale: score quality
without gating first swipe/post.

### SCR-043 App bootstrap / session restore — Implemented (`AppNavigator.tsx`)
Purpose: token check → shell or login. API: `GET /me`, `POST /auth/refresh`.
States: spinner (add skeleton + logo); Er offline → retry screen (add; today failure
path must be verified in Phase 8). Acceptance: UAT-AUTH-09.

### SCR-026 Suspended / session-expired / forbidden — Planned (no API; backend messages exist)
Purpose: dedicated screens, not Alerts: suspended (403 "Account suspended. Contact
support." + support CTA), session expired (re-login, preserve draft), forbidden role.
Acceptance: UAT-AUTH-10…11.

## Worker

### SCR-005 Discover (swipe deck) — Implemented (`PremiumWorkerDashboard` + `PremiumSwipeDeck/Card`, `MatchModal` SCR-044)
Purpose: ranked shift feed, like/pass/super-like. Role: worker. Components: header +
bell (dead today — wire to SCR-017), filter chips (SCR-007), card (match %, area/city,
spots left, title, employer, pay `en-IN`, date/time IST, skills ≤3+“+n”), action bar.
API: `GET /shifts?category&area&lat&lng&limit&offset` (score-ranked, `X-Total-Count`),
`POST /shifts/{id}/swipe`. Permissions: worker only; feed = open, today+, own city.
Validation: n/a; swipe idempotent-ish (re-swipe updates). States: L skeleton card;
E "koi shift nahi" + widen filters/refresh; Er retry; S card advances, match modal on
acceptance-eligible like (verify modal trigger semantics — like alone is pending, copy
must not promise a match). Responsive: card max 480 centred; ≥1024 detail side panel.
Acceptance: UAT-WRK-01…06.

### SCR-006 Shift detail — Planned (API ready)
Purpose: full description, employer + verified badge, exact reporting area (pin only
post-acceptance per R3), pay/slots/date, required skills/language, match % band,
Like/Pass/Super-like, report. API: `GET /shifts/{id}` (auth; hidden/cancelled 404),
swipe. States: L skeleton; Er 404 "shift nahi mili / band ho gayi". Acceptance: UAT-WRK-07.

### SCR-007 Search & filters — Planned (API partial)
Purpose: category, area (API-supported today); date, min pay, language (Backend change
required: query params). Server-side filtering only; result count from `X-Total-Count`;
clear-all; applied-filter chips persist per session. Acceptance: UAT-WRK-08.

### SCR-008 Matches list — Implemented (`WorkerMatches.tsx`)
Purpose: applications/bookings by segment (pending/matched/standby/confirmed/past),
reconfirm (≤3-day window highlighted), cancel (confirm), rate after attended, chat
entry, score badge, standby position. API: `GET /matches/mine?limit&offset`,
`POST /matches/{id}/reconfirm|cancel|rating`. Add Phase 8: counterpart name/photo/
phone (backend `MatchOut` already sends; frontend type stale), unread badge per match.
States: L, E per segment with CTA to Discover, Er retry, pull-to-refresh (present).
Acceptance: UAT-WRK-09…13.

### SCR-009 Chat list + thread — Partial (`ChatScreen.tsx`, both roles)
Purpose: conversations for matched/confirmed/attended only; thread with read receipts.
API: `GET /matches/mine` (rooms), `GET/POST /matches/{id}/messages`,
`POST /matches/{id}/messages/read`, `GET /chat/unread-count`, WS `/ws/matches/{id}`.
Partial because: receipt UI incomplete, `client_msg_id`/unread types stale, no
report/block (SCR-029). Validation: 1–2000 chars, send disabled when empty (present).
States: connecting/reconnecting banner, optimistic send + failed-retry, E "match hote
hi chat khulega". Responsive: two-pane ≥1024. Acceptance: UAT-CHAT-01…06.

### SCR-010 Availability calendar — Planned (API ready)
Purpose: weekly windows + specific dates. API: `GET/PUT /me/availability` (≤50
windows, replace-all semantics — UI must warn before overwrite). Components: weekday
grid, time pickers, add/remove window. Validation: end>start; weekday xor date.
Acceptance: UAT-WRK-14. Note: availability is worker-private; employers never see raw
windows.

### SCR-011 Earnings — Planned (no API)
Purpose: attended shifts × pay summary (wages paid direct by employer — copy must say
platform doesn't hold wages). No endpoint today; options: derive client-side from
`GET /matches/mine` attended (pay from embedded shift) for v1, or backend aggregate.
Do not present derived sums as payment records. Acceptance: UAT-WRK-15.

### SCR-027 Worker public profile (employer view) — Partial (embedded in SCR-012 candidate card)
Purpose: candidate detail sheet: name, photo, skills, languages, area, rating,
show-up, completed, score for this shift. Never phone/expected rate pre-acceptance
(`WorkerPublicOut`). Acceptance: UAT-EMP-05.

### SCR-028 Employer public profile (worker view) — Partial (fields on shift card)
Purpose: business name/type, verified badge, area/city, rating. No phone pre-match.
API: shift payload fields today; dedicated endpoint Planned. Acceptance: UAT-WRK-16.

## Employer

### SCR-012 My Shifts + shift detail (candidates/attendance) — Implemented (`EmployerDashboard.tsx`)
Purpose: shift list; detail sub-view: pending candidates ranked (super-like, score)
accept→matched/standby / reject; matched workers attendance (on/after date, confirm
states ₹199 fee); cancel shift (confirm, consequences). API: `GET /shifts/mine`,
`GET /shifts/{id}/candidates`, `POST /matches/{id}/accept|reject|attendance`,
`POST /shifts/{id}/cancel`, `GET /matches/mine`. Add: counterpart phone post-accept,
pagination (candidates default 100/max 500 — UI page 20), summary strip.
States: L, E "pehli shift post karo", Er, pull-to-refresh. Acceptance: UAT-EMP-01…08.

### SCR-013 Create / edit shift — Partial (`CreateShiftScreen.tsx`; create only)
Purpose: post shift; edit via `PATCH /shifts/{id}` (title/description/pay/slots/
skills/language — date/time/area not patchable, UI must not offer them). API:
`POST /shifts`. Validation mirrors `ShiftCreate`: title 3–160, pay ₹100–100,000,
slots 1–500, future date, end>start, city/area required. Phase 8: date/time pickers
replace `YYYY-MM-DD`/`HH:MM` text inputs; duplicate-shift action. States: inline
errors, submit spinner, S confirmation + view shift. Acceptance: UAT-EMP-09…12.

### SCR-014 Fees ledger — Implemented (`FeesScreen.tsx`)
Purpose: owed/paid totals, fee rows. API: `GET /employer/fees` (unbounded list —
Backend change required: pagination; UI must still cap render). Add: shift title +
worker name instead of raw IDs (needs DTO fields), link to invoices SCR-015.
Acceptance: UAT-PAY-01.

### SCR-015 Invoices, pay, refund request — Planned (API ready, sandbox)
Purpose: invoice list, breakdown (fee_ids → shift/worker/date), pay initiate
(idempotency key per attempt), refund request with reason, status tracking
(unpaid/pending/paid/failed/refund_*). API: `GET /employer/invoices`,
`POST /employer/invoices/{id}/pay/initiate`,
`POST /employer/invoices/{id}/refund/request`. Copy: sandbox/test mode labelled until
real Razorpay (PAYMENT-006 Planned). Acceptance: UAT-PAY-02…05.

### SCR-023 Employer verification status — Partial (data only)
Purpose: verified badge state, "verification pending" explainer, what admin checks.
API: `is_verified` in `GET /me` (frontend type must add it). No document upload
endpoint — do not invent one; support-assisted process copy. Acceptance: UAT-EMP-13.

## Shared

### SCR-016 Profile — Implemented (`ProfileScreen.tsx`, shared worker/employer)
Purpose: view/edit role-appropriate fields, stats (rating/show-up/completed), logout
(confirm, present). API: `GET/PATCH /me`, `POST /auth/logout`. Add: photo upload
(`POST /me/photo`, jpg/png/webp ≤2MB, preview+progress), phone shown masked with
"login number" label, links to SCR-010/017/018/019/020/021/024. Validation: schema
bounds; expected rate ₹0–100,000. Acceptance: UAT-PRO-01…04.

### SCR-017 Notifications — Planned (API ready)
Purpose: list (type icon, title, body, time, unread dot), mark read / read-all, deep
link via `data` ids to match/shift/dispute/invoice. API: `GET /notifications`
(default 50/max 200), `GET /notifications/unread-count`,
`POST /notifications/{id}/read`, `POST /notifications/read-all`. Badge on bell + tab.
Acceptance: UAT-NOT-01…03.

### SCR-018 Notification preferences — Planned (API ready)
Purpose: toggles push/new_candidate/match_updates/reminders/fee_alerts/dispute_alerts.
API: `GET/PATCH /notifications/preferences`. Note push delivery is stub (NOTIF-004
Partial) — copy must not promise push until FCM real. Acceptance: UAT-NOT-04.

### SCR-019 Settings hub — Planned (API ready via SCR-018/024)
Purpose: notification prefs, privacy/terms (SCR-025), support (SCR-021), delete
account (SCR-024), logout, app version. Acceptance: UAT-PRO-05.

### SCR-020 My disputes + create dispute — Planned (API ready)
Purpose: create (match/shift optional link, subject 3–160, description ≤2000), list
own with status/resolution. API: `POST /disputes`, `GET /disputes/mine`. Entry points:
match detail, chat header, Profile. Acceptance: UAT-DIS-01…03.

### SCR-021 Support / help — Planned (no API)
Purpose: FAQs (OTP, standby, fees, verification, deletion), contact path (dispute form
or support email/WhatsApp link — Ajju decision), response-time honesty. No ticketing
backend; don't fake one. Acceptance: UAT-SUP-01.

### SCR-022 Ratings & reviews — Partial (rate action in SCR-008/012)
Purpose: give 1–5 stars + comment ≤1000 after attended; view own avg/count.
API: `POST /matches/{id}/rating`. No endpoint reads rating comments — comment is
write-only today; listing reviews is Planned (no API) and needs moderation design.
Acceptance: UAT-REV-01…02.

### SCR-024 Account deletion — Planned (API ready)
Purpose: consequences (PII anonymised, future matches cancelled, tokens revoked,
fee/rating history retained anonymously), type-to-confirm, final logout. API:
`DELETE /me`. Play Store requirement. Acceptance: UAT-PRO-06.

### SCR-025 Privacy policy / terms — Planned (no API, static content)
Purpose: DPDP-aligned policy: phone use, phone-reveal rule, location, retention,
deletion, grievance contact. Content needs Ajju/legal review; screen is static.
Acceptance: UAT-SUP-02.

### SCR-029 Report / block — Planned (no API, CHAT-004)
Purpose: report user/shift/message, block counterpart. Needs backend + admin queue
before UI. Acceptance: UAT-SUP-03 (blocked on API).

### SCR-044 Match modal — Implemented (`MatchModal.tsx`)
Purpose: acceptance celebration → Chat / Later. Copy audit: must fire on actual
acceptance state, not on like. Acceptance: UAT-WRK-06.

## Admin (all Planned UI; backend API ready unless noted)

### SCR-030 Admin dashboard — Planned (API ready)
Metrics KPI cards + action queues (open disputes, refund-requested). API:
`GET /admin/metrics`. States: L skeleton cards, Er retry, stale timestamp.
Acceptance: UAT-ADM-01.

### SCR-031 User management list — Planned (API ready)
Search name/phone/business, filter role, paginate (UI 25/page; API default 100/max
500, `X-Total-Count`), columns per sub-role masking (`DATA_VISIBILITY_MATRIX.md` §5).
API: `GET /admin/users`. Acceptance: UAT-ADM-02.

### SCR-032 User detail — Planned (API ready, assembled from list DTO)
Profile, stats, suspended/verified/seed flags, created; actions suspend/unsuspend
(reason required — Backend change: reason field + audit), verify (employer).
API: suspend/unsuspend/verify endpoints. No GET-single-user endpoint — detail from
list row or Backend change. Acceptance: UAT-ADM-03…04.

### SCR-033 Employer verification queue — Planned (API ready)
Unverified employers, business details, verify action + audit. API:
`GET /admin/users?role=employer`, `POST /admin/employers/{id}/verify`.
Acceptance: UAT-ADM-05.

### SCR-034 Shift moderation — Planned (API ready)
Filter by status, hide/unhide/cancel with reason (≤500). API: `GET /admin/shifts`,
`POST /admin/shifts/{id}/moderate`. Acceptance: UAT-ADM-06.

### SCR-035 Disputes console — Planned (API ready)
Filter open/resolved/rejected, detail (reporter, match/shift links, description),
resolve/reject with resolution text (1–2000). API: `GET /admin/disputes`,
`POST /admin/disputes/{id}/resolve`. Acceptance: UAT-ADM-07.

### SCR-036 Payments / refunds console — Planned (API ready)
Invoices filter status, refund approve → process (separate confirms; maker-checker
when sub-roles live). API: `GET /admin/invoices`,
`POST /admin/invoices/{id}/refund/approve|process`. Acceptance: UAT-ADM-08.

### SCR-037 Audit log — Planned (API ready)
Filter by action/target (Backend change: query params; today limit/offset only),
details viewer with phone masked (R2), export (Planned). API: `GET /admin/audit-logs`.
Read-only for every role including Platform. Acceptance: UAT-ADM-09.

### SCR-038 Reports — Planned (partial API)
Derived from metrics; date-range + CSV export need backend. No invented numbers.
Acceptance: UAT-ADM-10.

### SCR-039 System / sub-role management — Planned (no API)
Assign admin scopes, view config flags (env, sandbox mode). Blocked on sub-role
backend (Master Spec §2.1 trigger). Acceptance: UAT-ADM-11 (blocked).

### SCR-040 Support console — Planned (no API: scope enforcement)
SCR-030/031/034/035 support variants per IA §5. Acceptance: UAT-ROLE-01.

### SCR-041 Finance console — Planned (no API: scope enforcement)
SCR-030 revenue variant, SCR-036, SCR-038 finance. Acceptance: UAT-ROLE-02.

### SCR-042 Security console — Planned (no API: scope enforcement)
SCR-031 security variant, SCR-034, SCR-037 full. Acceptance: UAT-ROLE-03.

## Phase 8 verified inventory (2026-12-26, supersedes statuses above)

Verified against Ajju's missing-list critique. Full status table with
backend dependencies: `UI_IMPLEMENTATION_REPORT.md`. Evidence:
`docs/evidence/PRODUCT_DESIGN_BOARD.html` + `docs/evidence/screenshots/`.

- Worker: welcome/OTP/role/onboarding/home/discover+filters+search/sort/
  shift detail/applications/standby/bookings+reconfirm/attendance history/
  earnings (recorded pay)/chat/notifications/profile/availability/help/
  disputes/privacy/deletion — Implemented. Check-in/out + report/block —
  Planned (no API).
- Employer: registration+verification/dashboard/wizard create/edit/
  duplicate/cancel-reason/shifts+manage/applicants+compare/accept/reject/
  standby/roster/schedule/bulk attendance/chat/billing/invoices/pay/
  refund/notifications/settings — Implemented. Pause/GST/bulk-accept/team
  roles — Planned (no API).
- Admin (internal): overview/users/employers/verifications/shifts
  moderation/disputes/reports/audit/finance/settings — Implemented
  (reports + verification queue Partial). Fraud queue/platform config/
  sub-role enforcement — Planned (no API).
