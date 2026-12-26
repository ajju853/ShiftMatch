# ShiftMatch — Role Permission Matrix

> Capabilities × 6 roles. **Implemented** enforcement: Worker/Employer/Platform Admin
> via `deps.require_role` / `require_admin` + ownership checks. Support/Finance/Security
> are the designed target (Master Spec §2.1: implement at first non-owner admin;
> Phase 8 UI is capability-driven so this is a data change). ✓ allowed · — denied ·
> own = own records only · pair = matched counterpart.

## 1. Auth & account

| Capability | W | E | PA | SUP | FIN | SEC | Endpoint / enforcement |
|---|---|---|---|---|---|---|---|
| Request/verify OTP | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `POST /auth/otp/*` public, rate-limited |
| Refresh/logout | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `POST /auth/refresh|logout` rotation |
| View/edit own profile | own | own | own | own | own | own | `GET/PATCH /me`, role-scoped fields 422 |
| Upload own photo | own | own | own | own | own | own | `POST /me/photo` ≤2MB jpg/png/webp |
| Delete own account | own | own | —* | —* | —* | —* | `DELETE /me`; *admin deletion via PA process, not self-serve (protect audit chain) |
| Assign roles/scopes | — | — | ✓ | — | — | — | Planned `admin_scope`; today seed/DB only |

## 2. Marketplace

| Capability | W | E | PA | SUP | FIN | SEC | Endpoint |
|---|---|---|---|---|---|---|---|
| Browse scored feed | ✓ | — | — | — | — | — | `GET /shifts` worker |
| View shift detail | ✓ | own+open | ✓ | ✓ | — | ✓ | `GET /shifts/{id}` auth; hidden/cancelled 404 rule |
| Create/edit/cancel shift | — | own | moderate | hide | — | moderate | `POST/PATCH /shifts`, cancel, admin moderate |
| Swipe like/pass/super | ✓ | — | — | — | — | — | `POST /shifts/{id}/swipe` worker |
| View candidates | — | own shift | ✓ | ✓ mask | — | ✓ | `GET /shifts/{id}/candidates` owner |
| Accept/reject candidate | — | own | — | — | — | — | `POST /matches/{id}/accept|reject` |
| Reconfirm / cancel match | own | cancel own | — | — | — | — | `POST /matches/{id}/reconfirm|cancel` |
| Mark attendance | — | own | — | — | — | — | `POST /matches/{id}/attendance` |
| Rate counterpart | pair | pair | — | — | — | — | `POST /matches/{id}/rating` |
| Chat read/send | pair matched+ | pair matched+ | — | —† | — | — | `/matches/{id}/messages`, WS; †consented excerpt Planned |
| See counterpart phone | pair post-accept | pair post-accept | ✓ | mask | — | ✓ | `MatchOut.counterpart_phone` |
| Availability CRUD | own | — | — | — | — | — | `/me/availability` worker |
| Notifications/prefs | own | own | own | own | own | own | `/notifications*` |

## 3. Money

| Capability | W | E | PA | SUP | FIN | SEC | Endpoint |
|---|---|---|---|---|---|---|---|
| View fees | — | own | ✓ | — | ✓ | — | `GET /employer/fees` |
| View invoices | — | own | ✓ | — | ✓ | — | `GET /employer/invoices`, `GET /admin/invoices` |
| Pay invoice | — | own | — | — | — | — | `POST .../pay/initiate` idempotent |
| Request refund | — | own paid | — | — | — | — | `POST .../refund/request` |
| Approve refund | — | — | ✓ | — | ✓ | — | `POST /admin/invoices/{id}/refund/approve` |
| Process refund | — | — | ✓ | — | ✓‡ | — | `.../refund/process`; ‡maker-checker: processor ≠ approver when team ≥2 |
| Revenue metrics/export | — | — | ✓ | — | ✓ | — | `GET /admin/metrics` (scoped variant), CSV Planned |

## 4. Admin & safety

| Capability | W | E | PA | SUP | FIN | SEC | Endpoint |
|---|---|---|---|---|---|---|---|
| Metrics dashboard | — | — | full | queues | revenue | abuse | `GET /admin/metrics` |
| List/search users | — | — | ✓ full | mask, exact-search | billing mask | ✓ no-rate | `GET /admin/users` |
| Suspend user | — | — | ✓ | — | — | ✓ | `POST /admin/users/{id}/suspend` (admins immune) |
| Unsuspend | — | — | ✓ | ✓ | — | ✓ | `.../unsuspend` |
| Verify employer | — | — | ✓ | — | — | — | `POST /admin/employers/{id}/verify` |
| Moderate shift hide/unhide/cancel | — | — | ✓ | hide | — | ✓ | `POST /admin/shifts/{id}/moderate` |
| Create dispute | own | own | — | — | — | — | `POST /disputes` |
| Resolve dispute | — | — | ✓ | ✓ | — | read | `POST /admin/disputes/{id}/resolve` |
| Audit log read | — | — | ✓ | own | finance | ✓ | `GET /admin/audit-logs` |
| Audit/user/finance export | — | — | ✓ | — | finance | audit | Planned; export action itself audited |
| Report/block user | Planned | Planned | queue | queue | — | queue | CHAT-004, no API |

## 5. Implementation plan for sub-roles (when triggered)

1. Migration: `users.admin_scope` enum nullable (`platform|support|finance|security`),
   backfill existing admins `platform`; check constraint scope ⇒ role=admin.
2. `deps.require_scope(*scopes)`; PA scope passes all admin checks (superuser) but
   remains audit-logged; every `/admin/*` route annotated from §3–4 tables.
3. Masked DTOs (`DATA_VISIBILITY_MATRIX.md` §5) selected by scope in list/detail.
4. `GET /me` returns `admin_scopes`/capabilities; UI nav/actions already capability-
   driven from Phase 8.
5. Tests: authorization matrix (each scope × each admin endpoint = allow/403),
   masking contract tests (no phone/rate keys in SUP/FIN payloads), maker-checker
   refund test, search-audit test.
6. Ops: scope assignment only by PA, reason required, audit-logged; quarterly access
   review note in runbook; immediate scope revocation = suspend + token revoke path
   (verify refresh-token revocation on suspend — Backend check required).

## 6. Negative rules (explicit denies to test)

Worker cannot: post shift, see candidates/fees, chat pre-match, see employer phone
pre-accept, access any `/admin/*`. Employer cannot: swipe, see worker phone/rate
pre-accept, touch another employer's shift/candidates/invoices (403/404), mark
attendance on others' matches. Admin (any scope) cannot: chat as user, rate, swipe,
pay employer's invoice, delete audit rows, suspend another admin. Suspended user:
all authenticated endpoints 403. Deleted user: tokens revoked, login = new account
flow only.
