# ShiftMatch — Architecture Decision Records

Format: context → decision → consequences. Product decisions also in DECISION_LOG.md.

## ADR-001 Employer pays per attended shift; workers never pay
Context: Indian blue-collar fee = scam signal; agencies charge 8–25%.
Decision: flat ₹149–₹249 (default 199) on attendance only; config-validated range.
Consequences: revenue tied to show-up; ledger + collection needed; no worker monetisation ever.

## ADR-002 No wage routing in v1
Context: payroll/GST/classification burden killed managed models' margins.
Decision: employer pays worker directly; ShiftMatch keeps fee ledger only.
Consequences: same-day-pay trust must be set by card copy + ratings; revisit only with legal/CA advice.

## ADR-003 FastAPI + SQLAlchemy (sync) + PostgreSQL/SQLite
Context: solo Python developer, near-zero budget, fast iteration.
Decision: single FastAPI service, sync SQLAlchemy, Postgres prod / SQLite dev, Alembic.
Consequences: simple ops; feed scoring in Python and single-instance WS are known limits.

## ADR-004 Phone OTP only, JWT access + rotating refresh
Context: email/password kills worker conversion; OTP cost matters (MSG91 ₹0.25).
Decision: +91 OTP, 30-min access, 30-day rotating refresh with server-side revocation,
separate Keychain services per token.
Consequences: MSG91/DLT dependency; long sessions reduce OTP spend; token theft window bounded.

## ADR-005 One users table with role enum
Context: worker/employer share auth/profile/ratings/chat.
Decision: single table, role fixed at signup (admin being added).
Consequences: dual-role users need two numbers; profile patch must become role-aware (G8).

## ADR-006 Swipe creates pending match; standby bench for reliability
Context: no-show is the top risk; overbooking destroys trust.
Decision: like → pending_employer; accept → matched or standby; cancel auto-promotes.
Consequences: employer must act (no instant booking); standby UX/notifications critical.

## ADR-007 Compatibility score is transparent rules, not ML
Context: no training data; explainability/fairness; cold start.
Decision: 35/25/20/10/10 weighted rules with neutral cold-start values.
Consequences: free-text skills/area quality caps accuracy; taxonomy + smoothing later.

## ADR-008 Chat only after employer accept
Context: pre-match chat enables spam/bypass/harassment.
Decision: REST+WS gated to matched/confirmed/attended pair.
Consequences: coordination starts later; phone leak G1 undermines intent — fix.

## ADR-009 React Native + react-native-web, custom TabContainer
Context: one codebase for Android-first + web demo; existing UI investment.
Decision: RN 0.73.4 + TS strict + Zustand; custom tabs over full navigation lib use.
Consequences: android/ios folders still missing; RN upgrade debt; web mocks to maintain.

## ADR-010 Fee ledger before payment gateway
Context: validate willingness to pay before gateway/KYC overhead.
Decision: `fees` ledger with owed/paid/waived; Razorpay sandbox in Phase 2.
Consequences: manual collection/ageing risk; unique match_id keeps idempotency anchor.
