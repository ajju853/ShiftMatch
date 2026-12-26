# ShiftMatch — Algorithm Design (Compatibility Score)
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Implemented services.py compatibility_score; feed live score + candidate score frozen at swipe (super-like first). Range 0–100, 1 decimal, cap 100.
| Component | Max | Rule |
|---|---|---|
| Skills | 35 | 35×|required∩worker|/|required| normalised; no required→25 neutral |
| Area/distance | 25 | Same area→25; else haversine ≤2km 25, ≤5 20, ≤10 12, ≤20 6, >20 0; no coords→8 |
| Pay | 20 | pay≥expected→20; below 20×pay/expected; unset→12 |
| Language | 10 | Match→10; shift none→6; mismatch→0 |
| Reliability | 10 | 10×show_up_rate; no history→7 neutral |
Worked example: Baner same-area, skill+pay+language match, new worker = 35+25+20+10+7=97 (feed test asserts >80 and ordering).
Cold start neutrals keep newcomers visible. Edge: free-text skills ("Promoter"≠"promoting") taxonomy Planned; area string equality; swipe score lacks coords so may differ from feed; lifetime reliability (one no-show costs 10) — recency/Bayesian smoothing considered, not changed silently; tie order unspecified — secondary sort Planned.
Fairness: no gender/age/religion/caste/photo inputs; ratings excluded (bias); explainable components in UI Planned; audit distribution once real data exists.
Also: standby ordering = accept order + promotion; expiration 48h/shift-start; conflict = interval overlap on confirmed/matched; admin metrics = direct DB aggregates (no ML). Performance: feed scores in Python, stats N+1 G11 — optimise Phase 3/6 with measurement.
