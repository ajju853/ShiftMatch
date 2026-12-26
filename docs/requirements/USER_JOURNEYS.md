# ShiftMatch — User Journeys
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

## Worker: first shift
Login phone→OTP (dev_otp in dev)→role worker→profile (skills/area/rate)→feed scored cards→swipe like→pending→employer accepts→notification (in-app Implemented, UI Phase 4)→chat→reconfirm in window→attend→employer marks attended→paid directly by employer→rate employer. Failure branches: pass/withdraw, standby+promotion, expiry, cancel, no-show reliability hit, conflict block.
## Employer: fill a shift
OTP→role employer→business profile→post shift (date/slots/pay)→candidates ranked super-like/score→accept to slots, rest standby→chat matched→attendance on day→fee ledger→invoice→sandbox pay (real Razorpay Planned)→rate worker. Branches: reject, cancel shift cascade, dispute, refund request.
## Admin: operate
Seeded admin OTP login→metrics→verify employer / suspend user / hide shift / resolve dispute / approve+process refund→every action audit-logged. UI Planned Phase 4; APIs Implemented.
## Returning user
Saved tokens (separate Keychain keys)→GET /me, 401→refresh once→tabs by role; logout revokes server-side.
Requirements: [FUNCTIONAL_REQUIREMENTS](FUNCTIONAL_REQUIREMENTS.md)
