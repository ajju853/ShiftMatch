# ShiftMatch — Screen Specifications

Actual screens in `src/screens/` (2026-12-26) + planned. Navigation: custom
TabContainer; worker tabs Discover/Matches/Chat/Profile, employer tabs
My Shifts/Chat/Fees/Profile (`src/navigation/*Navigator.tsx`).

## Auth
- **LoginScreen** (`screens/auth/`): +91 phone entry → OTP request. AC: invalid number
  blocked client+server; rate-limit error shown.
- **OTPScreen**: 6-digit entry, verify; dev OTP label in __DEV__ only; wrong/expired
  states. New user routes to role selection, then re-verifies with role.
- **RoleSelectionScreen**: worker vs employer choice for new accounts only.

## Worker
- **PremiumWorkerDashboard** (Discover): swipe deck over scored feed
  (`GET /shifts`), like/pass/super-like buttons + gestures, empty-deck state.
  Card: title, business, pay, date/time, area, category, skills, language, score.
- **WorkerMatches**: match list with status (pending/matched/confirmed/standby+
  position/attended/no_show/rejected/cancelled), reconfirm (in window), cancel,
  rate after attended, open chat when allowed.
- **ProfileScreen** (shared worker/employer): view/edit profile fields, stats
  (rating, show-up, shifts completed), logout. Photo upload In progress.

## Employer
- **EmployerDashboard** (My Shifts): own shifts, per-shift candidates ranked
  super-like→score with worker stats, accept/reject, attendance marking, shift cancel.
  Create-shift entry point.
- **CreateShiftScreen**: form for ShiftCreate fields with validation mirroring API
  (date future, end>start, pay/slots bounds).
- **FeesScreen**: total owed/paid + fee entries (shift, worker, amount, status, date).
  Payment action In progress (sandbox).

## Common
- **ChatScreen**: match list (chat-allowed) + conversation; REST history, WS live;
  send box; read receipts In progress; report/block Planned.

## In progress / Planned screens
- **Admin dashboard** (In progress): login (admin role), users, employers verification,
  shifts, matches, fees (mark paid/waived), reports queue, seed/metrics views.
- **Notifications** (In progress): list + push permission/opt-out.
- **Availability** (In progress): worker availability picker + conflict warnings.
- **Account deletion / privacy** (In progress): deletion flow + policy pages.
- **Employer verification / report-block** (Planned): badge states, report reasons.
- Hindi/Marathi variants of all key screens (Planned, FR-031).

## Screen-level rules
No screen may ask a worker for money (BR-001). Pay/date/area visible before swipe.
Standby position always shown to standby workers. Fee amount (₹199 default) shown to
employers before posting, with "only if worker attends" copy — verify present in
CreateShiftScreen during QA; add if missing.
