# ShiftMatch — Feature Priority Matrix

Date: 2026-12-26 · Priority: P0 core correctness/security · P1 commercial launch ·
P2 post-launch · P3 future/not now (per gap analysis). Value/effort are judgement
labels [Hypothesis], effort = solo-dev days S≤2, M 3–7, L>7 from gap analysis.

| Item | FR/GAP | Priority | User value | Business value | Effort | Depends on |
|---|---|---|---|---|---|---|
| IST timezone correctness | GAP-001 | P0 | High | High | S | — |
| Shift patch integrity + notify | SHIFT-005/GAP-002 | P0 | High | High | S–M | GAP-005 |
| Accept/promotion guards, dense standby | MATCH-002/004, GAP-003 | P0 | High | High | M | GAP-001 |
| Webhook amount/state, invoice freeze | PAYMENT-004/GAP-004 | P0* | Med | High | S–M | GAP-034 (*before real money) |
| Cancellation reason/notify/late flag | GAP-005 | P0 | High | High | M | GAP-007/008 delivery |
| Attendance contest, fee hold/waive | BOOKING-003/GAP-006 | P0 | High | High | M | GAP-023 |
| Scheduler (expiry/reminders/purges) | MATCH-006, BOOKING-005, GAP-007 | P1 | High | High | S | GAP-001 |
| Outbox + push delivery | NOTIF-004/GAP-008 | P1 | High | High | M | GAP-034 FCM |
| Idempotency keys | GAP-009 | P1 | Med | Med | S–M | — |
| Report/block | CHAT-004/GAP-010 | P1 | High | High | M | Admin queue |
| Employer verification gating | ADMIN-003/GAP-011 | P1 | High | High | M | Ajju policy |
| Fraud risk queue (rules) | GAP-012 | P1 | Med | High | M | — |
| Feed filters + SQL pre-filter | SHIFT-002/GAP-013 | P1 | High | Med | M | GAP-001 |
| Clone/template shifts | GAP-015 | P1 | High | High | S–M | GAP-009 |
| Bulk accept/attendance/invite | GAP-016 | P1 | High | High | M | GAP-019 invite |
| Timed standby promotion | GAP-017 | P1 | High | High | M | GAP-003/007/008 |
| Availability used + overnight | WORKER-003/GAP-018 | P1 | High | Med | M | — |
| Favourites/repeat booking | EMPLOYER-004/GAP-019 | P1 | High | High | M | — |
| GST invoice/PDF/reconciliation | GAP-021 | P1 | Med | High | M–L | CA/GST decision |
| Refund partial/credit note | PAYMENT-005/GAP-022 | P1 | Med | High | M | GAP-021 |
| Typed disputes + fee hold | ADMIN-005/GAP-023 | P1 | High | High | M | GAP-006 |
| Funnel analytics/CSV | ADMIN-001/GAP-024 | P1 light | Low | High | M | — |
| Object storage/EXIF | WORKER-002/GAP-026 | P1 | Med | Med | M | — |
| /api/v1 + force upgrade | GAP-027 | P1 | Low | High | S–M | Before Play |
| Feature flags/city gating | GAP-028 | P1 | Low | High | S | — |
| Observability/alerts | GAP-029 | P1 | Low | High | S–M | — |
| Accessibility basics | GAP-031 | P1 | High | Med | M | Phase 8 UI |
| Hindi/Marathi worker UI | GAP-032 | P1 | High | High | M–L | String extraction |
| Export/purges/consent | AUTH-006/GAP-033 | P1 | Med | High | M | GAP-007/026 |
| Real MSG91/FCM/Razorpay | PAYMENT-006/GAP-034 | P1 | High | High | M + Ajju onboarding | Accounts/keys |
| Backup + tested restore | GAP-035 | P1 | Low | High | S–M | GAP-026 |
| Location privacy | GAP-037 | P1 | Med | Med | S | — |
| Skill taxonomy/completeness | GAP-038 | P1 | Med | Med | M | — |
| Employer credit control | GAP-040 | P1 | Low | High | M | GAP-007 |
| Support/grievance | GAP-041 | P1 | Med | Med | S | — |
| Docs/status sync | GAP-042 | P1 | Low | Med | S | Re-verify code |
| Recommendation depth | MATCH-007/GAP-014 | P2 | Med | Med | M–L | Logged outcomes |
| Agency org seats | GAP-020 | P2 (P3 true MT) | Med | Med | L | — |
| Cache tier | GAP-025 | P2 HTTP/P3 Redis | Low | Low | S | Measured p95 |
| Scale-out/load ceiling | GAP-030 | P2 | Low | Med | M | GAP-013 |
| Reliability consequences | GAP-039 | P2 | Med | Med | M | Volume |
| Event bus/microservices | GAP-036 | P3 | — | — | L | Measured need |
| Wage routing, worker fees, iOS, ML | — | P3/never | — | — | — | Legal + Ajju |

Already implemented — do not duplicate (gap analysis, re-verify): standby auto-promotion,
conflict block on accept, expiry/reminder functions, fee-once constraint, payment
idempotency + webhook dedupe, chat dedupe, phone reveal post-accept, admin
metrics/suspend/verify/moderate/disputes/audit, notifications+preferences, deletion
anonymisation, rate limits, error envelope, strict schemas.
