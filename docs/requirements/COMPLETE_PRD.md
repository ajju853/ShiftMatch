# ShiftMatch — Complete PRD
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

## 1. Product summary
See [PRODUCT_VISION](PRODUCT_VISION.md). Actors: Worker, Employer, Admin, System (scheduler/webhook). Platform: RN 0.73.4 app (web via react-native-web today; Android Phase 5) + FastAPI backend.
## 2. Scope by status
**Implemented:** AUTH 6, WORKER 5, EMPLOYER 4, SHIFT 6, MATCH 7, BOOKING 5, CHAT 4, PAYMENT 6, ADMIN 6, NOTIF 4 — total 53 requirements, detail in [FUNCTIONAL_REQUIREMENTS](FUNCTIONAL_REQUIREMENTS.md). Backend complete for Phase 1 scope; admin/notifications/availability/photo/deletion are backend-implemented, UI Planned Phase 4. Payments sandbox only; push stub only; scheduler functions exist, cron Planned Phase 7.
**Planned:** admin+notifications UI, Android, real MSG91 SMS, real Razorpay, real FCM, Hindi/Marathi UI, report/block, repeat booking, /api/v1 decision (Phase 3, see [ARCHITECTURE_DECISIONS](../../ARCHITECTURE_DECISIONS.md)).
## 3. Core flow
Employer posts shift → worker feed ranked by score → swipe like (pending) → employer accepts (matched/standby) → chat opens → worker reconfirms (3-day window) → employer marks attendance → attended creates ₹199 fee → invoice → sandbox pay → ratings both sides. Cancel frees slot → standby auto-promotes. Pending expires 48h/shift start.
## 4. Key scenarios
- **Happy:** above, fee exactly once, chat only post-accept.
- **Full slots:** accept→standby with position; cancel→promotion+notification.
- **Conflict:** overlapping confirmed shift blocks accept 409.
- **No-show:** no fee, show-up rate falls, reliability score component falls.
- **Abuse:** admin suspends user (login/token blocked), hides shift, resolves dispute; all audit-logged.
- **Failure:** wrong OTP counted→429; webhook bad signature rejected; duplicate webhook/message deduped by idempotency keys.
## 5. Release phases & gates
Phase 1 backend ✓ (45 tests) · 2 this documentation · 3 API hardening (DTO leaks G1/G2/G8, error codes, contract tests) · 4 frontend+admin UI · 5 Android · 6 security+QA · 7 production prep · 8 final verification. No phase starts before prior gate evidence (MASTER_PLAN.md, coordinator-kept).
## 6. Requirement index
- AUTH-001 Request OTP — Implemented
- AUTH-002 Verify OTP / sign up — Implemented
- AUTH-003 Refresh session (rotation) — Implemented
- AUTH-004 Logout — Implemented
- AUTH-005 Role & ownership authorisation — Implemented (G2 gap)
- AUTH-006 Account deletion — Implemented (UI Planned Phase 4)
- WORKER-001 Worker profile — Implemented (G8)
- WORKER-002 Profile photo upload — Implemented (UI Planned)
- WORKER-003 Availability windows — Implemented (UI Planned)
- WORKER-004 Reliability stats — Implemented
- WORKER-005 Worker never pays — Implemented (policy)
- EMPLOYER-001 Employer profile — Implemented (G8)
- EMPLOYER-002 Fee ledger view — Implemented
- EMPLOYER-003 Candidates list — Implemented (G1 High)
- EMPLOYER-004 Repeat booking / favourites — Planned
- SHIFT-001 Create shift — Implemented
- SHIFT-002 Worker feed (scored) — Implemented
- SHIFT-003 My shifts — Implemented
- SHIFT-004 Shift detail — Implemented (G2)
- SHIFT-005 Patch shift — Implemented
- SHIFT-006 Cancel shift — Implemented
- MATCH-001 Swipe like/pass/super-like — Implemented
- MATCH-002 Accept / standby — Implemented (G7 residual)
- MATCH-003 Reject candidate — Implemented
- MATCH-004 Cancel match + promote standby — Implemented
- MATCH-005 My matches — Implemented
- MATCH-006 Match expiration — Implemented (scheduler Planned Phase 7)
- MATCH-007 Compatibility score — Implemented
- BOOKING-001 Reconfirm — Implemented
- BOOKING-002 Availability conflict block — Implemented
- BOOKING-003 Attendance — Implemented
- BOOKING-004 Ratings — Implemented
- BOOKING-005 Reconfirm reminders — Implemented (scheduler Planned)
- CHAT-001 Chat history + send (REST) — Implemented
- CHAT-002 Chat WebSocket — Implemented (G6)
- CHAT-003 Read receipts + unread — Implemented (UI partial)
- CHAT-004 Report/block in chat — Planned
- PAYMENT-001 Fee creation — Implemented
- PAYMENT-002 Invoice grouping — Implemented (sandbox)
- PAYMENT-003 Pay initiate (sandbox) — Implemented (sandbox)
- PAYMENT-004 Webhook verify + settle — Implemented (sandbox)
- PAYMENT-005 Refund state machine — Implemented (sandbox)
- PAYMENT-006 Real Razorpay + wage non-routing — Planned Phase 7
- ADMIN-001 Admin role + metrics — Implemented (UI Planned Phase 4)
- ADMIN-002 User management — Implemented (UI Planned)
- ADMIN-003 Employer verification — Implemented (UI Planned)
- ADMIN-004 Shift moderation — Implemented (UI Planned)
- ADMIN-005 Disputes — Implemented (UI Planned)
- ADMIN-006 Audit log — Implemented (UI Planned)
- NOTIF-001 In-app notifications — Implemented (UI Planned Phase 4)
- NOTIF-002 Unread + mark read — Implemented (UI Planned)
- NOTIF-003 Notification preferences — Implemented (UI Planned)
- NOTIF-004 Push delivery (FCM) — Partial (stub)
Detail: [FUNCTIONAL_REQUIREMENTS](FUNCTIONAL_REQUIREMENTS.md) · [ACCEPTANCE_CRITERIA](ACCEPTANCE_CRITERIA.md) · [../TRACEABILITY_MATRIX.md](../TRACEABILITY_MATRIX.md)
