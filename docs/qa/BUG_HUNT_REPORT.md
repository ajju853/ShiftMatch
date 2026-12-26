# ShiftMatch — Aggressive Bug Hunt Report (2026-12-26)

Hostile QA + pentester pass beyond Phase 11 (412→437 backend) / Phase 12
security suites. Method: code-read every router/service/store, then wrote
regression tests encoding correct behaviour **first** — all 25 backend probes
failed pre-fix (BH-03 hung: WS accepted a logged-out token), then fixed.
Regression suites: `backend/tests/test_bughunt.py` (26 tests),
`__tests__/bughunt.test.ts` (6 tests). Evidence: `docs/evidence/bug-hunt.md`.

## Counts

| Severity | Found | Fixed | Remaining (Partial) |
|---|---|---|---|
| Critical | 1 | 1 | 0 |
| High | 8 | 8 | 0 |
| Medium | 14 | 11 | 3 |
| Low | 21 | 18 | 3 |
| **Total** | **44** | **38** | **6** |

## Fixed

| ID | Sev | Bug (repro → root cause → fix) |
|---|---|---|
| BH-01 | **Critical** | **Every new signup broken.** App verifies OTP → role screen → re-verifies same code; backend consumed OTP on the role-less attempt → second verify 400. Fix: role-missing/invalid-admin attempts don't consume; success/suspended/deleted do. Test `test_bh01`. |
| BH-02 | High | Deleted employer's open/paused shifts stayed in worker feed + swipeable. Fix: cancel them on account deletion. |
| BH-03 | High | Chat WS accepted logged-out access token (denylist checked by REST only, not WS). Fix: WS checks `RevokedAccessToken`. |
| BH-04 | High | Capacity overshoot: accept/bulk/promote counted matched+confirmed but not attended → after attendance, another worker accepted into the same slot. Fix: attended counts everywhere. |
| BH-05 | High | Attendance before shift start (same day 00:01 for 18:00 shift) created employer fee for work not done. Fix: attendance opens at IST start. |
| BH-11 | High | Re-initiating a pending invoice minted a second payable order (double-charge). Fix: return existing pending order. |
| BH-24 | High | Refund paid back taxable amount only (GST kept) and resurrected waived/held fees to owed. Fix: refund payable total; only paid fees → owed. |
| BH-32 | High | FE WS reconnect reused captured token (expired after 30 min → infinite 4401 loop), treated server error frames as messages. Fix: fresh token per reconnect, terminal close codes stop, frame guard (`src/utils/chatFrame.ts`). |
| BH-34 | High | FE: network blip during token refresh cleared tokens + forced logout. Fix: only 401/403 refresh response ends session. |
| BH-06 | Medium | Passed/applied shifts reappeared in feed on refresh (pass not sticky). Fix: feed excludes swiped shifts. |
| BH-07 | Medium | Create today-shift already ended (born invisible) / date 10 years out. Fix: ended-today 400, cap 365 days (create+patch). |
| BH-10 | Medium | Payment idempotency key global across employers (409-block + probing). Fix: scoped per employer. |
| BH-13 | Medium | Attendance contest re-openable after admin resolution → fee re-held in loop. Fix: one contest per match, ever. |
| BH-14 | Medium | Standby matches never expired; reconfirm reminders sent after shift end and miscounted pref-off skips as sent. Fix all three. |
| BH-15 | Medium | Chat unread badge counted cancelled/no-show matches — badge could never clear. Fix: count only openable chats. |
| BH-17 | Medium | Admin: unhide past shift, cancel after attendance, re-suspend bumped token_version, verify/suspend deleted users. Fix: guards + idempotent suspend. |
| BH-29 | Medium | REST-sent chat messages never pushed to WS peers (counterpart saw nothing until reopen). Fix: broadcast onto peer loops. |
| BH-33 | Medium | FE chat retry generated new `client_msg_id` (duplicates), WS reconcile silently dropped unconfirmed pending, history fetch wiped live messages, closed WS never reconnected on reopen. Fix all four. |
| BH-37 | Medium | FE contract missing GST fields; Billing showed taxable `amount_inr` as payable. Fix: types + total/GST breakup display. |
| BH-38 | Medium | Photo stripper kept JPEG COM/APP13 payloads; magic-only check accepted truncated PNG/JPEG/WebP. Fix: drop all APPn except APP0 + COM; structural completeness required. |
| BH-08 | Low | ShiftPatch/ProfilePatch blank strings (`title="   "`), junk/duplicate skills. Fix: non-blank validators, trim+dedupe lists, blank→null optionals. |
| BH-09 | Low | GST banker's rounding: ₹225 fee → GST ₹40 instead of ₹41. Fix: Decimal ROUND_HALF_UP. |
| BH-12 | Low | Zero-payable invoice initiate → 500 on payments CHECK constraint. Fix: 400 nothing payable. |
| BH-16 | Low | Dispute/report accepted mismatched match_id+shift_id pair. Fix: 422 consistency check. |
| BH-18 | Low | Availability overlapping/duplicate windows + past dates accepted. Fix: validation. (Availability still unused in scoring — BH-40.) |
| BH-19 | Low | Signed webhook with non-string order_id/id → 500 in SQL. Fix: 400 shape check. |
| BH-20 | Low | Corrupt platform-config DB row (fee=99999) escaped approved 149–249 range. Fix: clamp on read. |
| BH-21 | Low | Swipe "pass" on matched booking silently no-opped (worker believed withdrawn). Fix: 409, cancel instead. |
| BH-22 | Low | Phone regex `\d` matched Devanagari digits; control/bidi chars in names reached notifications. Fix: ASCII digits, control-char rejection. |
| BH-23 | Low | Empty `client_msg_id=""` deduped distinct messages via unique constraint. Fix: blank→null. |
| BH-25 | Low | Seed hijacked a real account using a seed phone. Fix: refuse non-seed collision. |
| BH-26 | Low | Check-in at 00:01 for 18:00 shift. Fix: window opens 2h before start. |
| BH-27 | Low | Standby-skip notification re-sent on every promotion attempt. Fix: dedupe per match. |
| BH-28 | Low | Message pagination order by created_at only (ties unstable). Fix: id tiebreak. (Other lists: BH-44.) |
| BH-30 | Low | DPDP export omitted ratings received / reports against / blocks. Fix: added. |
| BH-31 | Low | Seed standby positions all `1`. Fix: renumber dense per shift. |
| BH-35 | Low | FE shift form accepted fractional pay/slots (backend 422), overlong city/description. Fix: integer + length validation. |
| BH-36 | Low | FE `formatINR(NaN)` → "₹NaN", month-13 → "undefined", emoji initials split surrogates, earnings sort unstable. Fix all. |

## Remaining — Partial (honest, not fixed)

| ID | Sev | Issue | Why not fixed now |
|---|---|---|---|
| BH-39 | Medium | Discover feed hard-caps at 50, no pagination/load-more; shifts beyond 50 unreachable. | Needs UX + offset wiring decision; backend already supports limit/offset. |
| BH-40 | Medium | Worker availability is stored but never used in scoring/conflict/feed. | Product decision: how availability should rank/filter. |
| BH-43 | Medium | 3MB body cap checks Content-Length only; chunked bodies bypass it. | Needs streaming ASGI guard + tests; photo endpoint already bounded-reads. |
| BH-41 | Low | Changing `attendance_contest_hours` config retroactively moves deadlines for already-marked attendance. | Needs deadline snapshot column + migration. |
| BH-42 | Low | Re-like after rejection re-notifies employer each cycle (no cooldown). | Product policy call (cooldown length). |
| BH-44 | Low | Other list endpoints order by created_at without id tiebreak (pagination dup/skip on ties). | Mechanical; do with BH-39 pagination work. |

## Checked and found OK (sample)

RBAC/ownership on every router, phone pre-match leak, search LIKE escaping,
slots/pay bounds, OTP attempt limits, refresh rotation reuse family-revoke,
webhook HMAC + amount verify + terminal guard, bulk-accept atomicity,
standby renumbering, IST helpers, GSTIN validation, block pair exclusions,
device-token transfer, error envelope (no stack leaks).
