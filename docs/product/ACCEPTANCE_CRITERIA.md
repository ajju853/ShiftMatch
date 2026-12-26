# ShiftMatch — Acceptance Criteria

Date: 2026-12-26 · Given/When/Then for core + launch. A criterion passes only with
executed test evidence (real counts), API contract validation on actual responses
(required fields, no internal/sensitive leakage, types/enums, error shape/codes),
and regression green. FR-level criteria in repo FUNCTIONAL_REQUIREMENTS.md remain
authoritative per ID; this doc adds cross-cutting launch gates.

## Auth & roles (AUTH-001..006)
- Given valid +91 mobile, OTP request succeeds; 4th request/10 min → 429; dev OTP never in prod.
- Given correct OTP + role (new user), tokens issued; wrong OTP counted, 5 attempts → 429;
  existing role immutable; admin cannot self-register; suspended/deleted cannot log in/refresh.
- Given refresh rotation, predecessor reuse → 401. Logout revokes server-side.
- Given worker token, employer-only routes → 403 (and vice versa); non-owner → 403; admin-only → 403.
- Given deletion, PII anonymised, future matches cancelled, tokens revoked, photo deleted,
  fee/audit retained anonymised, login impossible; web deletion page exists.

## Profiles, availability, trust (WORKER/EMPLOYER)
- Profile PATCH round-trips role-allowed fields only; arbitrary photo_url rejected;
  photo type/size/magic-byte validated, EXIF stripped, thumbnail served.
- Availability PUT/GET round-trips; feed/accept/promotion actually use it (GAP-018).
- No worker charge endpoint/path exists (code grep + review) — WORKER-005.
- Candidate list contains no phone pre-match; exact venue only post-accept (GAP-037).
- Unverified employer limits + badge enforced; verification audited (GAP-011).

## Shifts & matching (SHIFT/MATCH/BOOKING)
- Create rejects past date, end≤start (except overnight rule when GAP-018 lands), out-of-bounds pay/slots.
- Feed: open, today+ IST, same-city, scored desc, filters work, full/started/conflicting excluded.
- Patch revalidates create rules; slots ≥ filled; pay/date/time/area change after match
  blocked or re-acceptance + notify; cancelled/hidden/past immutable (GAP-002).
- Swipe like → pending; pass withdraws pending/standby; re-like reopens same row; unique (worker,shift).
- Parallel accepts never exceed slots (concurrency test); overflow → standby dense 1..n.
- Accept/promotion guard shift open/future, party not suspended/deleted/blocked,
  no overlapping matched/confirmed shift (409), availability policy applied (GAP-003).
- Cancel requires reason, notifies counterpart+standby, promotes eligible standby
  (skips conflicted with notification), records late flag inside cutoff (GAP-005).
- Reconfirm only in window; reminders sent by running scheduler, deduped (GAP-007).
- Attendance on/after date from matched/confirmed; attended → exactly one fee;
  no-show → no fee; worker notified with contest window; dispute holds fee (GAP-006).
- Ratings once per side after attended; averages/stats correct; no-history → null/neutral.

## Chat, safety, notifications (CHAT/NOTIF)
- Chat only matched/confirmed/attended; outsider/pending/standby/rejected/cancelled → 403;
  duplicate client_msg_id deduped; WS bad token 4401, no access 4403; receipts/unread correct.
- Report/block: block closes chat, hides future matches both ways, blocked pair never
  re-matched, admin queue receives context, favourite does not override (GAP-010).
- Notifications created on triggers, no phone in payload; preferences honoured;
  push only after commit via outbox, retries/dead-letter recorded (GAP-008).

## Money (PAYMENT)
- Fee ₹149–249 config-validated, only on attended, unique per match, future-only on change.
- Invoice amount = sum of owed fees; frozen once order created; GET never mutates;
  held/waived fees excluded; GST tax invoice sequential, PDF, credit notes (GAP-021).
- Pay initiate idempotent (same key → same order; same key+different body → 409).
- Webhook: HMAC verified; amount/currency/order mismatch quarantined + admin alert;
  duplicate event ignored; failed-after-paid and captured-after-refund cannot mutate
  terminal states (GAP-004).
- Refund: partial per fee, waive-vs-rebill explicit, credit note, timeline visible,
  reject with reason + notification (GAP-022). Overdue hold triggers/releases (GAP-040).

## Admin, data, platform (ADMIN + P1)
- Metrics date-ranged, sliced, seed excluded, CSV ties to ledger (GAP-024).
- Every admin mutation writes audit row; dispute resolution executes money/state change.
- Export-my-data complete; purges run on schedule; consent version stored (GAP-033).
- /api/v1 contract tests green; min-app-version/force-upgrade works (GAP-027).
- Flags kill signups/posting/payments/push without deploy; city gating enforced (GAP-028).
- Health fails when DB down; forced 500 alerted; request IDs in logs/errors; no OTP/PII in prod logs.
- Backup restore executed on clean instance with row-count verification, dated evidence (GAP-035).
- Accessibility: labels/roles, ≥44dp, dynamic type, like/pass buttons; HI/MR worker journey
  complete with fallback (GAP-031/032).

## Launch gate (all required)
P0 criteria green · P1 launch blockers closed or Ajju-accepted risk recorded · legal/CA
checklist signed off by qualified reviewers · real integrations tested without real-money
surprises · Android build evidence or documented blocker (never faked) · rollback/restore
drill done · status docs synced to code (GAP-042).
