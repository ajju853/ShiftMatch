#!/usr/bin/env python3
"""Phase 13 perf seed: deterministic throwaway SQLite dataset.

LOCAL ONLY. Refuses non-SQLite URLs. Data is fictional (perf-* ids,
+9199xxxxxxx phones) but is_seed=False / seed_key=None on purpose so
/admin/metrics default (seed-excluded) path measures production-shaped
counts. NEVER point this at a real database.

Usage (from repo root):
  backend/.venv/bin/python scripts/perf/seed_perf.py \
      --db /tmp/perf13/perf.db --manifest /tmp/perf13/manifest.json
Defaults: 5000 workers, 500 employers, 5000 open Pune shifts,
20000 base matches + hot shift (500 pending candidates) + accept pool,
2000 messages on one match, 1000 notifications for one worker.
"""
import argparse
import json
import os
import random
import sys
import time
from datetime import date, datetime, time as dtime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

AREAS = ["Baner", "Hinjewadi", "Kothrud", "Koregaon Park", "Viman Nagar",
         "Kharadi", "Magarpatta", "Hadapsar", "Wakad", "Aundh",
         "Shivajinagar", "Camp", "Pimpri", "Katraj", "Wagholi"]
SKILLS = ["promoter", "english", "hindi", "sales", "hospitality",
          "warehouse", "retail", "usher", "cashier", "driving"]
LANGS = ["hindi", "marathi", "english"]
CATEGORIES = ["promoter", "usher", "event_hospitality", "cafe",
              "warehouse", "retail", "other"]


def chunks(rows, n=2000):
    for i in range(0, len(rows), n):
        yield rows[i:i + n]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--db", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--workers", type=int, default=5000)
    ap.add_argument("--employers", type=int, default=500)
    ap.add_argument("--shifts", type=int, default=5000)
    ap.add_argument("--matches", type=int, default=20000)
    ap.add_argument("--hot-candidates", type=int, default=500)
    ap.add_argument("--accept-pool", type=int, default=8000)
    ap.add_argument("--swipe-pool", type=int, default=8000)
    ap.add_argument("--hot-messages", type=int, default=2000)
    ap.add_argument("--hot-notifications", type=int, default=1000)
    ap.add_argument("--seed", type=int, default=42)
    args = ap.parse_args()

    db_path = Path(args.db).resolve()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    for suffix in ("", "-wal", "-shm", "-journal"):
        p = Path(str(db_path) + suffix)
        if p.exists():
            p.unlink()
    os.environ["DATABASE_URL"] = f"sqlite:///{db_path}"
    os.environ.setdefault("ENV", "dev")
    sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "backend"))

    from sqlalchemy import insert
    from app.database import Base, engine
    from app import models as m

    t0 = time.perf_counter()
    Base.metadata.create_all(bind=engine)
    rng = random.Random(args.seed)
    today = datetime.now(ZoneInfo("Asia/Kolkata")).date()
    now = datetime.now(timezone.utc)
    W, E, S = args.workers, args.employers, args.shifts

    def wid(i): return f"perf-w-{i:05d}"
    def eid(i): return f"perf-e-{i:04d}"
    def sid(i): return f"perf-s-{i:05d}"

    users = []
    for i in range(W):
        users.append(dict(
            id=wid(i), phone=f"+9199{i:08d}", role=m.Role.worker,
            name=f"Perf Worker {i}", city="Pune", area=AREAS[i % len(AREAS)],
            skills=rng.sample(SKILLS, 3), languages=rng.sample(LANGS, 2),
            expected_day_rate_inr=rng.choice([900, 1000, 1200, 1500]),
            is_suspended=False, is_verified=False, is_seed=False,
            cancellation_count=0, late_cancellation_count=0, token_version=0,
            created_at=now - timedelta(days=rng.randint(1, 90))))
    for i in range(E):
        users.append(dict(
            id=eid(i), phone=f"+9188{i:08d}", role=m.Role.employer,
            name=f"Perf Employer {i}", city="Pune", area=AREAS[i % len(AREAS)],
            business_name=f"Perf Events {i}", business_type="agency",
            skills=[], languages=["hindi", "english"],
            is_suspended=False, is_verified=(i % 3 == 0), is_seed=False,
            cancellation_count=0, late_cancellation_count=0, token_version=0,
            created_at=now - timedelta(days=rng.randint(1, 90))))
    users.append(dict(
        id="perf-admin", phone="+917700000001", role=m.Role.admin,
        name="Perf Admin", city="Pune", skills=[], languages=[],
        is_suspended=False, is_verified=True, is_seed=False,
        cancellation_count=0, late_cancellation_count=0, token_version=0,
        created_at=now - timedelta(days=90)))

    shifts = []
    for i in range(S):
        shifts.append(dict(
            id=sid(i), employer_id=eid(i % E),
            title=f"Perf shift {i}", category=m.ShiftCategory(CATEGORIES[i % 7]),
            description="Perf seed shift", date=today + timedelta(days=1 + (i % 30)),
            start_time=dtime(10, 0), end_time=dtime(18, 0), city="Pune",
            area=AREAS[i % len(AREAS)], lat=18.55 + (i % 100) * 0.001,
            lng=73.78 + (i % 100) * 0.001,
            pay_inr=rng.choice([800, 1000, 1200, 1500, 2000]), slots=5,
            required_skills=rng.sample(SKILLS, 2),
            language=rng.choice(LANGS), status=m.ShiftStatus.open,
            late_cancellation=False, seed_key=None,
            created_at=now - timedelta(days=rng.randint(0, 14))))

    statuses = ([m.MatchStatus.pending_employer] * 40 + [m.MatchStatus.matched] * 15
                + [m.MatchStatus.confirmed] * 15 + [m.MatchStatus.attended] * 15
                + [m.MatchStatus.no_show] * 5 + [m.MatchStatus.cancelled] * 10)
    matches, swipes, pairs = [], [], set()
    per_block = args.matches // 4
    mid = 0
    for b in range(4):
        for i in range(per_block):
            s = i % S
            w = (i + b * (W // 4)) % W
            if (w, s) in pairs:
                continue
            pairs.add((w, s))
            st = statuses[rng.randrange(len(statuses))]
            matches.append(dict(
                id=f"perf-m-{mid:06d}", shift_id=sid(s), worker_id=wid(w),
                employer_id=eid(s % E), status=st,
                score=round(rng.uniform(20, 100), 1), super_like=(mid % 17 == 0),
                late_cancellation=False, checkin_location_consent=False,
                created_at=now - timedelta(days=rng.randint(0, 14),
                                           minutes=rng.randint(0, 1400))))
            swipes.append(dict(
                id=f"perf-sw-{mid:06d}", worker_id=wid(w), shift_id=sid(s),
                action=m.SwipeAction.like,
                created_at=now - timedelta(days=rng.randint(0, 14)),
                updated_at=now))
            mid += 1
    base_matches = len(matches)

    # Hot shift 0: many pending candidates for GET /shifts/{id}/candidates
    hot = 0
    for w in range(W):
        if hot >= args.hot_candidates:
            break
        if (w, 0) in pairs:
            continue
        pairs.add((w, 0))
        matches.append(dict(
            id=f"perf-m-hot-{hot:04d}", shift_id=sid(0), worker_id=wid(w),
            employer_id=eid(0), status=m.MatchStatus.pending_employer,
            score=round(rng.uniform(20, 100), 1), super_like=(hot % 13 == 0),
            late_cancellation=False, checkin_location_consent=False,
            created_at=now - timedelta(hours=hot % 48)))
        hot += 1

    # Accept pool: pending matches, <=4 per shift (slots=5), a worker never
    # gets two pool matches on the same date (accept conflict guard).
    accept_pool, per_shift = [], {}
    # Pre-seed with base matched/confirmed (worker, date) so accept-pool
    # accepts are not legitimately 409-blocked by the conflict guard.
    shift_date = {sh["id"]: sh["date"] for sh in shifts}
    worker_dates = {(int(x["worker_id"].split("-")[-1]), shift_date[x["shift_id"]])
                    for x in matches
                    if x["status"] in (m.MatchStatus.matched,
                                       m.MatchStatus.confirmed)}
    k = 0
    while len(accept_pool) < args.accept_pool and k < args.accept_pool * 20:
        s = 100 + (k % (S - 100))
        w = (k * 7) % W
        k += 1
        d = shifts[s]["date"]
        if (w, s) in pairs or per_shift.get(s, 0) >= 4 or (w, d) in worker_dates:
            continue
        pairs.add((w, s)); per_shift[s] = per_shift.get(s, 0) + 1
        worker_dates.add((w, d))
        match_id = f"perf-m-acc-{len(accept_pool):05d}"
        matches.append(dict(
            id=match_id, shift_id=sid(s), worker_id=wid(w),
            employer_id=eid(s % E), status=m.MatchStatus.pending_employer,
            score=round(rng.uniform(30, 100), 1), super_like=False,
            late_cancellation=False, checkin_location_consent=False,
            created_at=now - timedelta(hours=1)))
        accept_pool.append({"match_id": match_id, "employer_id": eid(s % E),
                            "worker_id": wid(w), "shift_id": sid(s)})

    # Swipe pool: (worker, shift) pairs with no swipe/match yet.
    swipe_pool, k = [], 0
    while len(swipe_pool) < args.swipe_pool and k < args.swipe_pool * 20:
        w = k % W
        s = (k * 11 + 37) % S
        k += 1
        if (w, s) in pairs:
            continue
        pairs.add((w, s))
        swipe_pool.append({"worker_id": wid(w), "shift_id": sid(s)})

    # Hot chat match (matched) + messages; hot notifications worker.
    chat_match = next(x for x in matches if x["status"] == m.MatchStatus.matched)
    messages = [dict(
        id=f"perf-msg-{i:05d}", match_id=chat_match["id"],
        sender_id=chat_match["worker_id"] if i % 2 == 0 else chat_match["employer_id"],
        body=f"Perf message {i} " + "x" * 40, client_msg_id=f"perf-{i}",
        read_at=None if i >= args.hot_messages - 50 else now,
        created_at=now - timedelta(minutes=args.hot_messages - i))
        for i in range(args.hot_messages)]
    notifs = [dict(
        id=f"perf-n-{i:05d}", user_id=wid(1), type="match_updates",
        title="Perf notification", body="Perf body " + "y" * 30,
        data={"match_id": chat_match["id"]}, push_status="no_device",
        read_at=None if i % 2 == 0 else now,
        created_at=now - timedelta(minutes=i))
        for i in range(args.hot_notifications)]
    ratings = [dict(
        id=f"perf-r-{i:05d}", match_id=matches[i]["id"],
        rater_id=matches[i]["employer_id"], ratee_id=matches[i]["worker_id"],
        stars=1 + (i % 5), created_at=now - timedelta(days=1))
        for i in range(0, min(5000, base_matches))]
    fees = [dict(
        id=f"perf-f-{i:05d}", match_id=matches[i]["id"],
        shift_id=matches[i]["shift_id"], employer_id=matches[i]["employer_id"],
        worker_id=matches[i]["worker_id"], amount_inr=199,
        status=m.FeeStatus.paid if i % 2 else m.FeeStatus.owed,
        created_at=now - timedelta(days=1))
        for i in range(0, min(2000, base_matches))]
    prefs = [dict(user_id=u["id"], push_enabled=True, new_candidate=True,
                  match_updates=True, reminders=True, fee_alerts=True,
                  dispute_alerts=True, updated_at=now) for u in users]

    with engine.begin() as conn:
        for table, rows in [(m.User, users), (m.Shift, shifts),
                            (m.Match, matches), (m.Swipe, swipes),
                            (m.Message, messages), (m.Notification, notifs),
                            (m.Rating, ratings), (m.Fee, fees),
                            (m.NotificationPreference, prefs)]:
            keys = set().union(*(r.keys() for r in rows)) if rows else set()
            rows = [{k: r.get(k) for k in keys} for r in rows]
            for part in chunks(rows):
                conn.execute(insert(table), part)

    manifest = {
        "db": str(db_path), "seed": args.seed,
        "counts": {"workers": W, "employers": E, "shifts": S,
                   "base_matches": base_matches, "hot_candidates": hot,
                   "total_matches": len(matches), "swipes": len(swipes),
                   "messages": len(messages), "notifications": len(notifs),
                   "ratings": len(ratings), "fees": len(fees)},
        "admin_id": "perf-admin",
        "feed_worker_id": wid(2),
        "hot_shift_id": sid(0), "hot_employer_id": eid(0),
        "chat_match_id": chat_match["id"], "chat_worker_id": chat_match["worker_id"],
        "chat_employer_id": chat_match["employer_id"],
        "notif_worker_id": wid(1),
        "accept_pool": accept_pool, "swipe_pool": swipe_pool,
        "seed_seconds": round(time.perf_counter() - t0, 2),
        "db_bytes": db_path.stat().st_size,
    }
    Path(args.manifest).write_text(json.dumps(manifest, indent=1))
    print(json.dumps({k: manifest[k] for k in
                      ("counts", "seed_seconds", "db_bytes")}, indent=1))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
