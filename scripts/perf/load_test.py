#!/usr/bin/env python3
"""Phase 13 load tester (stdlib only, persistent HTTP/1.1 per thread).

Mints local HS256 access tokens directly (same claims as app.security)
with PERF_JWT_SECRET, which must equal the server's JWT_SECRET. Local
perf DB only -- never run against production.

Examples:
  PERF_JWT_SECRET=perf-local python3 scripts/perf/load_test.py \
    --manifest /tmp/perf13/manifest.json --endpoint feed \
    --concurrency 10 --duration 6 --server-pid $PID --label before-feed-c10
  ... --profile peak            # mixed workload, profile concurrency
Profiles (mixed weights feed40 notif15 cand10 chat10 admin5 swipe10 accept10):
  normal c=10 10s | peak c=50 10s | stress c=100 10s | spike c=200 5s
Output: one JSON object (also written to --out if given).
"""
import argparse
import base64
import hashlib
import hmac
import http.client
import json
import os
import random
import threading
import time
import uuid
from collections import Counter, defaultdict
from urllib.parse import urlparse

PROFILES = {"normal": (10, 10), "peak": (50, 10),
            "stress": (100, 10), "spike": (200, 5)}
MIX = [("feed", 40), ("notifications", 15), ("candidates", 10),
       ("chat", 10), ("admin_metrics", 5), ("swipe", 10), ("accept", 10)]


def b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def mint(user_id: str, secret: str) -> str:
    now = int(time.time())
    head = b64(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    body = b64(json.dumps({
        "sub": user_id, "type": "access", "jti": str(uuid.uuid4()),
        "iss": "shiftmatch", "aud": "shiftmatch-api", "tv": 0,
        "iat": now, "exp": now + 3600}).encode())
    sig = b64(hmac.new(secret.encode(), f"{head}.{body}".encode(),
                       hashlib.sha256).digest())
    return f"{head}.{body}.{sig}"


def pct(sorted_vals, p):
    if not sorted_vals:
        return None
    k = max(0, min(len(sorted_vals) - 1,
                   int(round(p / 100 * len(sorted_vals) + 0.5)) - 1))
    return round(sorted_vals[k], 2)


def proc_sample(pid):
    try:
        rss = cpu = None
        for line in open(f"/proc/{pid}/status"):
            if line.startswith("VmRSS:"):
                rss = int(line.split()[1])  # KiB
        parts = open(f"/proc/{pid}/stat").read().rsplit(")", 1)[1].split()
        cpu = (int(parts[11]) + int(parts[12])) / os.sysconf("SC_CLK_TCK")
        return {"rss_kib": rss, "cpu_seconds": round(cpu, 2)}
    except Exception:
        return None


class Runner:
    def __init__(self, base, manifest, secret):
        u = urlparse(base)
        self.host, self.port = u.hostname, u.port or 80
        self.m, self.secret = manifest, secret
        self.tokens = {}
        self.lock = threading.Lock()
        self.pool_idx = {"swipe": 0, "accept": 0}
        self.results = defaultdict(list)       # endpoint -> latencies ms
        self.statuses = defaultdict(Counter)
        self.bytes = defaultdict(int)
        self.errors = Counter()

    def token(self, uid):
        with self.lock:
            if uid not in self.tokens:
                self.tokens[uid] = mint(uid, self.secret)
            return self.tokens[uid]

    def next_pool(self, kind):
        with self.lock:
            i = self.pool_idx[kind]
            self.pool_idx[kind] += 1
        pool = self.m[f"{kind}_pool"]
        return pool[i] if i < len(pool) else None

    def spec(self, endpoint):
        """(method, path, user_id, json_body) or None if pool exhausted."""
        m = self.m
        if endpoint == "feed":
            return "GET", "/shifts?limit=50", m["feed_worker_id"], None
        if endpoint == "candidates":
            return ("GET", f"/shifts/{m['hot_shift_id']}/candidates?limit=100",
                    m["hot_employer_id"], None)
        if endpoint == "chat":
            return ("GET", f"/matches/{m['chat_match_id']}/messages?limit=500",
                    m["chat_worker_id"], None)
        if endpoint == "notifications":
            return "GET", "/notifications?limit=50", m["notif_worker_id"], None
        if endpoint == "admin_metrics":
            return "GET", "/admin/metrics", m["admin_id"], None
        if endpoint == "admin_metrics_seed":
            return ("GET", "/admin/metrics?include_seed=true",
                    m["admin_id"], None)
        if endpoint == "health":
            return "GET", "/health", None, None
        if endpoint == "swipe":
            item = self.next_pool("swipe")
            if item is None:
                return None
            return ("POST", f"/shifts/{item['shift_id']}/swipe",
                    item["worker_id"], {"action": "like"})
        if endpoint == "accept":
            item = self.next_pool("accept")
            if item is None:
                return None
            return ("POST", f"/matches/{item['match_id']}/accept",
                    item["employer_id"], None)
        raise ValueError(endpoint)

    def worker(self, endpoints, deadline, barrier):
        conn = http.client.HTTPConnection(self.host, self.port, timeout=30)
        rng = random.Random(threading.get_ident())
        weighted = [e for e, w in MIX for _ in range(w)] \
            if endpoints == "mixed" else None
        barrier.wait()
        while time.perf_counter() < deadline:
            ep = rng.choice(weighted) if weighted else endpoints
            spec = self.spec(ep)
            if spec is None:
                self.errors[f"{ep}:pool_exhausted"] += 1
                break
            method, path, uid, body = spec
            headers = {"Content-Type": "application/json"}
            if uid:
                headers["Authorization"] = f"Bearer {self.token(uid)}"
            payload = json.dumps(body) if body is not None else None
            t0 = time.perf_counter()
            try:
                conn.request(method, path, body=payload, headers=headers)
                resp = conn.getresponse()
                data = resp.read()
                status = resp.status
            except Exception as exc:  # reconnect once per failure
                self.errors[f"{ep}:{type(exc).__name__}"] += 1
                try:
                    conn.close()
                except Exception:
                    pass
                conn = http.client.HTTPConnection(self.host, self.port,
                                                  timeout=30)
                continue
            ms = (time.perf_counter() - t0) * 1000
            with self.lock:
                self.results[ep].append(ms)
                self.statuses[ep][status] += 1
                self.bytes[ep] += len(data)
        conn.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default="http://127.0.0.1:8123")
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--endpoint", default=None,
                    help="feed|candidates|chat|notifications|admin_metrics|"
                         "admin_metrics_seed|swipe|accept|health")
    ap.add_argument("--profile", choices=list(PROFILES), default=None)
    ap.add_argument("--concurrency", type=int, default=None)
    ap.add_argument("--duration", type=float, default=None)
    ap.add_argument("--server-pid", type=int, default=None)
    ap.add_argument("--label", default="")
    ap.add_argument("--pool-state", default=None,
                    help="JSON file persisting swipe/accept pool offsets "
                         "across runs; delete it when reseeding")
    ap.add_argument("--out", default=None)
    args = ap.parse_args()
    if bool(args.endpoint) == bool(args.profile):
        ap.error("give exactly one of --endpoint / --profile")
    conc, dur = (PROFILES[args.profile] if args.profile else (10, 6))
    conc = args.concurrency or conc
    dur = args.duration or dur
    manifest = json.loads(open(args.manifest).read())
    secret = os.environ.get("PERF_JWT_SECRET", "perf-local-secret")
    runner = Runner(args.base_url, manifest, secret)
    if args.pool_state and os.path.exists(args.pool_state):
        runner.pool_idx.update(json.loads(open(args.pool_state).read()))
    before = proc_sample(args.server_pid) if args.server_pid else None
    barrier = threading.Barrier(conc + 1)
    deadline = time.perf_counter() + dur + 0.2  # barrier release offset
    threads = [threading.Thread(
        target=runner.worker,
        args=(args.endpoint or "mixed", deadline, barrier), daemon=True)
        for _ in range(conc)]
    t0 = time.perf_counter()
    for t in threads:
        t.start()
    barrier.wait()
    for t in threads:
        t.join(timeout=dur + 60)
    wall = time.perf_counter() - t0
    after = proc_sample(args.server_pid) if args.server_pid else None

    endpoints = {}
    total = ok = 0
    for ep, vals in sorted(runner.results.items()):
        vals.sort()
        st = runner.statuses[ep]
        n = len(vals)
        good = sum(c for s, c in st.items() if s < 400)
        total += n; ok += good
        endpoints[ep] = {
            "n": n, "rps": round(n / wall, 1),
            "p50_ms": pct(vals, 50), "p95_ms": pct(vals, 95),
            "p99_ms": pct(vals, 99), "max_ms": round(vals[-1], 2),
            "mean_ms": round(sum(vals) / n, 2),
            "statuses": {str(k): v for k, v in sorted(st.items())},
            "error_rate": round(1 - good / n, 4) if n else None,
            "avg_payload_bytes": round(runner.bytes[ep] / n) if n else 0,
        }
    report = {
        "label": args.label, "endpoint": args.endpoint,
        "profile": args.profile, "concurrency": conc,
        "duration_s": dur, "wall_s": round(wall, 2),
        "total_requests": total, "total_rps": round(total / wall, 1),
        "overall_error_rate": round(1 - ok / total, 4) if total else None,
        "client_errors": dict(runner.errors),
        "pool_consumed": runner.pool_idx,
        "server_before": before, "server_after": after,
        "endpoints": endpoints,
    }
    if before and after:
        report["server_cpu_pct_of_one_core"] = round(
            100 * (after["cpu_seconds"] - before["cpu_seconds"]) / wall, 1)
    if args.pool_state:
        with open(args.pool_state, "w") as fh:
            json.dump(runner.pool_idx, fh)
    text = json.dumps(report, indent=1)
    print(text)
    if args.out:
        with open(args.out, "a") as fh:
            fh.write(json.dumps(report) + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
