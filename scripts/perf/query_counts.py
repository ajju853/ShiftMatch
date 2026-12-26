#!/usr/bin/env python3
"""Phase 13 query-count / payload probe (in-process TestClient).

Counts SQL statements per endpoint via a SQLAlchemy event listener and
compares small vs large page sizes: constant count = no N+1 w.r.t. page
size. Run from backend/ with the perf DB:
  DATABASE_URL=sqlite:////tmp/perf13/perf.db JWT_SECRET=perf-local-secret \
    .venv/bin/python ../scripts/perf/query_counts.py \
    --manifest /tmp/perf13/manifest.json
NOTE: swipe/accept probes mutate one pool row each; reseed afterwards.
"""
import argparse
import json
import os
import re
import sys
import time
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "backend"))


def shape(sql: str) -> str:
    sql = re.sub(r"\s+", " ", sql).strip()
    return sql[:110]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--out", default=None)
    args = ap.parse_args()
    m = json.loads(open(args.manifest).read())
    assert os.environ.get("DATABASE_URL", "").startswith("sqlite"), \
        "perf probe is SQLite-local only"

    from sqlalchemy import event
    from fastapi.testclient import TestClient
    from app.database import engine
    from app.main import app
    from app.security import make_access_token

    counts = Counter()
    active = {"on": False}

    @event.listens_for(engine, "before_cursor_execute")
    def _count(conn, cursor, statement, parameters, context, executemany):
        if active["on"]:
            counts[shape(statement)] += 1

    def hdr(uid):
        return {"Authorization": f"Bearer {make_access_token(uid)}"}

    probes = [
        ("feed limit=10", "GET", "/shifts?limit=10", m["feed_worker_id"], None),
        ("feed limit=50", "GET", "/shifts?limit=50", m["feed_worker_id"], None),
        ("feed limit=200", "GET", "/shifts?limit=200", m["feed_worker_id"], None),
        ("candidates limit=10", "GET",
         f"/shifts/{m['hot_shift_id']}/candidates?limit=10",
         m["hot_employer_id"], None),
        ("candidates limit=100", "GET",
         f"/shifts/{m['hot_shift_id']}/candidates?limit=100",
         m["hot_employer_id"], None),
        ("chat limit=10", "GET",
         f"/matches/{m['chat_match_id']}/messages?limit=10",
         m["chat_worker_id"], None),
        ("chat limit=500", "GET",
         f"/matches/{m['chat_match_id']}/messages?limit=500",
         m["chat_worker_id"], None),
        ("notifications limit=10", "GET", "/notifications?limit=10",
         m["notif_worker_id"], None),
        ("notifications limit=50", "GET", "/notifications?limit=50",
         m["notif_worker_id"], None),
        ("notifications unread-count", "GET", "/notifications/unread-count",
         m["notif_worker_id"], None),
        ("admin metrics (default)", "GET", "/admin/metrics", m["admin_id"], None),
        ("admin metrics include_seed", "GET",
         "/admin/metrics?include_seed=true", m["admin_id"], None),
        ("matches mine limit=100", "GET", "/matches/mine?limit=100",
         m["chat_worker_id"], None),
        ("swipe (1 pool row)", "POST",
         f"/shifts/{m['swipe_pool'][0]['shift_id']}/swipe",
         m["swipe_pool"][0]["worker_id"], {"action": "like"}),
        ("accept (1 pool row)", "POST",
         f"/matches/{m['accept_pool'][0]['match_id']}/accept",
         m["accept_pool"][0]["employer_id"], None),
    ]
    rows = []
    with TestClient(app) as client:
        client.get("/health")  # warm
        for name, method, path, uid, body in probes:
            counts.clear()
            active["on"] = True
            t0 = time.perf_counter()
            r = client.request(method, path, headers=hdr(uid), json=body)
            ms = (time.perf_counter() - t0) * 1000
            active["on"] = False
            rows.append({
                "probe": name, "status": r.status_code,
                "queries": sum(counts.values()),
                "distinct_shapes": len(counts),
                "repeated_shapes": {s: c for s, c in counts.items() if c > 1},
                "payload_bytes": len(r.content),
                "inprocess_ms": round(ms, 2),
                "x_total_count": r.headers.get("x-total-count"),
            })
            print(f"{name:32s} status={r.status_code} "
                  f"queries={rows[-1]['queries']:3d} "
                  f"bytes={rows[-1]['payload_bytes']:7d} "
                  f"ms={ms:8.2f} total={rows[-1]['x_total_count']}")
            for s, c in rows[-1]["repeated_shapes"].items():
                print(f"    x{c}  {s}")
    if args.out:
        Path(args.out).write_text(json.dumps(rows, indent=1))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
