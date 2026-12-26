# ShiftMatch — Navigation Design
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Launch: session check (Keychain + GET /me, refresh on 401) → role tabs (worker/employer) or Auth (Login→OTP→RoleSelection for new users, re-verify same OTP). Custom TabContainer with per-tab sub-route stacks; chat reachable from match; logout revokes + clears tokens. Planned: admin tab set by role=admin, notifications tab/badge, settings stack. Deep links Planned (Android Phase 5).
