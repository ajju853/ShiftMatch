# ShiftMatch — Data Visibility Matrix

> Field-level truth from `backend/app/models.py` + `schemas.py` + routers (2026-12-26).
> Roles: **W** Worker · **E** Employer · **PA** Platform Admin · **SUP** Support ·
> **FIN** Finance · **SEC** Security. PA is implemented (`require_admin`); SUP/FIN/SEC
> columns are the designed least-privilege target (Master Spec §2.1 — implement at
> first non-owner admin). Legend: **R** read · **C** create · **U** update · **D**
> delete · **X** export · **—** none · **own** own records only · **pair** matched
> counterpart only · **mask** masked form. Enforcement is always backend DTO/dependency;
> client hiding is presentation only.

## 1. Entities (15 tables)

`users, otp_codes, refresh_tokens, shifts, swipes, matches, messages, fees, ratings,
notifications, notification_preferences, worker_availability, disputes, audit_logs,
invoices, payments, webhook_events` (17 incl. auth internals). No email column exists;
identity = `users.phone` (+91). No document/KYC table; verification is a boolean.

## 2. Sensitive-field matrix

| Field | W | E | PA | SUP | FIN | SEC | Masking / consent / notes |
|---|---|---|---|---|---|---|---|
| Own phone | R own | R own | R | mask last-4 | mask last-4 | R | Login identity; shown masked in own profile UI |
| Counterpart phone | R pair, post-accept only | R pair, post-accept only | R | mask | — | R | `MatchOut.counterpart_phone`; statuses matched/confirmed/attended/no_show. Standby/pending = null. Consent: platform rule disclosed in privacy + role selection |
| Any other user's phone | — | — | R (list/search) | exact-search + mask | — | R | R1: bulk list to PA today; SUP never bulk |
| Name / business name | R pair + shift card (employer) | R candidates own shift | R | R | R (billing) | R | Worker name to employer only after like (candidate) — not browsable directory |
| Photo (`photo_url`) | R pair/card | R candidates | R | R | — | R | Upload own only (`POST /me/photo`); public URL — treat as public, warn user |
| City / area | R shift area; own | R candidate area | R | R | R city | R | Area-level, not address. No home address stored |
| Shift lat/lng (exact) | R today in feed — **change to area-level pre-match, exact post-accept (R3)** | R own | R | R | — | R | Backend change required |
| Worker location (live) | — | — | — | — | — | — | Not collected/stored. Feed lat/lng query params are transient score inputs — must never be logged/persisted |
| Skills / languages | R own; employer skills on shift | R candidates | R | R | — | R | Self-declared |
| Expected day rate | R/U own | **—** (excluded from `WorkerPublicOut`) | R today — restrict to PA only | — | — | — | Pay-fit encoded in score; negotiation in post-match chat |
| Shift pay (`pay_inr`) | R feed/detail | R/U own | R | R | R | R | Public to workers by design |
| Match score (own shift) | R own % (feature, Master §6) | R candidates own shift | R | R | — | R | Band + rounded %; never weights/breakdown; never other workers' scores to W |
| Score internals (weights/components) | — | — | R (code/docs) | — | — | R | Not in any DTO |
| Show-up rate / rating avg / completed | R own; E sees candidate's | R candidates | R | R | — | R | Aggregate stats via `user_stats_map` |
| Rating comment | C own; **read: nobody via API today** | C own | — today | — | — | — | Write-only gap; future read needs moderation design |
| Chat content | R/C pair, matched+ only | R/C pair | **—** | — (consented excerpt, Planned) | — | — | `_check_chat_access`; admin has no chat endpoint — keep it that way |
| Availability windows | R/U own | — | R today via DB only (no admin endpoint) | — | — | — | Raw windows private; fit reflected in score/conflict checks |
| Fee amount/status (₹199) | **—** | R own | R | — | R | — (existence only) | Worker never sees platform fee |
| Invoice amount/status/provider order | — | R own | R | — | R/X | — | `InvoiceOut`; provider ids internal-ish, show masked in UI |
| Payment raw / webhook payload | — | — | — via API | — | — | — | Never in DTOs; DB/ops only |
| Dispute subject/description | R/C own reports | R/C own reports | R/U resolve | R/U resolve | summary if payment-linked | R | Counterparty sees nothing today — add existence+outcome notice (R7) |
| Dispute resolution | R own | R own | C | C | — | R | `DisputeOut.resolution` to reporter |
| Audit log | — | — | R | own actions | finance actions | R/X | Append-only; mask phone in `details` (R2) |
| Notification title/body/data | R own | R own | — | — | — | — | `data` ids only — never phone/chat text (R6) |
| OTP code / hashes, refresh tokens | — | — | — | — | — | — | Hashes only in DB; `dev_otp` dev-env only (R8) |
| `is_suspended/is_verified/is_seed/deleted_at` | R own verified/suspended state | R own + worker n/a | R/U | R, unsuspend only | — | R/U suspend | `is_seed` admin-only, never to W/E |
| Internal UUIDs | R own/match/shift ids in DTOs | same | R | R | R | R | Acceptable; remove `FeeOut.worker_id` in favour of names (R5) |

## 3. Entity CRUD/export matrix (summary)

| Entity | W | E | PA | SUP | FIN | SEC |
|---|---|---|---|---|---|---|
| User profile | R/U own, D own (anonymise) | R/U own, D own | R, suspend/verify | R mask, unsuspend | R billing | R, suspend |
| Shift | R feed/detail | C/R/U/cancel own | R, moderate | R, hide | R | R, moderate |
| Swipe | C/U own | — | R aggregate | — | — | R aggregate |
| Match | R own, reconfirm/cancel | R own, accept/reject/attendance | R | R | — | R |
| Message | C/R pair | C/R pair | — | — | — | — |
| Fee | — | R own | R | — | R/X | — |
| Invoice/Payment | — | R own, pay, refund-request | R, refund approve/process | — | R, refund, X | — |
| Rating | C/R-avg own | C/R-avg own | R aggregate | R aggregate | — | R aggregate |
| Notification/Prefs | R/U own | R/U own | — | — | — | — |
| Availability | R/U own | — | — | — | — | — |
| Dispute | C/R own | C/R own | R/U resolve | R/U resolve | R summary | R |
| Audit log | — | — | R | R own | R finance | R/X |
| OTP/Refresh/Webhook | — | — | — | — | — | — |

Delete: only account deletion (`DELETE /me`, anonymise-not-erase) and availability
replace. No hard deletes in UI. Export: none implemented today; FIN invoice CSV and
SEC audit CSV are Planned with audit-logged export action.

## 4. Backend enforcement map (where each rule lives)

| Rule | Enforcement point |
|---|---|
| Authenticated, not suspended/deleted | `deps.get_current_user` (401/403) |
| Role gates | `deps.require_role(worker/employer)`, `deps.require_admin` |
| Phone pre-match hidden | `schemas.WorkerPublicOut` (no phone/rate) via `GET /shifts/{id}/candidates` |
| Phone post-accept | `services.to_match_out` + `PHONE_REVEAL_STATUSES` |
| Chat pair + status | `routers/chat._check_chat_access` (`CHAT_ALLOWED`), WS same check |
| Shift ownership | 403 in patch/cancel/candidates; hidden/cancelled detail 404 to non-owner/non-admin |
| Profile role-scoping | `routers/users.patch_me` 422 cross-role; `StrictModel(extra=forbid)` |
| Photo | `POST /me/photo` type jpg/png/webp, ≤2MB, rate-limited |
| Invoice ownership | 404 if not own (existence not leaked) in pay/refund-request |
| Dispute ownership | `GET /disputes/mine` reporter-scoped; admin resolve audited |
| Admin actions audited | `services.write_audit` on suspend/unsuspend/verify/moderate/resolve/refund |
| Score | `services.compatibility_score`; only score value in DTOs |
| Sub-role scopes (designed) | Future `require_scope` + masked DTO variants; capability list in session |

## 5. Masked DTO variants to build with sub-roles

- `AdminUserSupportOut`: id, name, business_name, role, city/area, photo, stats,
  is_suspended/verified, created_at, `phone_masked` (+91 ••••• ••210). No rate.
- `AdminUserFinanceOut`: id, business_name, name, city, `phone_masked`, invoice
  aggregates. No skills/rate/photo.
- `AdminUserSecurityOut`: full phone, no expected rate, security flags, created_at.
- Audit `details`: store `phone_last4`, never full phone (fix R2 at source).
- Search: SUP exact-phone or name search only, result cap 25, search itself audit-logged
  (who searched whom — anti-stalking control).

## 6. Data presentation rules (requirement D)

| Surface | Shown | Hidden/masked | Summarised | Expandable | Downloadable | Search/filter | Pagination |
|---|---|---|---|---|---|---|---|
| Discover deck | match %, area, spots, pay, date/time, skills≤3 | exact pin (target), employer phone | skills "+n", description truncated | detail sheet SCR-006 | — | category/area server-side | feed page 20 UI (API 50/200) |
| Candidates | public profile + score | phone, rate | rating/show-up aggregates | profile sheet | — | sort fixed super-like→score | 20 UI (API 100/500) |
| Matches | counterpart, status, standby #, unread | phone until accept | segment counts | match actions | — | segment filter client over paged data* | 20 UI (API 100/500) |
| Chat | messages, read ticks, phone banner post-accept | — | unread counts | — | — | — | history 50 UI, load-older (API 500/1000 — lower default) |
| Fees/Invoices | totals, rows, status | provider ids masked | owed/paid totals | invoice breakdown | invoice PDF Planned | status filter (backend param needed) | **add API pagination** (unbounded today) |
| Notifications | title/body/time/unread | data ids not displayed raw | unread badge | deep link | — | — | 20 UI (API 50/200) |
| Admin users | per sub-role DTO | per §5 | counts | detail drawer | PA/SEC export Planned | role + search server-side | 25 UI (API 100/500) |
| Admin shifts/disputes/invoices/audit | status, parties, amounts (role-gated) | chat content, rate | queue counts | detail | FIN/SEC CSV Planned | status filters server-side | 25 UI (API 100/500) |
| Metrics | KPI cards | — | rates % 1-decimal | card → filtered list | — | — | n/a aggregate |

\* Segment filtering over a single page can miscount; Phase 8 either fetches all pages
for counts or adds `status` param to `GET /matches/mine` (Backend change preferred).

**Pagination policy (never unlimited):** UI page sizes — feed/candidates/matches/
notifications 20, admin tables 25, chat history 50. API defaults should align
(feed 50→20 acceptable, chat 500→50, admin 100→25) and max caps stay ≤500 (chat ≤200).
Every list returns `X-Total-Count` (already most; add fees/invoices). Payload rule:
list DTOs carry only card fields; detail DTOs carry the rest. Server-side
filtering/sorting only — client never downloads a table to filter it. Images: photo
thumbnails server-resized when storage allows (Planned); client caps display size and
lazy-loads.

## 7. Risks & required changes (ranked)

- **R1 (High at first hire, Medium today):** bulk phone+rate in `GET /admin/users`.
  Mitigate now: UI page 25, no export; at hire: §5 DTOs + scope checks.
- **R2:** audit `details.phone` full number → last-4.
- **R3:** exact shift lat/lng in feed → round/omit pre-match.
- **R4:** stale `src/types/api.ts` (Candidate phone implication, missing
  counterpart fields, `completed` vs `hidden`, no `admin` role) → regenerate types
  from schemas in Phase 8; contract test FE types vs OpenAPI.
- **R5:** unbounded fees/invoices; `FeeOut.worker_id` → names + pagination.
- **R6:** free-form JSON (`Notification.data`, audit details) producer discipline +
  schema allowlist for notification data keys.
- **R7:** dispute counterparty blindness → existence/outcome notification; consented
  chat excerpt for support (Planned, audited).
- **R8:** `dev_otp` prod-config verification; UI renders only under `__DEV__`.
- **R9:** photo URLs public/unguessable-UUID — acceptable, disclose in privacy;
  signed URLs if abuse appears.
- **R10:** worker feed `lat/lng` query params may land in access logs → log scrubbing
  in prod config (Phase 7 note).
