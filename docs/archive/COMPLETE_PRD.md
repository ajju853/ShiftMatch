# ShiftMatch — Complete PRD

Version 1.0 · 2026-12-26 · Owner: Ajju (solo builder, Pune)
Companion docs: PRODUCT_VISION, MARKET_RESEARCH, BUSINESS_RULES (BR-xxx),
FUNCTIONAL_REQUIREMENTS (FR-xxx), TRACEABILITY_MATRIX.

## 1. Problem and users

Event/brand-promotion employers in Pune cannot reliably staff 1–3 day shifts; the
dominant failure is day-of no-show. Workers want nearby, clearly priced short shifts
with no fee and same-day pay from the employer. Personas: USER_PERSONAS.md.
Journeys: USER_JOURNEYS.md.

## 2. Scope

### In scope — v1 core (Implemented)

- Phone OTP auth (+91), worker/employer role chosen at signup (FR-001…FR-003)
- Profiles: worker skills/languages/area/expected rate; employer business info (FR-004)
- Shift posting with category, date/time, city/area, pay, slots, required skills,
  language (FR-005); categories: promoter, usher, event_hospitality, cafe, warehouse,
  retail, other (`ShiftCategory`, `backend/app/models.py`)
- Compatibility-scored worker feed, 0–100 (FR-006, ALGORITHM_DESIGN.md)
- Swipe like/pass/super-like; like creates `pending_employer` match (FR-007)
- Employer candidate list ranked super-like first, then score (FR-008)
- Accept → `matched` or `standby` when slots full; reject (FR-009, FR-010)
- Worker reconfirm inside a 3-day window → `confirmed` (FR-011)
- Cancellation with automatic standby promotion (FR-012)
- Attendance marking on/after shift date; attended creates the employer fee (FR-013)
- Employer fee ledger (FR-014); chat REST + WebSocket for matched pairs (FR-015/016)
- Two-way 1–5 star ratings after attended shifts (FR-017)

### In progress (parallel backend/frontend work, not yet merged)

Seed data; admin role + APIs and admin dashboard; notifications (backend + UI);
payments sandbox architecture; worker availability + double-booking conflict detection;
match expiration; chat read receipts; photo upload; account deletion; Android folder;
security review; production prep. (FR-021…FR-030)

### Out of scope for v1

Wage routing/payroll; worker fees of any kind; Aadhaar storage; background verification
as a product; multi-city launch; warehouse/delivery/housekeeping categories as a
beachhead; iOS release; employer subscriptions (later, after repeat volume).

## 3. Core state machine (the heart of the product)

```
swipe like ──► pending_employer ──accept, slot free──► matched ──reconfirm──► confirmed
                    │  ▲                                  │                     │
              pass  │  │ re-like                    cancel│               cancel│
                    ▼  │                                  ▼                     ▼
                withdrawn                            cancelled ◄────────────────┘
                    │                                     ▲
              reject│              accept, slots full     │ cancel (promotes standby #1)
                    ▼                                     │
                rejected          standby ────────────────┘
                                     │ promoted on slot freeing
                                     ▼
                                  matched
matched/confirmed ──attendance──► attended (fee created) | no_show (no fee)
```

Swipe ≠ match ≠ booking ≠ attendance (BR-003…BR-005). Only `attended` creates revenue.

## 4. Key workflows — success and failure scenarios

### W1 Worker finds and works a shift
- Success: OTP login → profile (area, skills, languages, expected rate) → scored feed →
  swipe right → employer accepts → chat opens → reconfirm (≤3 days before) → attends →
  employer marks attended → worker rates employer; show-up rate updates.
- Failure: employer rejects (worker sees `rejected`, can swipe other shifts); slots full
  (worker is `standby` with position; promoted only if a slot frees); worker cancels
  (standby #1 auto-promoted); worker no-shows (no fee, show-up rate falls, reliability
  score component drops).

### W2 Employer fills a shift
- Success: OTP login as employer → post shift (pay, slots, area, skills, language) →
  candidates arrive ranked → accept up to slots, extras go standby → chat → on the day
  mark attendance → fee ₹199 appears in ledger per attended worker → rate workers.
- Failure: no candidates (shift stays open; no fee); accepted worker cancels (standby
  promoted automatically); worker no-shows (mark `no_show`, no fee); employer cancels
  shift (all pending/matched/confirmed/standby matches cancelled, no fees).

### W3 Chat
- Success: after accept, both sides message via REST/WebSocket; history persists.
- Failure: before accept or for outsiders → 403 (REST) / close 4403 (WS); bad token →
  401 / close 4401. Chat is not a pre-match negotiation channel (anti-spam, anti-bypass
  is partial — see SECURITY_AND_PRIVACY known gap: candidate payload includes phone).

### W4 Money
- Success: attended → exactly one `fees` row per match (unique `match_id`), status
  `owed`, employer sees totals in Fees screen. Collection is offline/UPI in v1;
  payments sandbox is In progress.
- Failure: duplicate attendance call cannot double-charge (status gate + unique fee);
  no-show/cancelled/rejected never create a fee.

## 5. Non-functional summary

Detail: NON_FUNCTIONAL_REQUIREMENTS.md. Headlines: single FastAPI service + PostgreSQL
(SQLite dev), React Native 0.73.4 + react-native-web, near-zero budget
(₹900–₹6,000/month at 1k–10k users, estimate), Hindi/Marathi UI Planned,
DPDP/Play-Store account-deletion requirements tracked in SECURITY_AND_PRIVACY.md.

## 6. Release criteria for first real users

1. Real SMS OTP (MSG91 + DLT template) — dev OTP must never reach production.
2. Android build on a real phone + Play Store listing with privacy policy and
   account deletion (in-app + web page).
3. Production hosting with backups, non-default JWT secret, locked CORS.
4. Concierge validation: agencies committing shifts; show-up measured manually first.
5. Safety basics: verified employer display, venue/reporting info on card,
   report/block path (Planned, FR-032).

## 7. Risks

No-show (top risk) · disintermediation/bypass after first match · agency dependence and
event seasonality (wedding Nov–Feb, monsoon lull) · safety/harassment, especially women
in events · classification/compliance drift if ShiftMatch starts setting pay, routing
wages or guaranteeing fill. Mitigations: BUSINESS_RULES.md, MARKET_RESEARCH.md §7.
