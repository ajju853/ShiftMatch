# OWASP Traceability — Phase 12

Mapping of audit coverage to OWASP ASVS 5.0 chapters, Top 10 (2025),
API Security Top 10 (2023), WSTG and MASVS. "Verified" = code-reviewed
and/or regression-tested in `backend/tests/test_phase12_security.py` or the
Phase 11 suite. This is an internal audit, not a pentest.

## ASVS 5.0 (chapter level)
| Ch | Area | Result |
|---|---|---|
| V1 | Encoding/sanitisation | Verified: JSON/RN text only, no HTML sinks, LIKE escaping (SEC-11) |
| V2 | Validation/business logic | Verified: strict DTOs, bounds, state machines, venue lock |
| V3 | Web frontend security | Fixed: headers/CSP/CORS, docs off in prod (SEC-02) |
| V4 | API & web service | Fixed: body caps, pagination, webhook shape (SEC-07/10/11) |
| V5 | File handling | Fixed: magic bytes, EXIF strip, polyglot truncation, size (SEC-11) |
| V6 | Authentication | Fixed: OTP + session lifecycle (SEC-03/04); admin MFA residual |
| V7 | Session management | Fixed: rotation+reuse family revoke, logout denylist, token_version |
| V8 | Authorization | Verified IDOR matrix; function-level guards fixed (SEC-07) |
| V9 | Self-contained tokens | Fixed: HS256 pin, iss/aud/exp/jti required |
| V10 | OAuth/OIDC | N/A (no OAuth) |
| V11 | Cryptography | HMAC-SHA256 webhook, SHA-256 token/OTP hashing with secret pepper; no custom crypto |
| V12 | Secure communication | HTTPS prod URL, HSTS, Android cleartext off; pinning residual |
| V13 | Configuration | Fixed: prod fail-closed (SEC-01); infra/ mismatch residual |
| V14 | Data protection | Fixed: DTO minimisation, log scrub, DPDP export/erasure (SEC-08/14) |
| V15 | Secure coding/architecture | Manual SAST clean; scanners unavailable (SEC-12) |
| V16 | Logging/error handling | Fixed: PII scrub, generic errors, audit log (tamper-evidence residual) |
| V17 | WebRTC | N/A |

## OWASP Top 10 (2025) / API Top 10
| Risk | Coverage |
|---|---|
| Broken access control / API1 BOLA, API5 function-level | IDOR matrix test, ownership 404s (SEC-07) |
| Cryptographic failures | Prod secret guard, token hashing, HMAC (SEC-01/03) |
| Injection | ORM-only, LIKE escape, stored-XSS inert test (SEC-11) |
| Insecure design | Threat model, marketplace isolation, fraud queue |
| Security misconfiguration | SEC-01/02 fixed; infra/ residual documented |
| Vulnerable components | SBOM+licenses; pip-audit/npm audit NOT RUN (blocked) (SEC-12) |
| Auth failures / API2 | OTP + session fixes (SEC-03/04) |
| Software/data integrity | Webhook signature/idempotency; dependency pinning residual |
| Logging/monitoring failures | Audit log, scrubbed logs; alerting is Phase 15 |
| SSRF | No user-controlled server-side fetch; fixed provider endpoints |
| API3 property-level authz (mass assignment/excessive data) | extra=forbid + DTO allowlists (SEC-05/08) |
| API4 unrestricted resource consumption | Body/frame/pagination/rate limits (SEC-02/06/11) |
| API6 sensitive business flows | OTP/payment/accept abuse controls; CAPTCHA residual |
| API7 SSRF / API8 misconfig / API9 inventory | Above; docs/OpenAPI dev-only |
| API10 unsafe API consumption | Provider responses treated as untrusted (webhook shape) |

## WSTG / MASVS notes
WSTG areas exercised via tests: auth (OTP/session), authz (IDOR), input
validation (fuzz Phase 11 + injection), error handling, business logic
(state guards), client-side (no HTML sinks). Not run: DAST, TLS scanning,
browser exploitation — staging pentest required.
MASVS: storage (Keychain, allowBackup=false; AsyncStorage profile residual),
crypto (platform), auth (OTP+JWT), network (cleartext off, NSC; pinning
residual), platform interaction (no exported components beyond launcher,
no WebView), code quality (release signing via env), resilience (no
root/tamper detection — accepted for v1).
