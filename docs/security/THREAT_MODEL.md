# ShiftMatch — Threat Model (Phase 12)

Date: 2026-12-26. System: FastAPI monolith (SQLite dev / Postgres prod),
RN Android + web client, OTP phone auth, employer fee payments
(Razorpay-shaped), MSG91 SMS, FCM push, local/S3 photo storage.
Assets: phone numbers (identity), worker location, chat content, shift
venue coordinates, GSTIN, fee/invoice money state, admin capability,
OTP/session tokens, device tokens.

## Actors
- **Worker / Employer** (authenticated, mutually distrusting marketplace sides)
- **Platform admin** (single role today; sub-roles designed, not built)
- **Unauthenticated attacker** (OTP abuse, enumeration, webhook forgery)
- **Malicious insider / compromised admin** (bulk PII, fee manipulation)
- **Network attacker** (MITM if cleartext/logging leaks tokens)
- **Supply-chain attacker** (dependency substitution, old RN/jose)

## Trust boundaries
Client ↔ API (Bearer JWT, 30min access + rotating refresh) · API ↔ DB ·
API ↔ providers (MSG91/Razorpay/FCM/S3, keys in env) · webhook ingress
(HMAC) · WS chat (token query) · photo upload → public URL · admin API.

## STRIDE summary
| Threat | Example | Controls (Phase 12) | Residual |
|---|---|---|---|
| Spoofing | Forge admin JWT with dev secret; OTP brute force | Prod fail-closed secrets, HS256+iss/aud pin, OTP caps+IP throttle+supersede+consume | Distributed SMS abuse; admin MFA absent |
| Tampering | Mass assignment, fee/invoice state flips, webhook replay | extra=forbid DTOs, state machines, HMAC+amount+idempotency+terminal guard, audit log | Audit log not tamper-evident |
| Repudiation | Admin waives fee / suspends without trace | write_audit on admin actions, phone masked | Single admin, no dual control |
| Info disclosure | Phone harvesting pre-match, venue triangulation, log PII | DTO field control, area-centroid distance, log scrubbing, export own-only | Public photo URLs; proxy query logs |
| DoS | Body/frame floods, OTP bombing, unbounded lists | 3MB cap, WS frame cap, pagination caps, rate limits | In-memory limiter, single process |
| Elevation | Worker→admin, IDOR to other employer, WS after suspend | Role deps, ownership checks (404), per-frame WS recheck, token_version | Sub-roles not yet built |

## Marketplace isolation matrix (verified by tests)
Worker↔worker: no profile/phone/chat/match access. Employer↔employer: no
shift/candidate/invoice/fee access. Cross-role: worker cannot reach
employer/admin surfaces and vice versa. Pair-only: chat, phone reveal
(post-accept), check-in. Admin: everything except chat content (no endpoint
— keep it that way). Suspended/deleted/logged-out tokens: dead everywhere
except DPDP export/erasure while suspended.

## Abuse cases to watch at launch
Fake employer harvesting worker phones via mass accept (mitigate: verified
employers, accept rate review, report/block, fraud queue); worker no-show
rings (show-up rate, fraud signals); fee avoidance off-platform (product);
OTP pumping for SMS cost (provider caps); photo abuse (moderation queue —
not built; report flow exists).
