# ShiftMatch — Screen Specifications
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

| Screen | Role | Data/API | States | Status |
|---|---|---|---|---|
| Login phone / OTP / RoleSelection | all | AUTH-001/002, dev_otp label in __DEV__ | loading, wrong OTP, rate limit | Implemented |
| Discover swipe deck | worker | GET /shifts scored, swipe | empty feed, LIKE/NOPE/SUPER, card stack | Implemented |
| Matches list/detail | worker/employer | /matches/mine, reconfirm/cancel/rating | pending/matched/standby/confirmed/attended | Implemented |
| Chat | matched pair | REST+WS, read receipts backend | connecting, unread | Implemented (receipt UI partial) |
| Worker profile | worker | GET/PATCH /me, SkillsManager | save/error | Implemented |
| Employer dashboard / create shift / candidates / fees | employer | shifts CRUD, candidates, attendance, fees | loading/empty/error | Implemented |
| Notifications + badge | all | NOTIF-001..003 | unread | **Planned Phase 4** |
| Availability editor | worker | WORKER-003 | windows CRUD | **Planned Phase 4** |
| Photo upload / settings / deletion / privacy | all | WORKER-002, AUTH-006 | confirm destructive | **Planned Phase 4** |
| Admin dashboard/users/employers/shifts/disputes/payments/audit | admin | ADMIN-001..006 | metrics, moderation | **Planned Phase 4** |
No dead buttons / fake success rule for Phase 4 gate.
