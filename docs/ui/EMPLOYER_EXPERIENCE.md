# ShiftMatch — Employer Experience (Phase 8)

Desktop-first (dark navy sidebar, KPI density), fully usable on mobile
(bottom nav Dashboard/Shifts/Messages/Billing/Profile).

## Journey
1. **Registration** — OTP, role Employer, onboarding business name/type →
   location; verification status banners until admin verifies.
2. **Dashboard** — real KPIs (active shifts, pending applicants, confirmed
   workers + attendance rate, fee owed/held), quick actions, upcoming
   shifts, applications-last-7-days chart (real data), activity feed.
   No invented trend deltas.
3. **Create shift wizard** — 4 steps (kaam → kab/kahan → pay/skills →
   review), per-step validation mirroring backend bounds, date/time
   pickers on web. Edit with guarded-change warnings; duplicate in one tap.
4. **Shifts** — active/past/cancelled tabs, search, manage/duplicate.
5. **Shift manage** — applicants (public profile only, no phone pre-match),
   accept (standby-aware: slots full → standby + position), reject,
   matched workers with phone + chat, attendance marking with fee
   consequence confirm, contest awareness, edit/duplicate/cancel-with-reason.
6. **Applicants** — per-shift review, compare up to 3 workers side-by-side
   (score, rating, show-up, shifts, skills, languages, area).
7. **Schedule** — roster grouped by date, bulk attendance (sequential real
   calls, partial-failure honest), no-show, contest deadlines.
8. **Messages** — chat with matched workers, unread, receipts, reconnect.
9. **Billing** — fee ledger owed/held/paid/waived, invoices, sandbox pay
   (labelled test mode, idempotency-key reuse prevents duplicate orders),
   refund request. Copy: fee sirf attendance-confirmed filled shift par;
   worker ko paisa tum seedha dete ho.
10. **Profile/Settings** — business profile, verification status,
    notification preferences, help/disputes, privacy, deletion, logout.

## Planned (backend dependency, never faked)
Pause shift, GST invoice documents, bulk accept, team roles, date-range
hiring analytics export. See UI_IMPLEMENTATION_REPORT.md.
