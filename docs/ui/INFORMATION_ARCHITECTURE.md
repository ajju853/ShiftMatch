# ShiftMatch — Information Architecture

> Companion to `UI_UX_MASTER_SPECIFICATION.md`. Screen IDs refer to `SCREEN_INVENTORY.md`.
> Roles: Worker, Employer, Platform Admin (implemented backend; admin UI Phase 8),
> Support Agent / Finance Admin / Security Admin (designed, not implemented — see
> Master Spec §2.1 for the implement-at-first-hire recommendation).

## 1. IA principles

1. **Role determines the whole shell.** After OTP, the user lands in exactly one role
   shell; there is no role switcher (one phone = one role in `users.role`; a person who
   is both worker and employer needs two numbers today — known product limit, surface it
   in support copy, don't hide it).
2. **Four primary destinations max on mobile** (bottom tab bar, thumb reach); everything
   else is one level deep inside a tab or behind Profile/Settings. Admin console is
   web-first with a sidebar (dense tables), collapsing to bottom nav + drill-down on
   small screens.
3. **Capability-driven rendering.** Nav items and actions render from the session's
   capability list (Phase 8: `GET /me` + `admin_scopes`), so sub-roles later are a
   data change, not a nav rewrite. Hidden ≠ forbidden: direct navigation to a forbidden
   section shows the Forbidden state, and the API independently returns 403.
4. **Notifications are a destination, not a dead bell.** Bell + unread badge in header
   (worker/employer) and sidebar (admin) → SCR-017. Chat unread badge on Chat tab
   (`GET /chat/unread-count`).
5. **Deep-linkable (web) / route-addressable (app)** for every screen ID; chat opens
   from match, notification, or Chat tab to the same SCR-008 thread.

## 2. Worker IA

### 2.1 Navigation (mobile bottom tabs + web top bar, same destinations)

| Tab | Screen | Contains |
|---|---|---|
| Discover | SCR-004 (+SCR-005 detail sheet, SCR-006 filters) | Swipe deck, search/filter, match modal |
| Matches | SCR-007 list → SCR-008 chat, SCR-013 rating | Pending / Matched / Standby / Confirmed / Past segments; reconfirm, cancel, rate |
| Chat | SCR-008 list → thread | Only matched/confirmed/attended conversations |
| Profile | SCR-014 profile → SCR-015 availability, SCR-016 earnings (Planned), SCR-019 settings, SCR-020 disputes, SCR-021 support | Identity, skills, languages, expected rate, photo, stats |

Header (all tabs): logo, bell + badge (SCR-017). No employer/admin sections exist in
this shell — restricted by absence + API `require_role(worker)`.

### 2.2 Dashboard sections (Discover is the worker dashboard)

Header (greeting + bell) → filter chips (category, area, date) → swipe deck (card:
match %, area/city, spots left, title, employer + verified badge, pay, date/time,
skills ≤3 + "+n") → Like/Pass/Super-like action bar → empty state with widen-filters CTA.
Profile tab doubles as stats dashboard: rating avg/count, show-up rate, shifts
completed (`UserOut` stats fields).

### 2.3 Hierarchy

```
Worker
├─ Discover ─ Shift detail (sheet) ─ Apply (like/super-like) / Pass
│           └ Filters (category/area/date/pay) [SCR-006 Planned UI; API category+area only]
├─ Matches ─ Match detail actions: Reconfirm / Cancel / Chat / Rate / Dispute
├─ Chat ─ Thread (read receipts, phone reveal banner post-acceptance)
├─ Notifications (header bell)
└─ Profile ─ Edit profile / Photo / Availability / Earnings* / My disputes /
             Support / Settings (notification prefs, privacy, delete account, logout)
             *Planned, no backend
```

### 2.4 Journeys

- **First shift:** Login → OTP → Role=Worker → Discover (profile nudge banner: skills/
  area/rate improve match %) → Like → pending in Matches → employer accepts →
  notification → Chat opens + phone visible → Reconfirm (≤3 days before) → attend →
  rate employer.
- **Standby:** accept-into-full → standby position shown → promotion notification →
  matched flow. Phone/chat stay locked while standby (explicit copy: "Slot milte hi
  chat khulega").
- **No-show/cancel:** cancel with confirmation → slot frees → standby promotes.
- **Dispute:** from match or Profile → SCR-020 create → status tracking.

### 2.5 Restricted

Employer candidates/fees/invoices, other workers' anything, admin anything, employer
phone pre-acceptance, score internals, fee amounts (worker never sees ₹199 fee — it is
the employer's platform charge; showing it invites wage-negotiation confusion).

## 3. Employer IA

### 3.1 Navigation

| Tab | Screen | Contains |
|---|---|---|
| My Shifts | SCR-009 list → SCR-011 shift detail (candidates + attendance), SCR-010 create/edit | Open/past/cancelled segments, slots filled, pending candidate counts |
| Chat | SCR-008 | Matched conversations |
| Fees | SCR-012 fees → SCR-018 invoices/pay/refund (Planned UI, backend ready) | Owed/paid totals, invoice list, pay, refund request |
| Profile | SCR-014 (business fields) → SCR-019/020/021 | Business name/type, verified badge status, settings |

Primary CTA: "+ Post shift" (FAB on mobile, button in header on web) from My Shifts.

### 3.2 Dashboard sections (My Shifts is the employer dashboard)

Summary strip (open shifts, pending candidates, owed fees — fees from
`GET /employer/fees` totals) → shift cards (title, date/time, pay, slots filled/total,
pending count, status) → shift detail: candidates ranked (super-like, score) with
public profile (name, photo, skills, languages, area, rating, show-up, completed —
**no phone, no expected rate**), accept/reject; matched list with attendance marking
on/after shift day; cancel shift.

### 3.3 Hierarchy

```
Employer
├─ My Shifts ─ Post shift / Edit shift / Cancel shift
│            └ Shift detail ─ Candidates (accept→matched/standby, reject)
│                           └ Matched workers (attendance, chat, phone post-accept)
├─ Chat ─ Thread
├─ Fees ─ Ledger / Invoices ─ Pay / Refund request
├─ Notifications (header bell: new candidate, reconfirm, fee, dispute)
└─ Profile ─ Business profile / Verification status / Disputes / Support /
             Settings (prefs, privacy, delete, logout)
```

### 3.4 Journeys

- **Fill a shift:** Post → notification per candidate → review ranked list → accept
  (slot or standby) → chat/phone → worker reconfirms → mark attended → ₹199 fee →
  invoice → pay → rate worker.
- **Full slots:** further accepts → standby with position; cancel/no-show promotes.
- **Refund:** paid invoice → refund request with reason → admin approve/process →
  status notifications.

### 3.5 Restricted

Worker phone/expected rate pre-acceptance, other employers' shifts/candidates/fees,
worker availability windows (score uses fit; raw windows are worker-private), admin
anything, other candidates' data beyond own shift's applicants.

## 4. Platform Admin IA (Phase 8 UI; backend implemented)

Web-first console; same RN-web app, admin shell selected by `role=admin` (today admin
falls into Auth — Phase 8 fixes `AppNavigator` + `src/types/api.ts` `Role`).

### 4.1 Navigation (sidebar ≥1024px; bottom nav + "More" <768px)

| Section | Screen | API |
|---|---|---|
| Dashboard | SCR-030 metrics | `GET /admin/metrics` |
| Users | SCR-031 list → SCR-032 detail (suspend/unsuspend) | `GET /admin/users`, suspend/unsuspend |
| Employers | SCR-033 verification queue (users filtered employer + verify) | `GET /admin/users?role=employer`, `POST /admin/employers/{id}/verify` |
| Shifts | SCR-034 list → moderate hide/unhide/cancel | `GET /admin/shifts`, `POST /admin/shifts/{id}/moderate` |
| Disputes | SCR-035 list → resolve/reject | `GET /admin/disputes`, `POST /admin/disputes/{id}/resolve` |
| Payments | SCR-036 invoices → refund approve/process | `GET /admin/invoices`, refund approve/process |
| Audit Log | SCR-037 | `GET /admin/audit-logs` |
| Reports | SCR-038 (derived from metrics; export Planned) | metrics only today |
| System | SCR-039 (Planned: sub-role management, config view) | none today |

### 4.2 Dashboard sections

KPI cards from `AdminMetricsOut`: total/worker/employer users, active workers/employers,
published/total shifts, applications, matches, match/booking conversion, cancellation
+ completion rates, attended/no-show, fee revenue total/paid/pending, open disputes.
Each card links to its filtered list. "Updated HH:MM IST" + manual refresh (no fake
real-time). Open-disputes and refund-requested counts are action queues, visually first.

### 4.3 Journey

Login (OTP, admin phone) → Dashboard queues → drill into dispute/user/shift/invoice →
act with reason → audit row written → affected user notified (where backend does;
verify per action in Phase 8 — suspend/hide notification is **Backend change required**
if absent).

## 5. Support Agent IA (designed; least-privilege)

Purpose: resolve user problems (disputes, account help, shift issues) without bulk PII
or money powers.

- **Nav:** Dashboard (open disputes, my queue) · Disputes (SCR-035 support variant) ·
  Users (SCR-031 masked: search by exact phone/name, phone shown last-4, no expected
  rate, no bulk export) · Shifts (read-only + hide with reason) · Support inbox
  (SCR-021 admin side, Planned backend).
- **Can:** view/resolve disputes, view masked user, unsuspend (restore access),
  hide abusive shift, add dispute resolution notes.
- **Cannot:** suspend (escalate to Platform/Security), verify employers, see
  fees/invoices/refunds, see audit log (except own actions), export users, see chat
  content (consented excerpt flow only, Planned), change roles/scopes.
- **Restricted sections hidden entirely:** Payments, Audit, System, Reports-financial.

## 6. Finance Admin IA (designed; least-privilege)

Purpose: fees, invoices, refunds, revenue reconciliation. No user moderation.

- **Nav:** Dashboard (revenue KPIs only) · Payments/Invoices (SCR-036 full) ·
  Refunds queue · Reports (revenue, export CSV — Planned backend) · Employers
  (billing view: business name + invoice history; phone masked).
- **Can:** view invoices/fees, approve refund, process refund (two-step preserved:
  approve ≠ process; ideally different people — maker-checker when team ≥2),
  export finance reports.
- **Cannot:** suspend/verify users, moderate shifts, resolve disputes (view
  payment-related dispute summary only), see worker profiles/rates/chat, audit log
  beyond finance actions.
- **Restricted:** Users (except billing identity), Shifts moderation, Disputes resolve,
  System.

## 7. Security Admin IA (designed; least-privilege)

Purpose: abuse, account security, audit oversight. No money movement.

- **Nav:** Dashboard (suspensions, hidden shifts, audit volume) · Users (full phone
  for investigation, expected rate hidden — irrelevant to security) · Shifts
  (moderation) · Audit Log (full, read-only, export) · Disputes (read-only, abuse
  context).
- **Can:** suspend/unsuspend, hide/unhide/cancel shifts, view/export audit log,
  view user security state (suspended/verified/created).
- **Cannot:** verify employers (Platform), refunds/invoices amounts beyond existence,
  resolve disputes, change own scope, delete audit rows (nobody can — append-only),
  see chat content or expected rates.
- **Restricted:** Payments amounts, Reports-financial, System scope assignment
  (Platform Admin only).

## 8. Sub-role differences at a glance

| Capability | Platform | Support | Finance | Security |
|---|---|---|---|---|
| Metrics dashboard | Full | Queue counts | Revenue only | Abuse counts |
| User list / phone | Full | Masked last-4, exact-search | Billing identity, masked | Full phone, no rate |
| Suspend / unsuspend | ✓/✓ | —/✓ | —/— | ✓/✓ |
| Verify employer | ✓ | — | — | — |
| Shift moderate | ✓ | Hide only | — | ✓ |
| Disputes resolve | ✓ | ✓ | — | Read-only |
| Invoices / refunds | ✓ | — | ✓ | — |
| Audit log | Full | Own actions | Finance actions | Full read/export |
| Export | ✓ | — | Finance CSV | Audit CSV |
| Scope assignment | ✓ | — | — | — |

Full matrix: `ROLE_PERMISSION_MATRIX.md`. Enforcement today: single `require_admin`;
sub-role columns are design targets (Master Spec §2.1).

## 9. Mobile vs web navigation

| Aspect | Android / mobile web (<768) | Web/tablet (≥768) |
|---|---|---|
| Worker/Employer | Bottom tab bar (4), header bell | Top bar: logo, tabs as links, bell, avatar menu; content max-width per `RESPONSIVE_DESIGN_SPEC.md` |
| Discover deck | Full-width card, gesture + buttons | Centred card column (max 480) + side detail panel ≥1024 (SCR-005) |
| Lists (matches/candidates) | Single column cards | Two-column grid ≥1024 where card content allows |
| Admin | Bottom nav (Dashboard, Queues, More) + card lists | Sidebar + tables with sticky headers, filters, pagination |
| Chat | List → thread (stack) | Two-pane list+thread ≥1024 |
| Forms | Single column, sticky submit | Two-column field groups ≥1024, sticky action bar |

Current implementation: `TabContainer` bottom tabs at all widths, unicode glyph icons
(◉ ♡ ✉ ⊙ ▦ ₹) — Phase 8 replaces glyphs with labelled icon set (`DESIGN_SYSTEM.md`)
and adds web top-bar variant; tab state must survive resize (same component tree,
layout-only change).

## 10. Cross-cutting IA rules

- **Search:** worker feed filter (category/area — API-supported; date/pay filters need
  backend params, labelled Planned); admin user search (name/phone/business —
  implemented server-side); no global search across roles (leak risk, no need).
- **Empty shells:** new employer with no shifts sees Post-shift CTA, not blank list;
  new worker sees deck or widen-area empty state.
- **Suspended/deleted:** suspended login → SCR-043 suspended screen (support path),
  not a generic error; deleted account phone cannot re-register silently — OTP flow
  treats as new user only after anonymisation (verify copy with backend behaviour).
- **Session:** bootstrap spinner (implemented) → role shell or login; 401 → refresh
  once → login (implemented in `src/api/client.ts` pattern).
