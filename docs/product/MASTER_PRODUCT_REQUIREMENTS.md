# ShiftMatch — Master Product Requirements

Date: 2026-12-26 · Aligns with existing 53 FR IDs in repo
`docs/requirements/FUNCTIONAL_REQUIREMENTS.md` (AUTH 6, WORKER 5, EMPLOYER 4, SHIFT 6,
MATCH 7, BOOKING 5, CHAT 4, PAYMENT 6, ADMIN 6, NOTIF 4) and gap analysis GAP-001..042.
Standing decisions: Pune × event/brand-promotion, one corridor; workers NEVER pay;
employer ₹149–249 (default ₹199) per attendance-confirmed filled shift; no wage routing v1;
two public roles only (Worker, Employer), Admin internal/protected, never public registration;
solo zero-budget. Status vocabulary: Implemented / Partial / Planned / Blocked — never
claim PASS on a failed gate. Backend 89 tests per coordinator (gap analysis counted 45
earlier; models already show GAP-005/006 artefacts — CancellationReason, FeeStatus.held/
waived, InvoiceStatus.void — so re-verify each GAP against current code before scheduling).

## 1. Product definition
Shift-native matching for dated, slotted shifts: worker swipes/likes, employer accepts
into capacity or standby, worker reconfirms, employer marks attendance, platform fee is
created only on attended. Reliability (standby, reconfirmation, attendance record) is the
product; swipe is only the interface.

## 2. Core (must work correctly before building on top — P0)
| Feature | FR | User purpose | Business purpose |
|---|---|---|---|
| Phone OTP auth, role immutability, refresh rotation, logout | AUTH-001..004 | Passwordless entry workers trust | Supply conversion; abuse control |
| Role/ownership authorisation, IDOR-proof DTOs, phone masked pre-match | AUTH-005 | Safety, no number harvesting | Trust moat, DPDP minimisation |
| Account deletion/anonymisation | AUTH-006 | Erasure right | Play Store + DPDP readiness |
| Worker/employer profiles, photo, availability, reliability stats | WORKER-001..004, EMPLOYER-001 | Matchable identity | Match quality, show-up signal |
| Worker never pays (no charge path anywhere) | WORKER-005 | Anti-scam guarantee | Supply survival |
| Create/feed/my/detail/patch/cancel shift with integrity rules | SHIFT-001..006 | Clear pay/date/venue/slots | Demand liquidity; no bait-and-switch (GAP-002) |
| Swipe, accept/standby, reject, cancel+promote, my matches, expiry, score | MATCH-001..007 | Frictionless apply; fair capacity | Fill rate; no double-booking (GAP-003) |
| Reconfirm, conflict block, attendance, ratings, reminders | BOOKING-001..005 | Commitment + fair record | Fee legitimacy; no-show reduction (GAP-005/006) |
| Chat REST+WS, receipts | CHAT-001..003 | Coordination post-match | Keeps workflow/record on platform |
| Fee on attended only, invoice, pay initiate, webhook settle, refunds | PAYMENT-001..005 | Pay only for filled shift | Revenue; reconciliation (GAP-004) |
| Admin metrics/users/verify/moderate/disputes/audit | ADMIN-001..006 | Safe marketplace | Solo-operator control |
| In-app notifications, unread, preferences | NOTIF-001..003 | Timely awareness | Reconfirm/promotion response |
| IST correctness everywhere | GAP-001 | Shifts expire/remind at right time | Silent trust failures prevented |

## 3. Launch (initial commercial release in corridor — P1)
Scheduler running (GAP-007) · transactional outbox + real FCM device tokens (GAP-008/034,
NOTIF-004) · real MSG91 OTP with DLT + real Razorpay (PAYMENT-006/GAP-034) · report/block
(CHAT-004/GAP-010) · employer verification gating + unverified limits (GAP-011) · fraud
risk queue rules (GAP-012) · feed filters + SQL pre-filter (GAP-013) · clone/template
(GAP-015) · bulk accept/attendance (GAP-016) · timed standby promotion offers (GAP-017) ·
availability used + overnight shifts (GAP-018) · favourites/repeat booking (EMPLOYER-004/
GAP-019) · GST tax invoice/PDF/credit notes/reconciliation + worker earnings statement
(GAP-021) · partial refunds/waive-vs-rebill (GAP-022) · typed disputes with fee hold
(GAP-023) · sliced funnel analytics + CSV, seed excluded (GAP-024) · object storage,
EXIF strip (GAP-026) · /api/v1 + force-upgrade (GAP-027) · feature flags/city gating
(GAP-028) · observability/alerts/health-DB (GAP-029) · accessibility basics (GAP-031) ·
Hindi/Marathi worker UI (GAP-032) · export/purges/consent records (GAP-033) · backups +
tested restore (GAP-035) · location privacy (GAP-037) · skill taxonomy + completeness
(GAP-038) · employer credit control/overdue hold (GAP-040) · support/grievance (GAP-041) ·
docs/status sync (GAP-042) · idempotency keys (GAP-009).
Each: user purpose = safe, fast, fair corridor operation; business purpose = charge money
legitimately and get rebooked. Detail/acceptance in ACCEPTANCE_CRITERIA.md.

## 4. Future (post-launch P2 / explicitly not now P3)
P2: recommendation depth/pass reasons (GAP-014), agency org seats (GAP-020 slice),
HTTP caching with measured need (GAP-025 slice), load-tested scale-out triggers (GAP-030),
reliability consequences symmetry (GAP-039), CSV bulk import, true RRULE recurrence,
saved-search alerts, WhatsApp notification fallback, BGV vendor upsell, subscriptions/
bulk packages/premium tools (PRODUCT_OPPORTUNITY_ANALYSIS.md), second category (cafe
weekend) / second city (Mumbai) only after corridor proof.
P3/not now: true multi-tenant SaaS, Redis tier, Kafka/microservices, ML matching, iOS,
public web marketplace/SEO, wage routing/payouts, worker subscriptions, background
location, gender-priced categories.

## 5. Non-functional requirements (summary)
Security OWASP ASVS/API/MASVS; privacy DPDP-ready (legal doc); performance measured
p50/p95/p99 on seeded data, no invented numbers; reliability: idempotent money/state
transitions, outbox retries, backup restore tested; accessibility ≥44dp, labels, dynamic
type; i18n EN/HI/MR worker flows, en-IN formats, IST; compatibility Android low-end +
RN Web employer/admin; observability request IDs, error alerts <5 min [target].

## 6. Business rules (invariants)
BR-1 Workers never pay any fee/deposit/premium/deduction. BR-2 Fee only on attended,
exactly once per match, ₹149–249 config-validated, future fees only on change.
BR-3 Slots are hard capacity; overflow is standby, never overfill. BR-4 No double-booking
overlapping matched/confirmed shifts, including via standby promotion. BR-5 Phone/exact
venue revealed only post-match. BR-6 Admin never self-registers. BR-7 Wages paid
employer→worker directly; platform never implies wage guarantee in v1. BR-8 Blocked pair
never re-matched. BR-9 Terminal money states immutable by late/duplicate callbacks.
BR-10 Every admin mutation audited.

## 7. Open decisions for Ajju
Corridor choice; cancellation cutoff/strike policy; fee GST-inclusive vs plus; employer
verification proof accepted; first-shifts-free count; standby promotion window; dispute
contest window; GST registration/entity; MSG91/Razorpay/FCM accounts (cost/credentials);
Android signing/Play account. No push/deploy/real SMS/payments without approval.
