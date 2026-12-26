# ShiftMatch — State Management
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Zustand: authStore (user/role/status; tokens Keychain separate keys shiftmatch.access_token/refresh_token — overwrite bug fixed, Jest regression), swipeStore (feed+index), matchStore (matches/reconfirm/cancel/rating), chatStore (rooms/messages/WS), employerStore (shifts/candidates/attendance/fees). Persistence: tokens Keychain, user AsyncStorage cache; other stores in-memory, server is truth — refetch on focus/after mutation. Planned: notificationStore, adminStore (Phase 4). No offline queue claimed.
