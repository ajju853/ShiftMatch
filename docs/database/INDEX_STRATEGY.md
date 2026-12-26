# ShiftMatch — Index Strategy
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Implemented: ~30 indexed columns (coordinator count Phase 1) — FKs, phone unique, shift date/city, notification user/type, audit admin/action/target, invoice/payment provider_order_id, plus unique constraints listed in [DATABASE_DESIGN](DATABASE_DESIGN.md).
Gaps/Planned: composite indexes for feed (status,city,date), matches (shift,status), messages (match,created_at), notifications (user,read_at) — add with EXPLAIN evidence in Phase 3/6, not speculatively. N+1 fix (G11): joinedload/selectinload in admin users/candidates/feed stats; compute worker stats once per feed request. No index performance numbers claimed — none measured.
