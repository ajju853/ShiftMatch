# ShiftMatch — Functional Requirements
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

53 requirements (AUTH 6, WORKER 5, EMPLOYER 4, SHIFT 6, MATCH 7, BOOKING 5, CHAT 4, PAYMENT 6, ADMIN 6, NOTIF 4). Each: purpose, actor, preconditions, input, output, rules, validation, errors, acceptance criteria, priority, dependencies, related API/DB/tests, status. Error codes named are the Phase 3 target catalog ([../api/API_ERROR_CATALOG.md](../api/API_ERROR_CATALOG.md)); today errors are `{detail}` (G10).
### AUTH-001 — Request OTP

- **Actor:** Worker/Employer/Admin
- **Purpose:** Passwordless phone login start
- **Preconditions:** Indian mobile
- **Input:** phone
- **Output:** message, dev_otp (dev only)
- **Business rules:** 6-digit, hashed, 5-min TTL; max 3 req/10min/phone
- **Validation:** ^\+91[6-9]\d{9}$ after normalising 10/12-digit
- **Errors:** 422 VALIDATION_ERROR; 429 RATE_LIMIT_EXCEEDED
- **Acceptance criteria:** Valid phone→200; 4th req/10min→429; dev_otp null in prod
- **Priority:** P0
- **Dependencies:** —
- **Related API:** POST /auth/otp/request
- **Related DB:** otp_codes
- **Related tests:** test_auth.py
- **Status:** Implemented

### AUTH-002 — Verify OTP / sign up

- **Actor:** Worker/Employer
- **Purpose:** Create account or log in
- **Preconditions:** OTP requested; role if new
- **Input:** phone, code(6), role?
- **Output:** access+refresh tokens, is_new_user, user
- **Business rules:** New user needs role worker|employer; existing role immutable; admin never self-registers
- **Validation:** code len 6; phone regex
- **Errors:** 400 wrong/expired; 429 after 5 attempts; 400 new user w/o role
- **Acceptance criteria:** Correct code→tokens; wrong counted; suspended/deleted blocked
- **Priority:** P0
- **Dependencies:** AUTH-001
- **Related API:** POST /auth/otp/verify
- **Related DB:** users, otp_codes, refresh_tokens
- **Related tests:** test_auth.py
- **Status:** Implemented

### AUTH-003 — Refresh session (rotation)

- **Actor:** Authenticated user
- **Purpose:** Extend session safely
- **Preconditions:** Valid refresh token
- **Input:** refresh_token
- **Output:** new token pair
- **Business rules:** Rotation revokes predecessor; jti stored hashed; access 30m, refresh 30d (config)
- **Validation:** token type=refresh
- **Errors:** 401 AUTHENTICATION_REQUIRED on reuse/revoked
- **Acceptance criteria:** Old refresh reuse→401
- **Priority:** P0
- **Dependencies:** AUTH-002
- **Related API:** POST /auth/refresh
- **Related DB:** refresh_tokens
- **Related tests:** test_auth.py
- **Status:** Implemented

### AUTH-004 — Logout

- **Actor:** Authenticated user
- **Purpose:** Revoke session
- **Preconditions:** Refresh token
- **Input:** refresh_token
- **Output:** revoked ack
- **Business rules:** Server revoke + client clears separate Keychain keys shiftmatch.access_token / shiftmatch.refresh_token
- **Validation:** —
- **Errors:** 401 invalid
- **Acceptance criteria:** Revoked token cannot refresh
- **Priority:** P0
- **Dependencies:** AUTH-003
- **Related API:** POST /auth/logout
- **Related DB:** refresh_tokens
- **Related tests:** test_auth.py
- **Status:** Implemented

### AUTH-005 — Role & ownership authorisation

- **Actor:** All
- **Purpose:** Prevent cross-role/owner access
- **Preconditions:** Bearer access token
- **Input:** Authorization header
- **Output:** 403 or resource
- **Business rules:** Workers cannot post shifts; employers cannot swipe; owner-only shift/match actions; admin-only /admin/*
- **Validation:** JWT signature+expiry+type
- **Errors:** 401 AUTHENTICATION_REQUIRED; 403 PERMISSION_DENIED
- **Acceptance criteria:** Matrix in QA/SECURITY_TESTING passes; G2 exception documented
- **Priority:** P0
- **Dependencies:** AUTH-002
- **Related API:** all protected routes
- **Related DB:** users.role
- **Related tests:** test_auth/shifts/match_flow
- **Status:** Implemented (G2 gap)

### AUTH-006 — Account deletion

- **Actor:** Worker/Employer
- **Purpose:** Play Store + DPDP erasure
- **Preconditions:** Authenticated
- **Input:** DELETE /me
- **Output:** anonymised account
- **Business rules:** PII anonymised, future matches cancelled, refresh tokens revoked; fee records retained per retention policy
- **Validation:** auth
- **Errors:** 401; 403 suspended? (verify Phase 6)
- **Acceptance criteria:** Login impossible after; fees retained anonymised
- **Priority:** P0
- **Dependencies:** AUTH-002
- **Related API:** DELETE /me
- **Related DB:** users.deleted_at, refresh_tokens
- **Related tests:** test_phase2.py
- **Status:** Implemented (UI Planned Phase 4)

### WORKER-001 — Worker profile

- **Actor:** Worker
- **Purpose:** Matchable identity
- **Preconditions:** Logged in as worker
- **Input:** name,city,area,skills[],languages[],expected_day_rate_inr,photo_url
- **Output:** UserOut + rating_avg/count, show_up_rate, shifts_completed
- **Business rules:** Role-blind patch today (G8) — Phase 3 restricts fields by role
- **Validation:** name≤120, rate 0–100000
- **Errors:** 422 VALIDATION_ERROR
- **Acceptance criteria:** PATCH round-trips; stats computed from ratings/matches
- **Priority:** P0
- **Dependencies:** AUTH-002
- **Related API:** GET/PATCH /me
- **Related DB:** users
- **Related tests:** test_auth.py
- **Status:** Implemented (G8)

### WORKER-002 — Profile photo upload

- **Actor:** Worker/Employer
- **Purpose:** Trust on cards
- **Preconditions:** Authenticated
- **Input:** multipart file
- **Output:** photo_url
- **Business rules:** jpg/png/webp, max 2MB; local dev adapter, S3 later; arbitrary photo_url via PATCH is G8
- **Validation:** type+size server-side
- **Errors:** 400/422 invalid type/size
- **Acceptance criteria:** Oversize/wrong type rejected; URL served /uploads (dev)
- **Priority:** P1
- **Dependencies:** WORKER-001
- **Related API:** POST /me/photo
- **Related DB:** users.photo_url, uploads/
- **Related tests:** test_phase2.py
- **Status:** Implemented (UI Planned)

### WORKER-003 — Availability windows

- **Actor:** Worker
- **Purpose:** Declare when available
- **Preconditions:** Worker
- **Input:** windows[] weekday(0-6) xor date, start/end (≤50)
- **Output:** windows list
- **Business rules:** Used for conflict block on accept (BOOKING-002)
- **Validation:** weekday 0–6; end>start (service)
- **Errors:** 422
- **Acceptance criteria:** PUT replaces set; GET returns it
- **Priority:** P1
- **Dependencies:** WORKER-001
- **Related API:** GET/PUT /me/availability
- **Related DB:** worker_availability
- **Related tests:** test_phase2.py
- **Status:** Implemented (UI Planned)

### WORKER-004 — Reliability stats

- **Actor:** Worker (viewed by employer)
- **Purpose:** Show-up trust signal
- **Preconditions:** History exists
- **Input:** —
- **Output:** show_up_rate, shifts_completed, rating_avg/count
- **Business rules:** show_up=attended/(attended+no_show); null if no history
- **Validation:** —
- **Errors:** —
- **Acceptance criteria:** No history→null, score neutral 7/10
- **Priority:** P0
- **Dependencies:** BOOKING-004
- **Related API:** GET /me, candidates
- **Related DB:** matches, ratings
- **Related tests:** test_match_flow.py
- **Status:** Implemented

### WORKER-005 — Worker never pays

- **Actor:** Worker
- **Purpose:** Anti-scam guarantee
- **Preconditions:** —
- **Input:** —
- **Output:** No charge anywhere
- **Business rules:** BR-001: no fee/deposit/premium/deduction ever
- **Validation:** No worker payment endpoint exists
- **Errors:** —
- **Acceptance criteria:** Grep/code review: no worker charge path
- **Priority:** P0
- **Dependencies:** —
- **Related API:** —
- **Related DB:** —
- **Related tests:** manual review
- **Status:** Implemented (policy)

### EMPLOYER-001 — Employer profile

- **Actor:** Employer
- **Purpose:** Business identity
- **Preconditions:** Employer login
- **Input:** name,business_name,business_type,city,area,photo_url
- **Output:** UserOut + is_verified
- **Business rules:** Verified badge set only by admin (ADMIN-003)
- **Validation:** length bounds schemas.py
- **Errors:** 422
- **Acceptance criteria:** PATCH round-trips
- **Priority:** P0
- **Dependencies:** AUTH-002
- **Related API:** GET/PATCH /me
- **Related DB:** users
- **Related tests:** test_auth.py
- **Status:** Implemented (G8)

### EMPLOYER-002 — Fee ledger view

- **Actor:** Employer
- **Purpose:** See what is owed
- **Preconditions:** Employer
- **Input:** —
- **Output:** total_owed_inr,total_paid_inr,fees[]
- **Business rules:** Own fees only, desc
- **Validation:** auth+role
- **Errors:** 403 worker
- **Acceptance criteria:** Totals = sum by status
- **Priority:** P0
- **Dependencies:** PAYMENT-001
- **Related API:** GET /employer/fees
- **Related DB:** fees
- **Related tests:** test_match_flow.py
- **Status:** Implemented

### EMPLOYER-003 — Candidates list

- **Actor:** Employer (owner)
- **Purpose:** Rank applicants
- **Preconditions:** Own shift
- **Input:** shift id
- **Output:** CandidateOut[] super-like first, score desc
- **Business rules:** Includes worker stats; PHONE LEAK G1 pre-match — Phase 3 DTO fix
- **Validation:** owner check
- **Errors:** 403 non-owner; 404
- **Acceptance criteria:** Order asserted; Phase 3: no phone pre-match
- **Priority:** P0
- **Dependencies:** SHIFT-001,MATCH-001
- **Related API:** GET /shifts/{id}/candidates
- **Related DB:** matches, users
- **Related tests:** test_match_flow.py
- **Status:** Implemented (G1 High)

### EMPLOYER-004 — Repeat booking / favourites

- **Actor:** Employer
- **Purpose:** Anti-bypass retention
- **Preconditions:** Past attended worker
- **Input:** —
- **Output:** re-invite
- **Business rules:** Planned; not in code
- **Validation:** —
- **Errors:** —
- **Acceptance criteria:** —
- **Priority:** P2
- **Dependencies:** BOOKING-004
- **Related API:** —
- **Related DB:** —
- **Related tests:** —
- **Status:** Planned

### SHIFT-001 — Create shift

- **Actor:** Employer
- **Purpose:** Post dated paid shift
- **Preconditions:** Employer profile
- **Input:** title,category,date,start/end,city,area,lat/lng?,pay_inr,slots,required_skills,language
- **Output:** ShiftOut slots_filled=0
- **Business rules:** Date not past; end>start; categories promoter|usher|event_hospitality|cafe|warehouse|retail|other
- **Validation:** title 3–160; pay 100–100000; slots 1–500; lat/lng bounds
- **Errors:** 403 worker; 400 past/end≤start; 422 bounds
- **Acceptance criteria:** 201; invalid combos rejected
- **Priority:** P0
- **Dependencies:** EMPLOYER-001
- **Related API:** POST /shifts
- **Related DB:** shifts
- **Related tests:** test_shifts.py
- **Status:** Implemented

### SHIFT-002 — Worker feed (scored)

- **Actor:** Worker
- **Purpose:** Discover shifts
- **Preconditions:** Worker profile
- **Input:** category?,area?,lat?,lng?,limit,offset
- **Output:** ShiftOut[] + score 0–100 desc
- **Business rules:** Open, today+, same city if set; score 35/25/20/10/10
- **Validation:** limit 1–200
- **Errors:** 403 employer
- **Acceptance criteria:** Ranked desc; filters work
- **Priority:** P0
- **Dependencies:** SHIFT-001,WORKER-001
- **Related API:** GET /shifts
- **Related DB:** shifts, users
- **Related tests:** test_shifts.py
- **Status:** Implemented

### SHIFT-003 — My shifts

- **Actor:** Employer
- **Purpose:** Manage postings
- **Preconditions:** Employer
- **Input:** —
- **Output:** ShiftOut[] date desc
- **Business rules:** Own only
- **Validation:** role
- **Errors:** 403 worker
- **Acceptance criteria:** Only own shifts
- **Priority:** P0
- **Dependencies:** SHIFT-001
- **Related API:** GET /shifts/mine
- **Related DB:** shifts
- **Related tests:** test_shifts.py
- **Status:** Implemented

### SHIFT-004 — Shift detail

- **Actor:** Authenticated (target)
- **Purpose:** View one shift
- **Preconditions:** —
- **Input:** id
- **Output:** ShiftOut + slots_filled
- **Business rules:** TODAY unauthenticated (G2) — Phase 3 adds auth/public-safe DTO
- **Validation:** —
- **Errors:** 404 RESOURCE_NOT_FOUND
- **Acceptance criteria:** Phase 3: no token→401
- **Priority:** P0
- **Dependencies:** SHIFT-001
- **Related API:** GET /shifts/{id}
- **Related DB:** shifts
- **Related tests:** test_shifts.py
- **Status:** Implemented (G2)

### SHIFT-005 — Patch shift

- **Actor:** Employer owner
- **Purpose:** Fix posting
- **Preconditions:** Own open shift
- **Input:** title,description,pay_inr,slots,required_skills,language
- **Output:** ShiftOut
- **Business rules:** Slots below filled not blocked (known gap)
- **Validation:** pay/slots bounds
- **Errors:** 403 non-owner; 422
- **Acceptance criteria:** Owner patch ok; non-owner 403
- **Priority:** P1
- **Dependencies:** SHIFT-001
- **Related API:** PATCH /shifts/{id}
- **Related DB:** shifts
- **Related tests:** test_shifts.py
- **Status:** Implemented

### SHIFT-006 — Cancel shift

- **Actor:** Employer owner
- **Purpose:** Withdraw posting
- **Preconditions:** Own shift
- **Input:** id
- **Output:** cancelled shift
- **Business rules:** Cancels pending/matched/confirmed/standby matches; notify (NOTIF)
- **Validation:** owner
- **Errors:** 403; 404
- **Acceptance criteria:** Matches cancelled; feed excludes
- **Priority:** P0
- **Dependencies:** SHIFT-001
- **Related API:** POST /shifts/{id}/cancel
- **Related DB:** shifts, matches
- **Related tests:** test_shifts.py
- **Status:** Implemented

### MATCH-001 — Swipe like/pass/super-like

- **Actor:** Worker
- **Purpose:** Apply frictionlessly
- **Preconditions:** Open future shift
- **Input:** action like|pass|super_like
- **Output:** shift_id,action,match_id,match_status
- **Business rules:** Like→pending_employer; pass→withdrawn; re-like reopens same row; super-like ranks first, no guarantee
- **Validation:** enum
- **Errors:** 400 closed/past; 403 employer
- **Acceptance criteria:** Unique (worker,shift) reused
- **Priority:** P0
- **Dependencies:** SHIFT-002
- **Related API:** POST /shifts/{id}/swipe
- **Related DB:** swipes, matches
- **Related tests:** test_match_flow.py
- **Status:** Implemented

### MATCH-002 — Accept / standby

- **Actor:** Employer owner
- **Purpose:** Fill slots
- **Preconditions:** pending_employer match
- **Input:** match id
- **Output:** matched or standby+position
- **Business rules:** Slots hard: free→matched, full→standby; lock+FOR UPDATE+recount; availability conflict blocks 409
- **Validation:** state check
- **Errors:** 400 non-pending; 403; 409 AVAILABILITY_CONFLICT (target code)
- **Acceptance criteria:** Parallel accepts never exceed slots (concurrency test)
- **Priority:** P0
- **Dependencies:** MATCH-001,WORKER-003
- **Related API:** POST /matches/{id}/accept
- **Related DB:** matches
- **Related tests:** test_match_flow/phase2
- **Status:** Implemented (G7 residual)

### MATCH-003 — Reject candidate

- **Actor:** Employer owner
- **Purpose:** Decline
- **Preconditions:** pending/standby
- **Input:** match id
- **Output:** rejected
- **Business rules:** Standby renumber gap G7
- **Validation:** state
- **Errors:** 400 other states
- **Acceptance criteria:** Rejected cannot chat/accept
- **Priority:** P0
- **Dependencies:** MATCH-001
- **Related API:** POST /matches/{id}/reject
- **Related DB:** matches
- **Related tests:** test_match_flow.py
- **Status:** Implemented

### MATCH-004 — Cancel match + promote standby

- **Actor:** Worker or Employer
- **Purpose:** Free a slot
- **Preconditions:** pending/matched/confirmed/standby
- **Input:** match id
- **Output:** cancelled; standby#1→matched
- **Business rules:** Promotion + renumber; notify promoted
- **Validation:** party check
- **Errors:** 400 terminal; 403 outsider
- **Acceptance criteria:** Promotion asserted in tests
- **Priority:** P0
- **Dependencies:** MATCH-002
- **Related API:** POST /matches/{id}/cancel
- **Related DB:** matches
- **Related tests:** test_match_flow.py
- **Status:** Implemented

### MATCH-005 — My matches

- **Actor:** Worker/Employer
- **Purpose:** Track bookings
- **Preconditions:** Authenticated
- **Input:** —
- **Output:** MatchOut[] + shift, counterpart name/photo/business, unread_count
- **Business rules:** Counterpart identity post-match only (target; G1 leak is candidates)
- **Validation:** auth
- **Errors:** 401
- **Acceptance criteria:** Own matches only
- **Priority:** P0
- **Dependencies:** MATCH-001
- **Related API:** GET /matches/mine
- **Related DB:** matches, shifts, messages
- **Related tests:** test_match_flow.py
- **Status:** Implemented

### MATCH-006 — Match expiration

- **Actor:** System
- **Purpose:** Expire stale pending
- **Preconditions:** Scheduler runs expire_stale_matches()
- **Input:** MATCH_EXPIRY_HOURS=48 default
- **Output:** expired matches
- **Business rules:** Pending expires after 48h or shift start; cron NOT in repo — deploy-time
- **Validation:** config
- **Errors:** —
- **Acceptance criteria:** Expired cannot accept (MATCH_EXPIRED target)
- **Priority:** P1
- **Dependencies:** MATCH-001
- **Related API:** — (service)
- **Related DB:** matches.status=expired
- **Related tests:** test_phase2.py
- **Status:** Implemented (scheduler Planned Phase 7)

### MATCH-007 — Compatibility score

- **Actor:** System
- **Purpose:** Rank feed/candidates
- **Preconditions:** Worker+shift
- **Input:** skills,area/coords,pay,language,reliability
- **Output:** 0–100, 1 decimal
- **Business rules:** 35 skills/25 area-distance/20 pay/10 language/10 reliability; neutrals documented
- **Validation:** —
- **Errors:** —
- **Acceptance criteria:** Worked example 97; ordering test
- **Priority:** P0
- **Dependencies:** WORKER-001,SHIFT-001
- **Related API:** GET /shifts, candidates
- **Related DB:** matches.score frozen at swipe
- **Related tests:** test_shifts.py
- **Status:** Implemented

### BOOKING-001 — Reconfirm

- **Actor:** Worker
- **Purpose:** Commit before shift
- **Preconditions:** matched
- **Input:** match id
- **Output:** confirmed + reconfirmed_at
- **Business rules:** Window: 3 days before → shift day
- **Validation:** state+window
- **Errors:** 400 too early/late/wrong state (BOOKING_INVALID_STATE target)
- **Acceptance criteria:** In-window ok; outside 400
- **Priority:** P0
- **Dependencies:** MATCH-002
- **Related API:** POST /matches/{id}/reconfirm
- **Related DB:** matches
- **Related tests:** test_match_flow.py
- **Status:** Implemented

### BOOKING-002 — Availability conflict block

- **Actor:** System
- **Purpose:** No double-booking
- **Preconditions:** Accept attempted
- **Input:** worker windows + confirmed matches
- **Output:** accept or 409
- **Business rules:** Overlapping confirmed shift BLOCKS accept (not warn)
- **Validation:** overlap check in service
- **Errors:** 409 AVAILABILITY_CONFLICT (target)
- **Acceptance criteria:** Overlap→409 clear error
- **Priority:** P0
- **Dependencies:** WORKER-003,MATCH-002
- **Related API:** POST /matches/{id}/accept
- **Related DB:** worker_availability, matches
- **Related tests:** test_phase2.py
- **Status:** Implemented

### BOOKING-003 — Attendance

- **Actor:** Employer owner
- **Purpose:** Settle outcome
- **Preconditions:** matched/confirmed, on/after date
- **Input:** attended bool
- **Output:** attended|no_show
- **Business rules:** attended→fee ₹199 default; no_show→no fee, reliability falls; allowed from matched w/o reconfirm (v1)
- **Validation:** date+state
- **Errors:** 400 before date/wrong state
- **Acceptance criteria:** Exactly one fee (unique match_id)
- **Priority:** P0
- **Dependencies:** MATCH-002
- **Related API:** POST /matches/{id}/attendance
- **Related DB:** matches, fees
- **Related tests:** test_match_flow.py
- **Status:** Implemented

### BOOKING-004 — Ratings

- **Actor:** Worker+Employer
- **Purpose:** Two-way trust
- **Preconditions:** attended
- **Input:** stars 1–5, comment?≤1000
- **Output:** RatingOut
- **Business rules:** Once each side; ratings NOT in score
- **Validation:** stars bounds
- **Errors:** 400 repeat/not attended; 422
- **Acceptance criteria:** Averages on profile
- **Priority:** P1
- **Dependencies:** BOOKING-003
- **Related API:** POST /matches/{id}/rating
- **Related DB:** ratings
- **Related tests:** test_match_flow.py
- **Status:** Implemented

### BOOKING-005 — Reconfirm reminders

- **Actor:** System
- **Purpose:** Reduce no-show
- **Preconditions:** matched, shift tomorrow
- **Input:** scheduler send_reconfirm_reminders()
- **Output:** notification
- **Business rules:** Cron not in repo
- **Validation:** —
- **Errors:** —
- **Acceptance criteria:** Reminder row created (test)
- **Priority:** P1
- **Dependencies:** BOOKING-001,NOTIF-001
- **Related API:** — (service)
- **Related DB:** notifications
- **Related tests:** test_phase2.py
- **Status:** Implemented (scheduler Planned)

### CHAT-001 — Chat history + send (REST)

- **Actor:** Matched pair
- **Purpose:** Coordinate
- **Preconditions:** matched/confirmed/attended
- **Input:** body 1–2000, client_msg_id?
- **Output:** MessageOut 201; list time-order
- **Business rules:** Gate: pending/standby/rejected/cancelled→403; duplicate client_msg_id deduped
- **Validation:** body length
- **Errors:** 403 PERMISSION_DENIED
- **Acceptance criteria:** Outsider/pending 403
- **Priority:** P0
- **Dependencies:** MATCH-002
- **Related API:** GET/POST /matches/{id}/messages
- **Related DB:** messages
- **Related tests:** test_chat.py
- **Status:** Implemented

### CHAT-002 — Chat WebSocket

- **Actor:** Matched pair
- **Purpose:** Real-time
- **Preconditions:** Access token
- **Input:** ws /ws/matches/{id}?token= ; {body}
- **Output:** broadcast {id,match_id,sender_id,body,created_at}
- **Business rules:** Persisted; bad token close 4401; no access 4403; token-in-query G6
- **Validation:** body truncated 2000
- **Errors:** 4401/4403
- **Acceptance criteria:** Peers receive; DB row exists
- **Priority:** P0
- **Dependencies:** CHAT-001
- **Related API:** WS /ws/matches/{id}
- **Related DB:** messages
- **Related tests:** test_chat.py
- **Status:** Implemented (G6)

### CHAT-003 — Read receipts + unread

- **Actor:** Matched pair
- **Purpose:** Know seen state
- **Preconditions:** Messages exist
- **Input:** POST read
- **Output:** read_at set; unread_count per match + GET /chat/unread-count
- **Business rules:** Only counterpart messages marked
- **Validation:** party check
- **Errors:** 403 outsider
- **Acceptance criteria:** Unread decrements
- **Priority:** P1
- **Dependencies:** CHAT-001
- **Related API:** POST /matches/{id}/messages/read; GET /chat/unread-count
- **Related DB:** messages.read_at
- **Related tests:** test_phase2.py
- **Status:** Implemented (UI partial)

### CHAT-004 — Report/block in chat

- **Actor:** Worker/Employer
- **Purpose:** Safety
- **Preconditions:** Chat exists
- **Input:** —
- **Output:** —
- **Business rules:** Planned; disputes (ADMIN-005) are interim path
- **Validation:** —
- **Errors:** —
- **Acceptance criteria:** —
- **Priority:** P1
- **Dependencies:** CHAT-001
- **Related API:** —
- **Related DB:** —
- **Related tests:** —
- **Status:** Planned

### PAYMENT-001 — Fee creation

- **Actor:** System
- **Purpose:** Revenue event
- **Preconditions:** Attendance attended
- **Input:** —
- **Output:** Fee owed ₹149–249 default 199
- **Business rules:** Only on attended; never swipe/match/no-show; config range-validated; future fees only on change
- **Validation:** FEE_PER_FILLED_SHIFT_INR 149–249
- **Errors:** —
- **Acceptance criteria:** Unique match_id prevents double fee
- **Priority:** P0
- **Dependencies:** BOOKING-003
- **Related API:** POST attendance (side effect)
- **Related DB:** fees
- **Related tests:** test_match_flow.py
- **Status:** Implemented

### PAYMENT-002 — Invoice grouping

- **Actor:** Employer
- **Purpose:** Pay owed fees together
- **Preconditions:** Unpaid fees
- **Input:** —
- **Output:** InvoiceOut[] fee_ids, amount
- **Business rules:** Unpaid fees group into invoice; provider razorpay_sandbox
- **Validation:** role
- **Errors:** 403 worker
- **Acceptance criteria:** Amount=sum fees
- **Priority:** P0
- **Dependencies:** PAYMENT-001
- **Related API:** GET /employer/invoices
- **Related DB:** invoices, fees.invoice_id
- **Related tests:** test_phase2.py
- **Status:** Implemented (sandbox)

### PAYMENT-003 — Pay initiate (sandbox)

- **Actor:** Employer
- **Purpose:** Start payment
- **Preconditions:** Invoice unpaid/failed
- **Input:** idempotency_key? (header/body)
- **Output:** order_sandbox_…, amount_paise, currency INR, sandbox=true, key_id
- **Business rules:** Idempotent: same key→same order; NO real money/keys
- **Validation:** key ≤120
- **Errors:** 409 invalid state (target RESOURCE_CONFLICT)
- **Acceptance criteria:** Replay returns same order
- **Priority:** P0
- **Dependencies:** PAYMENT-002
- **Related API:** POST /employer/invoices/{id}/pay/initiate
- **Related DB:** payments, invoices
- **Related tests:** test_phase2.py
- **Status:** Implemented (sandbox)

### PAYMENT-004 — Webhook verify + settle

- **Actor:** Payment provider
- **Purpose:** Confirm payment
- **Preconditions:** Sandbox order
- **Input:** raw body + X-Razorpay-Signature + X-Razorpay-Event-Id
- **Output:** paid/failed transition
- **Business rules:** HMAC-SHA256 over raw body w/ webhook secret; event_id dedupe (webhook_events unique)
- **Validation:** signature verify
- **Errors:** 400 PAYMENT_VERIFICATION_FAILED (target)
- **Acceptance criteria:** captured→invoice+fees paid; failed→retryable; dup ignored
- **Priority:** P0
- **Dependencies:** PAYMENT-003
- **Related API:** POST /payments/webhook/razorpay
- **Related DB:** webhook_events, payments, invoices, fees
- **Related tests:** test_phase2.py
- **Status:** Implemented (sandbox)

### PAYMENT-005 — Refund state machine

- **Actor:** Employer+Admin
- **Purpose:** Reverse payment
- **Preconditions:** Paid invoice
- **Input:** reason
- **Output:** refund_requested→approved→refunded; fees back to owed
- **Business rules:** Admin approve+process separate steps; audit logged
- **Validation:** reason ≤1000
- **Errors:** 400 invalid state
- **Acceptance criteria:** Fees owed again after refund
- **Priority:** P1
- **Dependencies:** PAYMENT-004,ADMIN-001
- **Related API:** POST /employer/invoices/{id}/refund/request; /admin/invoices/{id}/refund/approve|process
- **Related DB:** invoices, fees, audit_logs
- **Related tests:** test_phase2.py
- **Status:** Implemented (sandbox)

### PAYMENT-006 — Real Razorpay + wage non-routing

- **Actor:** Employer
- **Purpose:** Collect real fees
- **Preconditions:** Business onboarding (Ajju)
- **Input:** real keys via env
- **Output:** live payments
- **Business rules:** Wages NEVER routed v1 (employer→worker direct UPI/cash); same adapter interface
- **Validation:** —
- **Errors:** —
- **Acceptance criteria:** —
- **Priority:** P1
- **Dependencies:** PAYMENT-004
- **Related API:** same endpoints
- **Related DB:** same
- **Related tests:** —
- **Status:** Planned Phase 7

### ADMIN-001 — Admin role + metrics

- **Actor:** Admin
- **Purpose:** Operate marketplace
- **Preconditions:** Seeded admin (ADMIN_PHONE or fictional dev)
- **Input:** —
- **Output:** users, active workers/employers, shifts, applications, conversion, cancellation/completion, fee revenue total/paid/pending
- **Business rules:** All live from DB; admin cannot self-register
- **Validation:** admin role
- **Errors:** 403 non-admin
- **Acceptance criteria:** Seeded metrics match DB (smoke verified)
- **Priority:** P0
- **Dependencies:** AUTH-002
- **Related API:** GET /admin/metrics
- **Related DB:** all tables (aggregates)
- **Related tests:** test_phase2.py
- **Status:** Implemented (UI Planned Phase 4)

### ADMIN-002 — User management

- **Actor:** Admin
- **Purpose:** Suspend abuse
- **Preconditions:** Admin
- **Input:** role?,search?; suspend/unsuspend
- **Output:** AdminUserOut[] incl is_seed, created_at
- **Business rules:** Suspended: token/refresh/OTP login blocked
- **Validation:** admin
- **Errors:** 403; 404
- **Acceptance criteria:** Suspend→login blocked
- **Priority:** P0
- **Dependencies:** ADMIN-001
- **Related API:** GET /admin/users; POST /admin/users/{id}/suspend|unsuspend
- **Related DB:** users.is_suspended
- **Related tests:** test_phase2.py
- **Status:** Implemented (UI Planned)

### ADMIN-003 — Employer verification

- **Actor:** Admin
- **Purpose:** Trust badge
- **Preconditions:** Admin
- **Input:** employer id
- **Output:** is_verified=true
- **Business rules:** Badge on ShiftOut employer_is_verified
- **Validation:** admin
- **Errors:** 403;404
- **Acceptance criteria:** Badge appears in feed
- **Priority:** P1
- **Dependencies:** ADMIN-001
- **Related API:** POST /admin/employers/{id}/verify
- **Related DB:** users.is_verified
- **Related tests:** test_phase2.py
- **Status:** Implemented (UI Planned)

### ADMIN-004 — Shift moderation

- **Actor:** Admin
- **Purpose:** Remove bad shifts
- **Preconditions:** Admin
- **Input:** action hide|unhide|cancel, reason?
- **Output:** shift status
- **Business rules:** hidden = out of feed, data retained
- **Validation:** pattern enum
- **Errors:** 422 bad action
- **Acceptance criteria:** Hidden excluded from feed
- **Priority:** P0
- **Dependencies:** ADMIN-001,SHIFT-001
- **Related API:** GET /admin/shifts; POST /admin/shifts/{id}/moderate
- **Related DB:** shifts.status
- **Related tests:** test_phase2.py
- **Status:** Implemented (UI Planned)

### ADMIN-005 — Disputes

- **Actor:** User+Admin
- **Purpose:** Resolve conflicts
- **Preconditions:** Authenticated reporter
- **Input:** match_id?,shift_id?,subject 3–160,description≤2000
- **Output:** DisputeOut open→resolved/rejected + resolution
- **Business rules:** Admin resolve notifies reporter
- **Validation:** length bounds
- **Errors:** 403 non-admin resolve; 404
- **Acceptance criteria:** Lifecycle test
- **Priority:** P0
- **Dependencies:** AUTH-002
- **Related API:** POST /disputes; GET /admin/disputes; POST /admin/disputes/{id}/resolve
- **Related DB:** disputes
- **Related tests:** test_phase2.py
- **Status:** Implemented (UI Planned)

### ADMIN-006 — Audit log

- **Actor:** Admin
- **Purpose:** Accountability
- **Preconditions:** Any admin action
- **Input:** —
- **Output:** AuditLogOut[] action,target_type/id,details
- **Business rules:** Append-only, never deleted
- **Validation:** admin
- **Errors:** 403
- **Acceptance criteria:** Every admin mutation writes row
- **Priority:** P0
- **Dependencies:** ADMIN-001
- **Related API:** GET /admin/audit-logs
- **Related DB:** audit_logs
- **Related tests:** test_phase2.py
- **Status:** Implemented (UI Planned)

### NOTIF-001 — In-app notifications

- **Actor:** Worker/Employer
- **Purpose:** Event awareness
- **Preconditions:** Trigger event
- **Input:** —
- **Output:** NotificationOut[] type,title,body,data,read_at
- **Business rules:** Triggers: new candidate, match accepted, standby promoted, attendance, fee created, dispute resolved, reconfirm reminder; no phone in payload
- **Validation:** auth
- **Errors:** 401
- **Acceptance criteria:** Rows created on triggers (tests)
- **Priority:** P0
- **Dependencies:** MATCH-002
- **Related API:** GET /notifications
- **Related DB:** notifications
- **Related tests:** test_phase2.py
- **Status:** Implemented (UI Planned Phase 4)

### NOTIF-002 — Unread + mark read

- **Actor:** User
- **Purpose:** Triage
- **Preconditions:** Notifications exist
- **Input:** id / read-all
- **Output:** unread count
- **Business rules:** Own only
- **Validation:** owner
- **Errors:** 404 other user notif
- **Acceptance criteria:** Count decrements
- **Priority:** P1
- **Dependencies:** NOTIF-001
- **Related API:** GET /notifications/unread-count; POST /notifications/{id}/read; POST /notifications/read-all
- **Related DB:** notifications.read_at
- **Related tests:** test_phase2.py
- **Status:** Implemented (UI Planned)

### NOTIF-003 — Notification preferences

- **Actor:** User
- **Purpose:** Opt-out control
- **Preconditions:** Authenticated
- **Input:** push_enabled,new_candidate,match_updates,reminders,fee_alerts,dispute_alerts
- **Output:** NotificationPrefsOut
- **Business rules:** Defaults all true; one row/user PK
- **Validation:** bool
- **Errors:** 422
- **Acceptance criteria:** PATCH persists
- **Priority:** P1
- **Dependencies:** NOTIF-001
- **Related API:** GET/PATCH /notifications/preferences
- **Related DB:** notification_preferences
- **Related tests:** test_phase2.py
- **Status:** Implemented (UI Planned)

### NOTIF-004 — Push delivery (FCM)

- **Actor:** User
- **Purpose:** Reach closed app
- **Preconditions:** Device token (future)
- **Input:** —
- **Output:** push
- **Business rules:** TODAY: FCM stub logs only, no key, no device-token table
- **Validation:** —
- **Errors:** —
- **Acceptance criteria:** Real push NOT claimed
- **Priority:** P1
- **Dependencies:** NOTIF-001
- **Related API:** — (app/push.py stub)
- **Related DB:** — (table Planned)
- **Related tests:** —
- **Status:** Partial (stub)
