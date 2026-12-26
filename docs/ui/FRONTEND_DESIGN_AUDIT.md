# ShiftMatch — Frontend Design Audit (Phase 8, before implementation)

> Audited 2026-12-26 on branch `feat/complete-product` (HEAD `ebf8756`), working tree
> clean at audit start. Scope: every file in `src/` (4,784 lines, 10 screens,
> 5 components, 5 stores, 4 API modules), `docs/ui/*` (10 specs),
> `docs/API_CONTRACT.md`, backend routers/schemas as contract truth.
> Baseline gates: `tsc --noEmit` clean, `eslint src __tests__` clean,
> Jest 4/4 (storage only), webpack production-mode bundle **2,390,800 B**
> (gzip 510,114 B) — see §9 for why it is that large.

## 1. Screen / navigation inventory (as found)

| Surface | File | Wired to API | Verdict |
|---|---|---|---|
| Login (phone) | `screens/auth/LoginScreen.tsx` | `POST /auth/otp/request` | Works; Alert-only validation, no inline error, no a11y labels, no welcome/value prop |
| OTP | `screens/auth/OTPScreen.tsx` | verify + resend | Works; no paste support, no backspace-to-previous, Alert errors, 50px boxes ok, no labels |
| Role selection | `screens/auth/RoleSelectionScreen.tsx` | re-verify with role | Works; emoji icons (👨‍🎓🏢), does not say role is permanent for the phone |
| Worker Discover | `screens/worker/PremiumWorkerDashboard.tsx` + swipe deck/card | `GET /shifts`, swipe | Deck works; **bell button is dead** (no `onPress`, emoji 🔔, 36px target); no filters/sort/search; no shift detail; no home |
| Worker Matches | `screens/worker/WorkerMatches.tsx` | matches/reconfirm/cancel/rate | Partial; cancel sends **no reason body → backend now 422s**; no counterpart name/photo/phone, no unread, no contest, past/rejected/withdrawn invisible, 8px score text, star targets ~20px |
| Chat | `screens/common/ChatScreen.tsx` | rooms from matches, REST+WS | Partial; no unread badges, no read receipts UI, no reconnect/connection state, no optimistic/failed-retry, employer sees literal "Worker" as name |
| Profile (shared) | `screens/worker/ProfileScreen.tsx` | `GET/PATCH /me`, logout | Partial; no photo upload, no availability, no notification prefs, no privacy/deletion, phone shown unmasked, no verification status |
| Employer Shifts+detail | `screens/employer/EmployerDashboard.tsx` | mine/candidates/accept/reject/attendance/cancel | Partial; **shift cancel sends no reason → 422**; no dashboard metrics, no edit/duplicate, no applicants/schedule views, raw status strings (`pending_employer`), no counterpart phone, no pagination |
| Create shift | `screens/employer/CreateShiftScreen.tsx` | `POST /shifts` | Create only; `YYYY-MM-DD`/`HH:MM` raw text inputs, Alert validation, single long form (not multi-step), no edit/duplicate |
| Fees | `screens/employer/FeesScreen.tsx` | `GET /employer/fees` | Partial; held/waived fees mislabelled "Baki hai", no invoices/pay/refund, raw fee rows without shift/worker context |
| Admin | — | — | **Absent.** `AppNavigator` sends `role=admin` to AuthNavigator (falls through both branches) — an admin who logs in is bounced to login forever |
| Notifications | — | — | **Absent** (bell dead, no screen, no badge, no preferences) despite full backend |
| Onboarding, Home, Shift detail, Earnings, Availability, Settings, Disputes, Help/Privacy, Suspended/session-expired | — | — | Absent (backend ready for most) |

Navigation: hand-rolled `TabContainer` (untyped `any` params, fake navigation
object, sub-route renders nothing — `navigate` to a non-tab sets `subRoute` but
the active tab component still renders, so deep navigation silently no-ops).
Worker tabs: Discover/Matches/Chat/Profile (spec: Home/Discover/Applications/
Bookings/Chat/Profile). Employer tabs: My Shifts/Chat/Fees/Profile (spec:
Dashboard/Shifts/Applicants/Schedule/Messages/Billing/Settings). Unicode glyph
tab icons (◉♡✉⊙▦₹), no badges, no desktop sidebar/topbar, same mobile layout at
every width, content stretches full-width on desktop.

## 2. Broken / decorative controls (must fix or remove)

1. **Notifications bell** — `TouchableOpacity` with no handler (worker header).
2. **Match/shift cancel** — no `{reason, note}` body; Phase 4B backend requires
   it (`422 CANCELLATION_REASON_REQUIRED`). Both cancel flows are broken today.
3. **Admin login** — falls to Auth (see above).
4. **TabContainer sub-routes** — navigate-to-detail silently does nothing.
5. MatchModal fires on *like* (pending), copy corrected already ("Request bhej
   di") but it still blocks every like with a modal — friction; keep semantics,
   make it non-blocking toast + optional sheet.
6. `Alert.alert` used for all errors/success (28 call sites) — on web this is
   `window.alert`; no inline errors, no toasts, no retry affordances.
7. Bootstrap failure (offline/server down) **clears tokens and logs the user
   out** — a network blip destroys the session.

## 3. Stale types / API integration gaps (`src/types/api.ts`)

- `Role` missing `'admin'`; `ShiftStatus` has invented `'completed'`, missing
  `'hidden'`; `MatchStatus` missing `'expired'`.
- `Candidate.worker: User` — actually `WorkerPublicOut` (no phone/rate);
  typing it as full `User` invites privacy leaks in UI code.
- `Match` missing `counterpart_name/photo/business/phone`, `cancellation_reason`,
  `cancelled_by_id`, `late_cancellation`, `attendance_contest_deadline`,
  `unread_count`. `Shift` missing employer name/photo/verified, `timezone`,
  `cancellation_reason`, `late_cancellation`. `User` missing `is_suspended`,
  `is_verified`, `cancellation_count`, `late_cancellation_count`.
  `ProfilePatch.photo_url` present though backend forbids it (422).
- `Message` missing `client_msg_id`, `read_at`. `FeesSummary` missing
  `total_held_inr`, `total_waived_inr`; `Fee.status` untyped string.
- No types at all for: notifications/preferences, invoices/pay/refund,
  availability, disputes, admin (metrics/users/audit/fees), cancel bodies,
  contest, error envelope (`error.code` parsed for message only, code discarded).
- API modules missing endpoints: shift get/patch, candidates pagination,
  notifications ×6, invoices ×4, admin ×13, availability, photo, delete account,
  disputes, chat read/unread, contest. `X-Total-Count` never read.
- No idempotency key sent anywhere (pay-initiate supports it).

## 4. Design-system inconsistency

- **Two token systems** (G13): `theme.ts` (667 lines, indigo #4F46E5) vs
  `premium.ts` (61 lines, blue #2563EB + gradients/glass) vs `colors.ts`
  (legacy re-export). Swipe/tab/match use premium blue; auth/profile/employer
  use indigo — visibly two brands. Decision per `DESIGN_SYSTEM.md`: theme wins,
  delete premium + colors, salvage `createShadow`/`USE_NATIVE_DRIVER` to utils.
- Hardcoded hex/font sizes throughout screens (~22 hex, fontSize 8–11 in
  badges/meta), radius 12/14/16/18/20/24/30 mixed, shadows hand-rolled per card.
- Emoji/unicode as icons: 🔔📍🕐💼👨‍🎓🏢 + tab glyphs; Ionicons used elsewhere.
- `textTertiary` #94A3B8 on white = 2.56:1 (fails AA for body text) yet used
  for meta text everywhere; white on success-500/warning-500 fails for filled
  buttons/badges; score badge white-on-warning fails.
- No shared components: buttons/inputs/chips/cards/empty states re-implemented
  per screen with different heights (36–60px), several below 44px targets.

## 5. Accessibility (as found)

- `accessibilityLabel`/`accessibilityRole`: **0 occurrences** in `src/`
  (2 hits for the word "accessibility" are theme constants).
- Touch targets <44px: bell 36, tab items ~40, match action buttons ~32,
  rating stars ~20, skill-chip remove ~18, back buttons ~30.
- Status conveyed by colour alone in places (score badge, fee badge partially).
- No focus-visible styling on web; `public/index.html` sets
  `user-scalable=no` (blocks zoom — outside Phase 8 edit scope, recorded as
  defect) and `input,textarea{outline:none}`.
- Swipe gesture has button parity (good) but buttons are unlabelled glyphs
  (✕★♥). No reduced-motion handling; deck physics always on.
- Fixed card height `0.7 × window height` + absolute positioning: long titles /
  200% text scaling will clip; `Dimensions.get` at module load doesn't react
  to rotation/resize.

## 6. Responsive problems

- No breakpoints used anywhere despite theme defining them; employer/admin
  (desktop-first surfaces) get a stretched phone layout; lists full-bleed on
  1440px; swipe card `width-32` on desktop = absurdly wide card.
- Tables don't exist (admin will need them); no max content width.

## 7. States coverage

Loading: spinner or blank-ish skeleton in deck only. Empty: decent copy in
matches/chat/fees/deck. Error: Alert or red text, no retry buttons except deck.
Offline: none. Session-expired: silent bounce to login. Duplicate-submit:
mostly guarded by busy flags (good). Destructive confirm: Alert present but
without reason capture or consequence detail. Success: Alert.

## 8. Preserve list (do not regress)

- Swipe card PanResponder animation (thresholds, rotation, LIKE/NOPE/SUPER
  indicators, spring-back) and deck stacking.
- API wiring that works: OTP flow incl. needs-role re-verify, token refresh
  rotation + single-flight, separate Keychain services, chat WS + REST
  fallback + dedupe, employer accept→standby messaging, reconfirm window logic.
- Hinglish worker/employer copy voice; honest fee copy ("worker ko paisa tum
  seedha UPI karte ho").
- `__DEV__`-only dev OTP display.

## 9. Build / bundle truth

`webpack.config.js` hardcodes `mode:'development'` and DefinePlugin
`__DEV__:true`, `NODE_ENV:'development'` — even `--mode production` ships
development React (2.28 MiB). Config is outside Phase 8 edit scope
(`src/`, `__tests__/`, `docs/ui/`, `package.json`); recorded as defect D-BUILD
for the coordinator. Bundle before/after measured with the same command.
No code splitting; Ionicons font is the only icon font loaded in `index.html`
(keep Ionicons as the single icon set).

## 10. Phase 8 plan (from this audit)

Single token source (theme) + component library with all states; typed API
layer for the full contract; responsive AppShell (bottom tabs <1024, sidebar
≥1024 for employer/admin, centred column worker desktop); worker
Home/Discover(+filters/sort/list)/ShiftDetail/Applications/Bookings/Chat/
Earnings/Profile/Settings/Availability/Notifications/Disputes; employer
Dashboard/Shifts(+detail)/Applicants/Schedule/Messages/Billing/Settings with
multi-step create/edit/duplicate/cancel-with-reason; admin shell + metrics/
users/verification/moderation/disputes/fees/invoices/audit with capability
structure; notifications screen+badge+preferences; states everywhere;
a11y labels/roles/targets/contrast; Jest logic+component tests; E2E-ish flow
against seeded backend; headless-Chrome screenshots (mobile+desktop).

## 11. Addendum — Ajju reference boards + critique (2026-12-26)

Three mockup boards (`docs/ui/reference/`) set the quality bar: ShiftMatch
brand, deep navy + vivid blue, white surfaces, light blue-grey background,
"S" logo mark, taglines "Find Flexible Shifts Near You" / "Work Flexibly.
Grow Together." / "Find • Hire • Work", worker bottom nav
Home/Discover/Bookings/Chat/Profile, employer Dashboard/Shifts/Messages/
Billing/Profile, dark navy sidebars on web, admin dark sidebar with
Overview/Users/Employers/Shifts/Verifications/Disputes/Reports/Audit/
Finance/Settings. Instruction: exceed, do not copy pixel-for-pixel.

How the implementation exceeds the reference:
- One decided design system (theme.ts) instead of three inconsistent mockup
  palettes; one accent, status colours only for status, 1px borders, quiet
  chrome, one hero + one primary action per screen.
- Every number is real API data. No invented KPI trend deltas, no fake
  distance (no user lat/lng in profile — area/city shown), no fake
  pending/paid earnings split (platform holds no wages — recorded pay only),
  hiring chart = real applications/day, system health = real `GET /health`.
- Designed empty/loading/error/offline/pending/expired/blocked states on
  every screen; mockups showed only happy paths.
- WCAG 2.2 AA basics the mockups lacked: labels/roles, ≥44px targets,
  contrast-checked text, status never colour-alone, reduced motion.
- Complete workflows behind the showcase screens (Ajju critique): onboarding,
  availability, applications vs bookings, standby, reconfirm, contest,
  bulk attendance, applicant comparison, billing/invoices/refunds, admin
  moderation/disputes/finance/audit. Screens with no backend API are marked
  Planned in UI_IMPLEMENTATION_REPORT.md — never faked.

Deliberate divergences: no stock-photo heroes (reference images not used as
assets; logo is a code-drawn S mark); Applications kept as a first-class
destination (entry via Home pending button, More sheet, sidebar) although
the worker bottom bar follows the reference five; earnings shows recorded
shift pay honestly instead of a wallet-style pending/paid split.
