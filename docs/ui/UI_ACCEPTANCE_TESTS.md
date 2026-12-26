# ShiftMatch — UI Acceptance Tests

> Testable criteria per screen group. Each: Given/When/Then, verifiable against real
> backend (seed data) on web + Android. Status: tests for Implemented screens are
> regression; Planned screens gate Phase 8. No test here has been run by this spec —
> results belong in `TEST_RESULTS.md` when executed.

## 1. Auth (SCR-001/002/003/026/043)
- UAT-AUTH-01: Invalid phone (9 digits / starts 5) → inline error, no API call.
- UAT-AUTH-02: Valid phone → OTP screen, resend disabled during cooldown.
- UAT-AUTH-03: Double-tap Send OTP → one request, button spinner+disabled.
- UAT-AUTH-04: Wrong OTP → error copy, boxes retained, attempts messaging; 429 → wait copy.
- UAT-AUTH-05: Paste 6-digit code → fills all boxes, auto-submits or enables verify.
- UAT-AUTH-06: Returning worker OTP → Discover directly, no role question.
- UAT-AUTH-07: `dev_otp` never rendered in production build.
- UAT-AUTH-08: New user role pick warns permanence; worker pick → worker shell only.
- UAT-AUTH-09: Cold start with valid token → shell without login flash; expired → refresh → shell; revoked → login + session copy.
- UAT-AUTH-10: Suspended user login → SCR-026 with support path, no shell access.
- UAT-AUTH-11: Worker deep-linking employer/admin route → Forbidden state, API 403.

## 2. Worker (SCR-004…008/010/011/027/028/044)
- UAT-WRK-01: Feed shows only open, today+, own-city shifts, score-desc order.
- UAT-WRK-02: Card shows match % band, area, spots left, pay en-IN, IST date/time, ≤3 skills + "+n".
- UAT-WRK-03: Like → pending in Matches; Pass → card gone, no match; Super-like flagged to employer ranking.
- UAT-WRK-04: Empty feed → empty state + widen/refresh CTA, never blank.
- UAT-WRK-05: Feed error/offline → error state + retry recovers.
- UAT-WRK-06: Match modal fires only on employer acceptance state, copy doesn't promise match on like; CTA opens chat/matches.
- UAT-WRK-07: Shift detail 404 (hidden/cancelled) → friendly not-found, back works.
- UAT-WRK-08: Category/area filters server-side; count matches X-Total-Count; clear-all restores.
- UAT-WRK-09: Matches segments correct counts; standby shows position; phone hidden pending/standby, visible matched+.
- UAT-WRK-10: Reconfirm inside window succeeds; outside window action hidden/disabled with reason.
- UAT-WRK-11: Cancel match confirm dialog names consequences; confirm → status cancelled, slot frees.
- UAT-WRK-12: Rating only after attended; stars labelled; duplicate rating blocked.
- UAT-WRK-13: Pull-to-refresh + refetch-on-focus update statuses.
- UAT-WRK-14: Availability add/remove/save; end≤start inline error; >50 windows blocked with copy; replace-all warned.
- UAT-WRK-15: Earnings (when built) labelled direct-pay estimate, sums match attended matches.
- UAT-WRK-16: Employer profile shows verified badge correctly; no phone pre-match anywhere in UI or payload.

## 3. Employer (SCR-012/013/023/027)
- UAT-EMP-01: My Shifts list with slots filled/total, pending counts, status labels (not color-only).
- UAT-EMP-02: Candidates ranked super-like→score; payload+UI contain no phone/expected rate (contract assert).
- UAT-EMP-03: Accept with free slot → matched, chat+phone unlock both sides; accept full → standby+position, phone stays hidden.
- UAT-EMP-04: Reject confirm → rejected, worker sees status, no chat.
- UAT-EMP-05: Candidate sheet fields = WorkerPublicOut only.
- UAT-EMP-06: Attendance before shift day unavailable; attended confirm states ₹199 fee; fee appears once in ledger; no-show → no fee.
- UAT-EMP-07: Cancel shift confirm lists affected matches; all pending/matched cancelled, workers notified.
- UAT-EMP-08: Other employer's shift/candidates/invoice → 403/404 UI, no data leak.
- UAT-EMP-09: Create shift validation mirrors server bounds inline (title/pay/slots/date/end>start).
- UAT-EMP-10: Date/time pickers produce valid values; past date blocked.
- UAT-EMP-11: Edit shift offers only patchable fields; save reflects server response.
- UAT-EMP-12: Duplicate submit post-shift → one shift created.
- UAT-EMP-13: Verification status accurate; unverified copy explains process.

## 4. Chat / notifications / disputes / profile
- UAT-CHAT-01: Chat locked pending/standby with explainer; unlocks matched.
- UAT-CHAT-02: Send optimistic → delivered; offline send → failed + retry, no duplicate (client_msg_id).
- UAT-CHAT-03: Read receipts update; unread badges (tab + per-match) accurate.
- UAT-CHAT-04: 2000-char limit enforced with counter; empty send disabled.
- UAT-CHAT-05: WS disconnect → reconnect banner, history intact, no duplicate messages.
- UAT-CHAT-06: Third party/admin cannot open thread (403 UI).
- UAT-NOT-01: Bell badge = unread-count; list paginates 20; mark read/all updates badge.
- UAT-NOT-02: Notification tap deep-links to correct match/shift/dispute/invoice.
- UAT-NOT-03: Empty notifications state; data payload contains ids only (no phone).
- UAT-NOT-04: Preference toggles persist via API; copy doesn't promise push while stub.
- UAT-DIS-01: Create dispute from match prefilled; subject/description bounds inline.
- UAT-DIS-02: My disputes show status + resolution when resolved.
- UAT-DIS-03: Other party receives existence/outcome notice (when backend lands).
- UAT-PRO-01: Profile edit role-fields only; cross-role fields absent from UI.
- UAT-PRO-02: Photo upload jpg/png/webp ≤2MB; oversize/wrong type inline error; preview + fallback initials.
- UAT-PRO-03: Expected rate bounds; stats (rating/show-up/completed) match API.
- UAT-PRO-04: Logout confirm → tokens revoked, back to login, back-button doesn't re-enter shell.
- UAT-PRO-05: Settings hub links all resolve, no dead rows.
- UAT-PRO-06: Deletion type-to-confirm, consequences listed, post-delete login = new user, counterpart matches cancelled.
- UAT-REV-01/02: See UAT-WRK-12; employer rating worker symmetric.
- UAT-ONB-01…03: Onboarding skippable, resumable, save-per-step, score nudge copy honest.
- UAT-SUP-01…03: Help FAQs accurate; privacy/terms reachable pre-login; report/block blocked until API (no fake UI).

## 5. Payments (SCR-014/015)
- UAT-PAY-01: Fees totals = sum rows; rows show shift/worker names, status labels.
- UAT-PAY-02: Invoice breakdown sums to amount; sandbox labelled.
- UAT-PAY-03: Pay double-tap/retry same idempotency key → one order.
- UAT-PAY-04: Paid invoice cannot re-pay; refund request only on paid, reason required.
- UAT-PAY-05: Refund status progression visible; worker sees no fee/invoice anywhere.

## 6. Admin & roles (SCR-030…042)
- UAT-ADM-01: Dashboard KPIs equal API metrics; queues link to filtered lists; stale timestamp shown.
- UAT-ADM-02: Users search/filter/paginate 25; total = X-Total-Count.
- UAT-ADM-03: Suspend requires reason, confirm, audit row, user blocked next request; unsuspend restores.
- UAT-ADM-04: Admin cannot suspend admin; self-scope change impossible.
- UAT-ADM-05: Verify employer → badge appears worker-side; audit row.
- UAT-ADM-06: Hide shift → gone from feed, detail 404 worker, unhide restores; reason audited.
- UAT-ADM-07: Resolve dispute → reporter sees resolution; double-resolve blocked.
- UAT-ADM-08: Refund approve→process two confirms; states enforce order; audit rows.
- UAT-ADM-09: Audit log read-only, phone masked, filters work (when API lands).
- UAT-ADM-10: Reports numbers trace to metrics; no invented data; export audited (when built).
- UAT-ADM-11: Scope assignment PA-only (blocked on backend).
- UAT-ROLE-01: Support: masked phone, no rate/fees/audit-full/export; suspend absent, unsuspend present; API 403 on direct calls.
- UAT-ROLE-02: Finance: invoices/refunds only; no suspend/verify/moderate/dispute-resolve; maker-checker enforced.
- UAT-ROLE-03: Security: suspend/moderate/audit full; no refund amounts, no rate, no verify.

## 7. Visibility contract tests (backend + UI payload assertions)
- UAT-VIS-01: Candidate payload keys exactly WorkerPublicOut set (no phone/rate).
- UAT-VIS-02: MatchOut counterpart_phone null for pending/standby/rejected/withdrawn/cancelled/expired; present matched/confirmed/attended/no_show.
- UAT-VIS-03: Feed payload lat/lng area-level pre-match (after R3).
- UAT-VIS-04: Admin SUP/FIN payloads contain no full phone/rate keys (after scopes).
- UAT-VIS-05: Notification/audit JSON contains no phone/chat content.
- UAT-VIS-06: Every list endpoint paginated with cap + X-Total-Count (incl. fees/invoices after R5).

## 8. Accessibility & responsive
- UAT-A11Y-01: TalkBack worker+employer happy paths completable; all controls labelled.
- UAT-A11Y-02: Keyboard-only web: login, post shift, admin table+dialog; visible focus; Esc works.
- UAT-A11Y-03: Contrast script passes token pairs in ACCESSIBILITY_AUDIT §2 fixes.
- UAT-A11Y-04: Targets ≥44; text ≥12; 200% scaling no clipping on core screens.
- UAT-A11Y-05: Reduced motion disables deck physics/pulse; buttons fully operate deck.
- UAT-A11Y-06: Status never color-only; form errors inline + announced + focus-managed.
- UAT-RESP-01: 320/360/412 Android + 768/1024/1440 web layouts per spec; resize/rotate preserves state.
- UAT-RESP-02: Admin table→cards <768; chat two-pane ≥1024; deck+detail ≥1024.

## 9. Design validation / edge data (Master Spec §10)
- UAT-EDGE-01: 120-char name, 160-char title/business render without overlap (wrap/ellipsis+detail).
- UAT-EDGE-02: Missing photo/name/description/skills → fallbacks, no blank/broken UI.
- UAT-EDGE-03: 500 candidates / 200 feed items paginate + scroll smooth (virtualised).
- UAT-EDGE-04: Pay ₹100 and ₹1,00,000 grouping; slots 1/500; fee totals large.
- UAT-EDGE-05: Slow 3G: skeletons, no layout jump, actions disabled appropriately.
- UAT-EDGE-06: Broken photo URL → initials fallback.
- UAT-EDGE-07: Shift date today/past, end≤start, overnight copy; IST label, no UTC date shift on non-IST device timezone.
- UAT-EDGE-08: Long Hinglish strings + Devanagari names render, no fixed-height clipping.
