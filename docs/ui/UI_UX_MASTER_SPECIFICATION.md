# ShiftMatch — UI/UX Master Specification

> Phase 6/8 Expanded (UI/UX, IA & Data Visibility). Written 2026-12-26 from code, not from
> older docs. Sources read: `MASTER_PLAN.md`, `docs/requirements/COMPLETE_PRD.md` +
> `FUNCTIONAL_REQUIREMENTS.md` (53 IDs: AUTH 6, WORKER 5, EMPLOYER 4, SHIFT 6, MATCH 7,
> BOOKING 5, CHAT 4, PAYMENT 6, ADMIN 6, NOTIF 4), `docs/frontend/*` (8 short files),
> `docs/api/API_SPECIFICATION.md`, `backend/app/models.py`, `backend/app/schemas.py`,
> `backend/app/routers/*.py`, `backend/app/deps.py`, `backend/app/services.py`,
> `KNOWN_ISSUES.md`, `src/screens/**`, `src/components/**`, `src/navigation/**`,
> `src/constants/{theme,premium,colors}.ts`, `src/types/api.ts`, `package.json`.
> Phase 8 implementation follows these specs; nothing here claims unbuilt UI exists.

## 1. Product in one paragraph

ShiftMatch is a Pune event/promoter shift marketplace. Employers post dated shifts
(promoter, usher, event_hospitality, cafe, warehouse, retail, other); workers see a
compatibility-scored swipe feed, like/super-like/pass; employer accepts into a slot or
standby; chat opens only after acceptance; worker reconfirms; employer marks attendance;
an attended match creates a ₹199 employer fee, grouped into an invoice (sandbox payments
today). Workers never pay; wages are paid by the employer directly, off-platform. Stack:
React Native 0.73.4 + TypeScript + react-native-web 0.21 (web runs today; `android/` not
yet generated), Zustand stores, custom `TabContainer`, FastAPI backend, phone-OTP auth
(+91 Indian mobiles only, `PHONE_RE` in `schemas.py`). No email field exists anywhere in
the schema — identity is phone-only.

## 2. Roles — implemented vs designed

| Role | Backend | Frontend today | This spec |
|---|---|---|---|
| Worker | `Role.worker`, full | 4 tabs: Discover, Matches, Chat, Profile | §IA, SCR-004… |
| Employer | `Role.employer`, full | 4 tabs: My Shifts, Chat, Fees, Profile | §IA, SCR-009… |
| Platform Admin | `Role.admin`, full API (`/admin/*`, `require_admin`) | **None.** `AppNavigator.tsx` routes only worker/employer; an admin login falls through to `AuthNavigator` (login loop) | SCR-030…038, Phase 8 |
| Support Agent | Not implemented | None | Designed, least-privilege |
| Finance Admin | Not implemented | None | Designed, least-privilege |
| Security Admin | Not implemented | None | Designed, least-privilege |

### 2.1 Sub-role recommendation (honest P1 judgement)

**Recommendation: document + structure now; do not implement sub-role enforcement for the
solo zero-budget launch. It becomes a hard P1 blocker the moment a second human gets an
admin login.**

Reasoning:

1. At launch the only admin is Ajju. Splitting one person's permissions into
   support/finance/security adds authz surface, migration, seed, and a test matrix
   (6 roles × every admin endpoint) with zero users benefiting. That time is better spent
   on the admin UI itself (currently absent), notifications UI, and Android.
2. The risk sub-roles mitigate — a support hire bulk-reading phone numbers, a finance
   hire suspending users — does not exist until someone is hired. The mitigation must
   land *before* that hire's first login, not before launch.
3. Cheap structure now, so later implementation is a small diff, not a redesign:
   - This spec fixes the permission model (`ROLE_PERMISSION_MATRIX.md`) and the DTO
     masking rules per sub-role (`DATA_VISIBILITY_MATRIX.md` §5).
   - Phase 8 admin UI must be built permission-driven (nav/actions rendered from a
     capability list returned with the session, e.g. `GET /me` gains `admin_scopes`),
     even though today every admin gets all capabilities. Retrofitting conditional nav
     later is the expensive part; building it capability-shaped now is nearly free.
   - Audit logging already exists (`AuditLog`, `write_audit`) — keep every admin action
     audited from day one; it is the compensating control while one admin holds all power.
4. Trigger to implement (any one): first non-owner admin account; first support/finance
   hire or contractor; employer count where manual dispute handling is delegated;
   any investor/partner diligence asking for segregation of duties. Implementation sketch
   (est. small): `users.admin_scope` enum (`platform|support|finance|security`, nullable,
   only meaningful when `role=admin`), `require_scope(...)` dependency beside
   `require_admin` in `deps.py`, per-endpoint scope table from
   `ROLE_PERMISSION_MATRIX.md` §4, masked DTO variants (`AdminUserSupportOut` etc.),
   authorization-matrix tests. No new tables needed.
5. What must NOT happen: giving a support hire the current all-powerful `admin` role
   "temporarily". Current `GET /admin/users` returns full phone + expected rate for up
   to 500 users per call (see §7 risk R1). Temporary full access to bulk PII is the exact
   failure least-privilege exists to prevent.

## 3. Design principles

1. **See exactly what you're authorised for.** Visibility is enforced by backend DTOs
   (`WorkerPublicOut`, `MatchOut.counterpart_phone`, `AdminUserOut`), never by hiding
   fields in the client. If the API sends it, assume the user can read it.
2. **Phone is the crown jewel.** No phone before employer acceptance
   (`PHONE_REVEAL_STATUSES = matched/confirmed/attended/no_show` in `services.py`).
   Standby does **not** reveal phone. Chat is the pre-phone channel, and chat itself
   opens only at matched/confirmed/attended (`CHAT_ALLOWED` in `routers/chat.py`).
3. **Minimum friction to the money moment.** Worker: OTP → role → swipe (3 screens).
   Employer: OTP → role → post shift. Profile completion is progressive, never a gate
   before first value, except fields the score needs (skills/area/rate improve ranking;
   missing values get neutral score components, see §6).
4. **No dead buttons, no fake success** (MASTER_PLAN Phase 4 gate). Known violation
   today: the 🔔 bell in `PremiumWorkerDashboard.tsx` has no `onPress`. Phase 8 wires it
   to SCR-017 Notifications or removes it until then.
5. **Every screen has states.** Loading / empty / error / success / offline /
   session-expired / forbidden are specified per screen in `SCREEN_INVENTORY.md` and
   catalogued in §9. No blank screens, no infinite spinners.
6. **Destructive = confirmed + explained.** Cancel shift, cancel match, reject
   candidate, suspend user, hide shift, refund, delete account: confirmation dialog
   naming consequences (who gets notified, what happens to slots/fees), destructive
   button labelled with the verb, never "OK".
7. **Duplicate-submit impossible.** Buttons disable + spinner on first tap; server
   idempotency where it exists (chat `client_msg_id`, payment `Idempotency-Key`,
   webhook event dedupe) is always used by the client, never optional.
8. **Hinglish voice, English clarity.** Existing copy is Hinglish ("Shift post ho gayi",
   "Candidates — score ke hisaab se"). Keep it for worker/employer surfaces; admin
   surfaces use plain English (operational precision beats warmth). Hindi/Marathi full
   localisation remains Planned (PRD); do not hardcode strings in a way that blocks it —
   all copy through one strings module in Phase 8.
9. **One design-token system** — `theme.ts` wins G13 (`DESIGN_SYSTEM.md` §1).
10. **WCAG 2.2 AA target** on web + Android (`ACCESSIBILITY_AUDIT.md`). Today: zero
    accessibility props in `src/` — this is a Phase 8 build requirement, not a polish item.

## 4. Current-state truth table (code-verified 2026-12-26)

`KNOWN_ISSUES.md` and several docs are stale relative to code. Verified in code:

| Item | Docs say | Code actually |
|---|---|---|
| G1 phone in candidates | Open, High | **Fixed in backend**: `CandidateOut.worker` is `WorkerPublicOut` (no phone, no expected rate); phone only via `MatchOut.counterpart_phone` post-acceptance |
| G2 unauthenticated shift detail | Open | **Fixed**: `GET /shifts/{id}` requires auth; hidden/cancelled → 404 except owner/admin |
| G8 role-blind profile patch, arbitrary `photo_url` | Open | **Fixed**: cross-role fields → 422; `photo_url` not patchable; `POST /me/photo` only |
| G9 unknown fields ignored | Open | **Fixed**: `StrictModel(extra="forbid")` on input DTOs |
| G11 N+1 | Open | Largely fixed: `user_stats_map`, `slots_filled_map`, `unread_counts_map`, `joinedload` |
| Pagination | Not documented | Most lists: `limit`/`offset` + `X-Total-Count`. Exceptions (unbounded): `GET /employer/fees`, `GET /employer/invoices`, `GET /me/availability` (≤50 windows by input cap) |
| Frontend types | Mirror schemas | **Stale** (`src/types/api.ts`): `Candidate.worker: User` (implies phone — wrong), `Match` lacks `counterpart_*`/`unread_count`, `ShiftStatus` has `completed` not `hidden`, `Role` lacks `admin`, `ProfilePatch` still has `photo_url`, `User` lacks `is_suspended/is_verified` |
| Admin UI | Planned Phase 4 | Absent; admin role cannot enter the app at all |
| Notifications UI | Planned | Absent; dead bell button instead |
| Screens in `src/screens` | — | 10 files: auth×3, Chat, employer×3 (dashboard incl. candidates/attendance sub-views, create, fees), worker×3 (discover, matches, profile — profile shared by employer tab too) |

Coordinator should update `KNOWN_ISSUES.md` G1/G2/G8/G9 status after verifying tests;
this spec treats code as truth and flags doc drift wherever it affects UI decisions.

## 5. Journeys (summary; full IA in INFORMATION_ARCHITECTURE.md)

```mermaid
flowchart LR
  A[Login phone] --> B[OTP] -->|new| C[Role selection] --> D[Progressive profile]
  B -->|returning| E{role}
  D --> E
  E -->|worker| F[Discover swipe] --> G[Like = pending] --> H[Employer accepts] --> I[Chat + phone revealed]
  I --> J[Reconfirm] --> K[Attend] --> L[Rating]
  E -->|employer| M[Post shift] --> N[Candidates ranked] --> H
  K --> O[₹199 fee] --> P[Invoice] --> Q[Pay sandbox] --> L
  E -->|admin| R[Admin console - Phase 8]
```

Worker happy path taps-to-first-swipe: phone (10 digits) → OTP (6) → role (1) → deck.
Employer taps-to-posted-shift: phone → OTP → role → form (title, category, date, times,
city, area, pay, slots; description/skills/language optional) → post.

## 6. Match score — product policy

Score 0–100 (`compatibility_score`, `services.py`): skills overlap 35, distance 25
(≤2km=25 … >20km=0; no coordinates → 8 neutral), pay vs expected rate 20 (no rate set →
12 neutral), language 10 (no language on shift → 6 neutral), show-up rate 10 (no history
→ 7 neutral). Candidates ranked super-like first, then score desc.

**Worker sees own match % — deliberate product feature.** The swipe card already shows
`{score}% match` (`PremiumSwipeCard.tsx`) and WorkerMatches shows a score badge.
Reasoning: (a) it helps workers self-select shifts they're likely to get and can
actually reach — fewer wasted likes, fewer no-shows; (b) it creates a healthy feedback
loop to complete skills/area/rate (better profile → visibly better matches);
(c) it is the worker's own data about themselves, computed from inputs they provided.
Limits: show the rounded % and a plain-language band (Great/Good/Fair fit), **never**
the component breakdown or weights (gaming + false precision), never another worker's
score, never a guarantee ("employers decide"). Employer sees candidate score for their
own shift's applicants only — that is the ranking signal they act on; they never see
scores for shifts that aren't theirs, and the score must not be presented as a
"quality rating" of the person (it includes distance/pay fit specific to that shift).

## 7. Top visibility risks (detail in DATA_VISIBILITY_MATRIX.md §7)

- **R1 Bulk PII to any admin:** `GET /admin/users` → `AdminUserOut(UserOut)` includes
  full `phone` + `expected_day_rate_inr`, searchable by phone substring, 500/page.
  Acceptable for sole owner-admin; unacceptable for support/finance hires → masked DTOs
  per sub-role are specified now, implemented at first hire (§2.1).
- **R2 Audit log contains phone:** suspend/unsuspend write `details={"phone": ...}`.
  Audit readers (Security) get PII they don't need; mask to last-4 in new audit writes.
- **R3 Exact shift coordinates:** `ShiftOut.lat/lng` sent to every worker in feed/detail.
  Venue location is semi-public, but exact pin + date/time + "promoters wanted" is a
  safety signal. Recommend: area-level only pre-match (round to ~1km or omit), exact
  pin in match detail post-acceptance. Backend change, Phase 8.
- **R4 Stale frontend types** (§4) invite re-introducing leaks client-side and hide the
  phone-reveal feature (`counterpart_phone` unused by UI today — matched pairs cannot
  see each other's number in-app despite backend support).
- **R5 Unbounded fee/invoice lists** and `FeeOut.worker_id` exposure to employer
  (internal ID, low risk, but unnecessary — replace with worker name/shift title).
- **R6 Free-form JSON:** `Notification.data`, `AuditLog.details`, `Payment.raw`,
  `WebhookEvent.payload` — producers must never put phone/chat content in them;
  `Payment.raw`/webhook payload must never reach any UI DTO (currently they don't).
- **R7 Dispute blindness both ways:** reporter sees own dispute; the other party sees
  nothing (no endpoint), and admin resolves without chat access (chat is pair-only —
  correct for privacy). Spec: notify other party that a dispute exists + outcome;
  support chat-excerpt access only with reporter consent, time-boxed, audit-logged
  (Planned, needs backend).
- **R8 `dev_otp`** in `OtpRequestOut` — dev only by config; UI must never render it
  outside `__DEV__`, and prod config must be verified (G3 family).

## 8. UX workflows — minimum friction (requirement F)

| Workflow | Friction rule |
|---|---|
| OTP | Auto-advance 6 boxes (implemented), paste-full-code support (add), resend with cooldown timer + attempt messaging (429 copy), no role question for returning users |
| Swipe | Buttons equal to gestures (Like/Pass/Super-like always tappable — gesture-only is an a11y failure); undo last pass (Planned, needs backend swipe update — swipe re-POST already updates action, so undo = re-swipe; verify match side-effects before shipping) |
| Post shift | Sensible defaults (city=Pune, date=tomorrow, slots=1), date/time pickers (replace raw `YYYY-MM-DD`/`HH:MM` text inputs — current `CreateShiftScreen` friction + error source), duplicate-last-shift (Planned) |
| Accept candidate | One tap + confirm only when slots full (→ standby consequence) or conflict |
| Attendance | One tap per worker on/after shift day; attended → fee consequence stated before confirm ("₹199 fee lagegi") |
| Pay invoice | Amount + fee breakdown before pay; idempotency key generated once per attempt screen, reused on retry |
| Chat | Send on Enter (web), optimistic bubble with sending/failed/retry states, `client_msg_id` always sent |
| Profile | Inline edit, save-on-blur for single fields where safe, explicit Save for multi-field (current pattern), photo upload with crop/preview (Planned UI) |
| Admin actions | Reason field required for suspend/hide/refund-approve (audit quality); bulk actions only where reversible |

Destructive confirmations (all): title = verb + object, body = consequences + who is
notified, buttons = [Cancel] [Verb, destructive style]. Type-to-confirm only for
account deletion and refund-process. Duplicate-submit: disable + spinner + server
idempotency (chat/payment) + state-machine guards server-side (already: e.g. dispute
already closed → 400, invoice already paid → 400).

## 9. UI states catalogue (requirement G)

Every screen implements the applicable subset; `SCREEN_INVENTORY.md` marks which.

| State | Pattern |
|---|---|
| Initial/loading | Skeleton matching final layout (lists/cards) or centred spinner (full-screen actions); never blank |
| Success | Inline confirmation / toast + updated data; success UI only after API 2xx |
| Empty | Illustration/icon + one-line why + one CTA ("Abhi koi shift nahi — area badal ke dekho" / Refresh) |
| Validation | Inline field error under field, focus first invalid, server 422 mapped to fields where `details.fields` present |
| API error | Human copy from error code (Phase 3 codes) + Retry; never raw stack/`detail` JSON |
| Network/offline | Banner "Connection nahi hai" + queued-action honesty (no offline queue claimed — actions fail visibly with retry) |
| Unauthorized (401) | One silent refresh → retry → login with "Session khatam, dobara login karo" |
| Forbidden (403) | Explain role/ownership/suspension; suspended → dedicated screen with support path (backend message exists) |
| Session expired | As 401; preserve unsent form text locally where safe (shift draft, chat draft) |
| Retry | Idempotent retry buttons; exponential backoff only for background polling |
| Partial | Render what loaded, mark what failed (e.g. matches list OK, unread counts failed → hide badges, don't blank screen) |
| Stale | Pull-to-refresh (implemented on lists) + refetch on focus; "updated HH:MM" on admin metrics |

## 10. Design validation cases (requirement I)

Phase 8 must render correctly with seed/edge data — checklist (test IDs in
`UI_ACCEPTANCE_TESTS.md` §9): 120-char names / 160-char shift titles / 160-char business
names (schema maxima); missing photo (initials avatar), missing description, missing
name ("Worker"/business fallback), empty skills/languages; 500 candidates / 200 feed
items (pagination + virtualised lists); pay ₹100 and ₹100,000 (Indian digit grouping
`en-IN`: ₹1,00,000); slots 1 and 500; overnight-looking times (end≤start rejected —
copy must say same-day only); date today/past; slow network (3G throttle: skeletons,
no layout jump); failed image URL (fallback, no broken icon); permission-denied states
per role; 320px small Android, 360×640, tablet 768, desktop 1440; 200% text scaling;
long Hinglish/Devanagari strings (future localisation headroom: no fixed-height text
containers); timezone — all shift times IST wall-clock (`date` + `start_time`/`end_time`
naive), UI must label IST and never convert shift date via UTC (current
`new Date(`${date}T${start_time}`)` local-parse is correct only if device is IST —
spec: format from parts, don't construct Date for display).

## 11. Deliverables map

| File | Covers |
|---|---|
| `INFORMATION_ARCHITECTURE.md` | A: IA per 6 roles, nav, journeys, mobile+web |
| `SCREEN_INVENTORY.md` | B: 44 screens SCR-001…044 with full per-screen spec |
| `DATA_VISIBILITY_MATRIX.md` | C+D: entity/field × role CRUD/export/masking/consent, presentation + pagination rules |
| `ROLE_PERMISSION_MATRIX.md` | A/C: capability matrix, sub-role least-privilege, enforcement points |
| `DESIGN_SYSTEM.md` | E: tokens, G13 resolution, components |
| `RESPONSIVE_DESIGN_SPEC.md` | E/H: breakpoints, layouts web+Android |
| `ACCESSIBILITY_AUDIT.md` | H: WCAG 2.2 AA audit of current code (code-read, not device-tested) + targets |
| `UI_API_MAPPING.md` | J: screen → endpoint → fields → visibility rule |
| `UI_ACCEPTANCE_TESTS.md` | I+J: testable criteria with IDs |

## 12. Non-goals / honest limits

No invented screens beyond PRD + backend capability; earnings screen is specified as
Planned-without-backend (wages off-platform, no earnings endpoint — derive-from-matches
option documented, not assumed). Report/block (CHAT-004), repeat booking (EMPLOYER-004),
real Razorpay/MSG91/FCM, Hindi/Marathi UI remain Planned per PRD. This spec does not
change backend behaviour; where it recommends backend changes (R3 coordinates, masked
admin DTOs, dispute counterparty notice) they are labelled **Backend change required**
and need coordinator/Ajju approval in their phase.
