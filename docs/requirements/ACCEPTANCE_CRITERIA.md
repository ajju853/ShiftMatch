# ShiftMatch — Acceptance Criteria
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Per-requirement criteria (Given/When/Then summarised as assertable outcomes). Phase gate: criteria verified by named tests in TEST_RESULTS.md; Planned items have no pass claim.
- **AUTH-001 Request OTP:** Valid phone→200; 4th req/10min→429; dev_otp null in prod. Test: test_auth.py. Status: Implemented.
- **AUTH-002 Verify OTP / sign up:** Correct code→tokens; wrong counted; suspended/deleted blocked. Test: test_auth.py. Status: Implemented.
- **AUTH-003 Refresh session (rotation):** Old refresh reuse→401. Test: test_auth.py. Status: Implemented.
- **AUTH-004 Logout:** Revoked token cannot refresh. Test: test_auth.py. Status: Implemented.
- **AUTH-005 Role & ownership authorisation:** Matrix in QA/SECURITY_TESTING passes; G2 exception documented. Test: test_auth/shifts/match_flow. Status: Implemented (G2 gap).
- **AUTH-006 Account deletion:** Login impossible after; fees retained anonymised. Test: test_phase2.py. Status: Implemented (UI Planned Phase 4).
- **WORKER-001 Worker profile:** PATCH round-trips; stats computed from ratings/matches. Test: test_auth.py. Status: Implemented (G8).
- **WORKER-002 Profile photo upload:** Oversize/wrong type rejected; URL served /uploads (dev). Test: test_phase2.py. Status: Implemented (UI Planned).
- **WORKER-003 Availability windows:** PUT replaces set; GET returns it. Test: test_phase2.py. Status: Implemented (UI Planned).
- **WORKER-004 Reliability stats:** No history→null, score neutral 7/10. Test: test_match_flow.py. Status: Implemented.
- **WORKER-005 Worker never pays:** Grep/code review: no worker charge path. Test: manual review. Status: Implemented (policy).
- **EMPLOYER-001 Employer profile:** PATCH round-trips. Test: test_auth.py. Status: Implemented (G8).
- **EMPLOYER-002 Fee ledger view:** Totals = sum by status. Test: test_match_flow.py. Status: Implemented.
- **EMPLOYER-003 Candidates list:** Order asserted; Phase 3: no phone pre-match. Test: test_match_flow.py. Status: Implemented (G1 High).
- **EMPLOYER-004 Repeat booking / favourites:** —. Test: —. Status: Planned.
- **SHIFT-001 Create shift:** 201; invalid combos rejected. Test: test_shifts.py. Status: Implemented.
- **SHIFT-002 Worker feed (scored):** Ranked desc; filters work. Test: test_shifts.py. Status: Implemented.
- **SHIFT-003 My shifts:** Only own shifts. Test: test_shifts.py. Status: Implemented.
- **SHIFT-004 Shift detail:** Phase 3: no token→401. Test: test_shifts.py. Status: Implemented (G2).
- **SHIFT-005 Patch shift:** Owner patch ok; non-owner 403. Test: test_shifts.py. Status: Implemented.
- **SHIFT-006 Cancel shift:** Matches cancelled; feed excludes. Test: test_shifts.py. Status: Implemented.
- **MATCH-001 Swipe like/pass/super-like:** Unique (worker,shift) reused. Test: test_match_flow.py. Status: Implemented.
- **MATCH-002 Accept / standby:** Parallel accepts never exceed slots (concurrency test). Test: test_match_flow/phase2. Status: Implemented (G7 residual).
- **MATCH-003 Reject candidate:** Rejected cannot chat/accept. Test: test_match_flow.py. Status: Implemented.
- **MATCH-004 Cancel match + promote standby:** Promotion asserted in tests. Test: test_match_flow.py. Status: Implemented.
- **MATCH-005 My matches:** Own matches only. Test: test_match_flow.py. Status: Implemented.
- **MATCH-006 Match expiration:** Expired cannot accept (MATCH_EXPIRED target). Test: test_phase2.py. Status: Implemented (scheduler Planned Phase 7).
- **MATCH-007 Compatibility score:** Worked example 97; ordering test. Test: test_shifts.py. Status: Implemented.
- **BOOKING-001 Reconfirm:** In-window ok; outside 400. Test: test_match_flow.py. Status: Implemented.
- **BOOKING-002 Availability conflict block:** Overlap→409 clear error. Test: test_phase2.py. Status: Implemented.
- **BOOKING-003 Attendance:** Exactly one fee (unique match_id). Test: test_match_flow.py. Status: Implemented.
- **BOOKING-004 Ratings:** Averages on profile. Test: test_match_flow.py. Status: Implemented.
- **BOOKING-005 Reconfirm reminders:** Reminder row created (test). Test: test_phase2.py. Status: Implemented (scheduler Planned).
- **CHAT-001 Chat history + send (REST):** Outsider/pending 403. Test: test_chat.py. Status: Implemented.
- **CHAT-002 Chat WebSocket:** Peers receive; DB row exists. Test: test_chat.py. Status: Implemented (G6).
- **CHAT-003 Read receipts + unread:** Unread decrements. Test: test_phase2.py. Status: Implemented (UI partial).
- **CHAT-004 Report/block in chat:** —. Test: —. Status: Planned.
- **PAYMENT-001 Fee creation:** Unique match_id prevents double fee. Test: test_match_flow.py. Status: Implemented.
- **PAYMENT-002 Invoice grouping:** Amount=sum fees. Test: test_phase2.py. Status: Implemented (sandbox).
- **PAYMENT-003 Pay initiate (sandbox):** Replay returns same order. Test: test_phase2.py. Status: Implemented (sandbox).
- **PAYMENT-004 Webhook verify + settle:** captured→invoice+fees paid; failed→retryable; dup ignored. Test: test_phase2.py. Status: Implemented (sandbox).
- **PAYMENT-005 Refund state machine:** Fees owed again after refund. Test: test_phase2.py. Status: Implemented (sandbox).
- **PAYMENT-006 Real Razorpay + wage non-routing:** —. Test: —. Status: Planned Phase 7.
- **ADMIN-001 Admin role + metrics:** Seeded metrics match DB (smoke verified). Test: test_phase2.py. Status: Implemented (UI Planned Phase 4).
- **ADMIN-002 User management:** Suspend→login blocked. Test: test_phase2.py. Status: Implemented (UI Planned).
- **ADMIN-003 Employer verification:** Badge appears in feed. Test: test_phase2.py. Status: Implemented (UI Planned).
- **ADMIN-004 Shift moderation:** Hidden excluded from feed. Test: test_phase2.py. Status: Implemented (UI Planned).
- **ADMIN-005 Disputes:** Lifecycle test. Test: test_phase2.py. Status: Implemented (UI Planned).
- **ADMIN-006 Audit log:** Every admin mutation writes row. Test: test_phase2.py. Status: Implemented (UI Planned).
- **NOTIF-001 In-app notifications:** Rows created on triggers (tests). Test: test_phase2.py. Status: Implemented (UI Planned Phase 4).
- **NOTIF-002 Unread + mark read:** Count decrements. Test: test_phase2.py. Status: Implemented (UI Planned).
- **NOTIF-003 Notification preferences:** PATCH persists. Test: test_phase2.py. Status: Implemented (UI Planned).
- **NOTIF-004 Push delivery (FCM):** Real push NOT claimed. Test: —. Status: Partial (stub).
## Phase gates
Phase 3: contract tests assert no phone pre-match (G1), auth on shift detail (G2), role-scoped patch (G8), unknown fields rejected (G9), error codes (G10). Phase 4: admin/notifications UI E2E worker+employer+admin. Phase 5: debug APK if SDK present else documented blocker, never faked.
