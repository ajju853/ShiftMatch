#!/usr/bin/env python3
"""Phase 13 matching-algorithm microbenchmark.

Times app.services.compatibility_score over N synthetic shifts (the feed
scores EVERY open future shift in the worker's city, then sorts), plus
the sort itself. Pure CPU, no DB (show_up_rate precomputed, as feed does).
  cd backend && .venv/bin/python ../scripts/perf/algorithm_bench.py
"""
import json
import random
import statistics
import sys
import time
from datetime import date, time as dtime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "backend"))
from app.models import Shift, ShiftCategory, ShiftStatus, User, Role
from app.services import compatibility_score

AREAS = ["Baner", "Hinjewadi", "Kothrud", "Kharadi", "Wakad", "Aundh"]
SKILLS = ["promoter", "english", "hindi", "sales", "hospitality"]


def make(n, rng):
    worker = User(id="w", phone="+919900000000", role=Role.worker,
                  city="Pune", area="Baner", skills=["promoter", "english"],
                  languages=["hindi", "marathi", "english"],
                  expected_day_rate_inr=1200)
    shifts = [Shift(
        id=f"s{i}", employer_id="e", title=f"shift {i}",
        category=ShiftCategory.promoter,
        date=date.today() + timedelta(days=1 + i % 30),
        start_time=dtime(10), end_time=dtime(18), city="Pune",
        area=AREAS[i % len(AREAS)], lat=18.55, lng=73.78,
        pay_inr=rng.choice([800, 1000, 1200, 1500]), slots=5,
        required_skills=rng.sample(SKILLS, 2),
        language=rng.choice(["hindi", "marathi", "english"]),
        status=ShiftStatus.open) for i in range(n)]
    return worker, shifts


def main():
    rng = random.Random(42)
    out = []
    for n in (100, 500, 1000, 5000, 10000, 20000, 50000):
        worker, shifts = make(n, rng)
        reps = 5 if n <= 5000 else 3
        score_ms, total_ms = [], []
        for _ in range(reps):
            t0 = time.perf_counter()
            scored = [(compatibility_score(None, worker, s, 18.559, 73.787,
                                            show_up_rate=0.9,
                                            _stats_known=True), s)
                      for s in shifts]
            t1 = time.perf_counter()
            scored.sort(key=lambda p: p[0], reverse=True)
            t2 = time.perf_counter()
            score_ms.append((t1 - t0) * 1000)
            total_ms.append((t2 - t0) * 1000)
        row = {"shifts_scored": n, "reps": reps,
               "score_median_ms": round(statistics.median(score_ms), 2),
               "score_plus_sort_median_ms": round(statistics.median(total_ms), 2),
               "us_per_shift": round(statistics.median(score_ms) * 1000 / n, 2)}
        out.append(row)
        print(json.dumps(row))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
