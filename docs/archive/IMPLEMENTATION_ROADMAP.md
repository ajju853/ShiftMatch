# ShiftMatch — Implementation Roadmap

Status at 2026-12-26. Order is dependency/risk-driven, not date-promised.

## Phase 0 — Market research ✅ Done
India report + global players; beachhead Pune × events; employer-pays ₹149–₹249;
workers never pay; no wage routing. (MARKET_RESEARCH.md)

## Phase 1 — Core product ✅ Done (PR #1 merged to master)
FastAPI backend (OTP auth, profiles, shifts, scoring, swipe/match/standby/reconfirm/
attendance/fee ledger, chat REST+WS, ratings, Alembic, Docker, 24 tests) +
React Native/web frontend wired to real API (mock removed, token bug fixed, employer
flow reachable, tsc/lint clean, Jest 4/4, smoke 19/19).

## Phase 2 — Complete product 🔄 In progress (parallel teams)
Backend: seed data, admin role+APIs, notifications, payments sandbox architecture,
availability+conflict detection, match expiration, chat read receipts, photo upload,
account deletion. Then: admin dashboard frontend, notifications UI, Android folder,
security review (gaps G1–G8), production prep (CI fixes, hosting, MSG91/DLT,
privacy policy + deletion page). Docs/PRD suite: this delivery.

## Phase 3 — Concierge validation (before public launch)
5 agencies/organisers committing ≥200 shifts/month (estimate gate), ~300 workers from
2–3 colleges/hostels, manual WhatsApp-assisted filling measuring show-up rate.
Fix G1/G2/G3 + real SMS before any real user. Price-test ₹149 vs ₹199 vs ₹249.

## Phase 4 — Pune launch (one corridor)
Play Store release, employer verification, report/block, Hindi/Marathi key flows,
repeat booking/favourites, fee collection live (Razorpay), metrics dashboard
(fill, show-up, repeat, collection rate).

## Phase 5 — Expand only on evidence
Second category (cafe weekend) and/or Mumbai events when corridor metrics hold:
show-up ≥85%, fill ≥80%, repeat employer ≥50% (targets, PRODUCT_VISION).
Scale work (SQL feed, WS pub-sub, PostGIS) only when metrics demand.

## Explicitly deferred
iOS, wage routing/payroll, subscriptions, BGV product, national launch,
warehouse/delivery/housekeeping beachheads, dynamic wage pricing.
