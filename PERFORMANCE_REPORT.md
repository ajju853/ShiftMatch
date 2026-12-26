# PERFORMANCE REPORT — ShiftMatch
Status: Partially completed. No load test run yet (Phase 11).
Known: 30 indexed columns; zero eager loading -> N+1 risk in list serializers (G11, Phase 4 fix).
Backend pytest 45 passed in ~6.5s (test suite time, not API latency).
Phase 11 will add measured API timings on seeded DB (p50/p95 per endpoint), query counts before/after optimization.
