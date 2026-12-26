# ShiftMatch — Algorithm Design (Compatibility Score)

Implemented in `backend/app/services.py:compatibility_score`. Used twice: worker feed
ranking (live score per shift) and candidate ranking (score frozen on the match at
swipe time, super-like first). Range 0–100, rounded to 1 decimal, capped at 100.

## Formula (exact)

| Component | Max | Rule |
|---|---|---|
| Skills | 35 | 35 × |required ∩ worker skills| / |required| (case/space-normalised). No required skills → neutral 25 |
| Area / distance | 25 | Same area string (normalised) → 25. Else if worker lat/lng (feed query) and shift lat/lng present: haversine ≤2 km→25, ≤5→20, ≤10→12, ≤20→6, >20→0. Else → 8 |
| Pay | 20 | pay ≥ expected_day_rate → 20; below → 20 × pay/expected. Expected unset → neutral 12 |
| Language | 10 | Shift language in worker languages → 10; shift has no language → 6; mismatch → 0 |
| Reliability | 10 | 10 × show_up_rate (attended/(attended+no_show)); no history → neutral 7 |

```python
def compatibility_score(db, worker, shift, worker_lat=None, worker_lng=None):
    score = 0
    required = norm(shift.required_skills)
    score += 35 * len(required & norm(worker.skills)) / len(required) if required else 25
    if same_area(worker.area, shift.area): score += 25
    elif coords_available: score += distance_band(haversine_km(...))  # 25/20/12/6/0
    else: score += 8
    if worker.expected_day_rate_inr:
        score += 20 if shift.pay_inr >= expected else 20 * shift.pay_inr / expected
    else: score += 12
    score += (10 if shift.language in norm(worker.languages) else 0) if shift.language else 6
    rate = show_up_rate(worker)          # None for new workers
    score += 10 * rate if rate is not None else 7
    return round(min(score, 100), 1)
```

Worked example (test fixture): same area Baner, skill match, pay above expected,
language match, new worker → 35+25+20+10+7 = 97; feed test asserts >80 and that a
far/low-pay/language-mismatch shift ranks below (`backend/tests/test_shifts.py`).

## Cold start
New worker neutrals (skills 25 if unspecified, pay 12, reliability 7) keep newcomers
visible instead of buried — deliberate: supply must not starve before first shift.
New employer/shift with no required skills/language gets mid scores for everyone;
ranking then driven by area/pay/reliability. Encourage complete profiles in UI.

## Edge cases (current behaviour)
- Expected rate 0/unset → neutral 12 (no divide-by-zero). Pay far below expected →
  approaches 0 but never negative. Skills are free-text: "Promoter" vs "promoting"
  do not match — a controlled skill taxonomy is Planned.
- Area is string equality: "Baner" vs "Baner, Pune" misses the 25 and falls to
  distance/8. Normalise area to a corridor list at profile/shift creation (Planned).
- Worker coords only from feed query params; swipe-time score has no coords, so
  candidate score may differ from feed score for the same pair.
- Reliability uses lifetime rate: one early no-show (0.0) costs the full 10 until
  attended shifts accumulate; consider recency weighting / Bayesian smoothing
  (e.g. (attended+3)/(total+4)) once data exists. Do not change silently — employers
  see show_up_rate raw.
- Ties: feed sort is stable by DB return order (unspecified); candidate ties likewise.
  Add secondary sort (date, pay, created_at) Planned.

## Fairness / safety
No gender, age, religion, caste or photo inputs — by design, and event-market gendered
pricing must not enter ranking. Language/area are job-relevant. Reliability reflects
attendance only, not ratings (ratings can encode bias). Score is shown to workers on
cards and to employers per candidate; keep components explainable ("near you, skill
match, pay matches") in UI copy — Planned. Audit score distribution by area/language
once real data exists; a corridor with poor supply must not be systematically buried.

## Performance
Feed scores every open same-city shift in Python and queries stats per shift
(user_stats) — N+1. Launch scale OK; next step: compute worker stats once per request,
pre-filter in SQL, cache. Availability/conflict filtering (FR-024) and expiration
(FR-025) will join the feed pipeline when merged.
