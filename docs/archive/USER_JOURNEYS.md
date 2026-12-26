# ShiftMatch — User Journeys

Implemented unless marked In progress / Planned. Screens: SCREEN_SPECIFICATIONS.md.

## J1 Worker: signup → first attended shift
1. LoginScreen: enters +91 number → `POST /auth/otp/request` (dev: `dev_otp` shown).
2. OTPScreen: enters 6-digit code. New user → RoleSelectionScreen (worker) → same OTP
   re-verified with role → account created, tokens stored in separate Keychain services.
3. ProfileScreen: name, city (Pune), area, skills, languages, expected day rate →
   `PATCH /me`. Photo upload In progress (`photo_url` field exists, no upload endpoint).
4. Discover (PremiumWorkerDashboard): scored card deck from `GET /shifts`; swipe right
   (like), left (pass), up (super-like) → `POST /shifts/{id}/swipe`.
5. Matches (WorkerMatches): `pending_employer` → employer accepts → `matched`
   (or `standby` + position) → Chat tab opens for that match.
6. ≤3 days before shift: reconfirm → `confirmed`. Morning-of reminder: notifications
   In progress.
7. Shift day: attend; employer marks attendance → `attended`; employer pays worker
   directly (outside app). Worker rates employer 1–5 stars.
Failure branches: rejected; standby never promoted; worker cancels (standby promoted);
no-show (show-up rate drops); OTP wrong/expired/rate-limited (400/429 with message).

## J2 Employer: post shift → filled, fee in ledger
1. Signup as employer (J1 steps 1–2 with employer role); profile: business name/type.
2. CreateShiftScreen: title, category, date, start/end, city/area, pay, slots,
   required skills, language → `POST /shifts` (201). Past date or end≤start → 400.
3. EmployerDashboard (My Shifts): candidates per shift ranked super-like → score, with
   rating + show-up rate (`GET /shifts/{id}/candidates`).
4. Accept up to slots → `matched`; further accepts → `standby` with position. Reject
   pending/standby. Chat opens on accept.
5. Shift day: mark each worker attended/no-show (`POST /matches/{id}/attendance`).
   Attended → ₹199 fee row; no-show → no fee.
6. FeesScreen: `GET /employer/fees` totals owed/paid + entries. Payment collection
   offline in v1; Razorpay sandbox In progress.
Failure branches: no candidates (no fee, shift expires — expiration In progress);
worker cancels → standby auto-promoted, employer should be notified (In progress);
employer cancels shift → all active matches cancelled, no fees.

## J3 Standby promotion
Slots full → accepted worker waits at position n. An active worker cancels → standby #1
becomes `matched`, positions renumber (`_promote_standby`, routers/matches.py).
Gap: rejecting/cancelling a standby worker does not renumber remaining positions
(known issue, BUSINESS_RULES BR-007 note).

## J4 Chat
Only `matched`/`confirmed`/`attended` pairs. REST history + send; WebSocket live
delivery with DB persistence. Read receipts In progress. Report/block Planned (FR-032).
Phone numbers: candidate payload currently includes worker phone before match — privacy
gap to fix (SECURITY_AND_PRIVACY.md), journey intent is number hidden until match.

## J5 Returning user / session
App launch: saved tokens → `GET /me`; 401 → one refresh (rotation: old refresh token
revoked) → tabs by role. Logout revokes refresh token server-side + clears local tokens.
Access token 30 min, refresh 30 days (config defaults).

## J6 Admin operations (In progress)
Verify employers, monitor fill/no-show, mark fees paid/waived, handle reports, seed
data for cold start. No admin UI/API in v1 code; fee status changes are manual DB edits
today (`FeeStatus` owed|paid|waived exists, no endpoint mutates it).

## J7 Account deletion (In progress)
Required by Play Store + DPDP: in-app deletion + web request page, defined retention
for fees/chat records. Not in v1 code.
