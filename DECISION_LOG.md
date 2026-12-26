# ShiftMatch — Decision Log
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

| Date | Decision | By |
|---|---|---|
| 2026-12-26 | Build ShiftMatch end-to-end in same repo; Ajju approves big decisions/spend | Ajju |
| 2026-12-26 | Phase-wise execution, gate evidence before next phase | Ajju |
| 2026-12-26 | Beachhead Pune × event/promoter; workers never pay; employer ₹149–249/attended (default 199) | Research + Ajju direction |
| 2026-12-26 | No wage routing v1; sandbox payments, FCM stub, dev OTP until onboarding | Coordinator |
| 2026-12-26 | Phase 1 gate PASS (45 tests); contract findings G1/G2/G9/G10 carried to Phase 3 | Coordinator |
| Pending | /api/v1 versioning ADR-010 | Phase 3 |
| Pending | Design token winner G13 | Phase 4 |

## 2026-12-26 — Standing autonomy directive (Ajju)
Coordinator has complete ownership; no step-by-step prompting expected. Discover gaps,
add justified features, skip unjustified with reasoning, test/optimize proactively.
Stop only for genuine Ajju blockers. READY verdict only with evidence.

## 2026-12-26 — UI direction: Tinder-style Discover (Ajju)
Ajju saw Phase 8 screenshots: "mujhe is se bhi achha UI chahiye, same like Tinder."
Worker Discover = premium full-screen swipe cards (immersive, drag physics, stamps,
action row, stack peek, match celebration), quality reference only, no copying
Tinder design/branding. Premium polish app-wide. Phase 8 refinement.

## 2026-12-26 — World-class redesign reference + worker Premium EXCLUDED
New reference board docs/ui/reference/image-dc74c420.png (dark navy/purple premium,
"Work Smarter. Earn Better."). Redesign significantly better, do not copy.
CONFLICT: reference shows worker "Upgrade to Premium/Go Premium" — NOT implemented,
workers never pay (standing business rule). Light+dark themes where useful.

## 2026-12-26 — Redesign implementation decisions (UI team)
Dark navy/purple is the primary identity (light toggle not wired; semantic tokens
make it a future token swap). Reference "Boost" action omitted: super-like already
has the honest backend effect (employer candidate list sorts super-like first),
so a separate boost would be a dead/duplicate button. "Trending" badge rendered as
"Top match" derived from real match score ≥85 — no invented popularity.
