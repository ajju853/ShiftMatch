# Perf harness (Phase 13)

Local-only measurement scripts. Never point them at production: the seed
creates fictional `perf-*` users in a throwaway SQLite file and the load
tester mints tokens with a local secret.

```bash
# 1. Seed 5k workers / 500 employers / 5k open Pune shifts / 28.5k matches
backend/.venv/bin/python scripts/perf/seed_perf.py \
  --db /tmp/perf13/perf.db --manifest /tmp/perf13/manifest.json

# 2. Serve exactly like the Dockerfile (single uvicorn worker)
cd backend && DATABASE_URL=sqlite:////tmp/perf13/perf.db \
  JWT_SECRET=perf-local-secret ENV=dev \
  .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8123 --workers 1

# 3. Endpoint benchmark / mixed profile (normal|peak|stress|spike)
PERF_JWT_SECRET=perf-local-secret python3 scripts/perf/load_test.py \
  --manifest /tmp/perf13/manifest.json --endpoint feed \
  --concurrency 10 --duration 6 --server-pid <uvicorn-pid>
PERF_JWT_SECRET=perf-local-secret python3 scripts/perf/load_test.py \
  --manifest /tmp/perf13/manifest.json --profile peak

# 4. SQL query counts + payload sizes (in-process; mutates 1 swipe/accept row)
cd backend && DATABASE_URL=sqlite:////tmp/perf13/perf.db \
  JWT_SECRET=perf-local-secret \
  .venv/bin/python ../scripts/perf/query_counts.py \
  --manifest /tmp/perf13/manifest.json

# 5. Matching-score CPU vs dataset size
cd backend && .venv/bin/python ../scripts/perf/algorithm_bench.py
```

Notes:
- Swipe/accept consume finite pools from the manifest (8,000 each);
  reseed between phases for comparable before/after numbers.
- Mixed profile weights: feed 40, notifications 15, candidates 10,
  chat 10, admin metrics 5, swipe 10, accept 10.
- Results of the 2026-12-26 run: `docs/performance/`.
