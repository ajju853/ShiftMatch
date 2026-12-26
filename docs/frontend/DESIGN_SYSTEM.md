# ShiftMatch — Design System
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

**Conflict G13:** src/constants/theme.ts (indigo #4F46E5 primary, cyan secondary, amber accent; full palette 50–950, semantic colors+dark overrides, spacing 4px base, typography presets, radius, shadows 0–5, zIndex, animation, layout, breakpoints, accessibility min touch 44 / AA contrast) vs premium.ts + colors.ts (README palette blue #2563EB/green #059669). Phase 4 decides ONE winner, deletes loser; until then do not add tokens to both.
Rules: import tokens, no hardcoded values; button/input min height 48; card radius 12–16; semantic colors over palette in components; dark overrides defined in theme.ts (usage unverified). Typography system font (custom Inter Planned only if added).
