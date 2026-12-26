# ShiftMatch — Product Roadmap

Date: 2026-12-26 · Sequenced by dependency and launch risk, not dates (solo dev; no
invented timelines). Aligns with MASTER_PLAN phases and GAP priorities. Each stage exits
only on evidence: tests run with real counts, API contract check on actual responses,
optimisation review, records updated.

## Stage 0 — Validate (parallel, before scale)
Agency pre-sales (5 agencies, ≥200 paid shifts/mo commitment), 300 corridor workers,
concierge show-up baseline, price test ₹149/199/249. Kill/pivot criteria in
PRODUCT_OPPORTUNITY_ANALYSIS.md §5. Owner decisions: corridor, policies (MASTER §7).

## Stage 1 — Core correctness (P0)
GAP-001 IST · GAP-002 shift patch integrity · GAP-003 accept/promotion guards ·
GAP-004 webhook amount/state/invoice freeze · GAP-005 cancellation reason/notify/late flag ·
GAP-006 attendance contest/fee hold/waive. Note: current models suggest parts of
GAP-005/006 may already be implemented — re-verify in code + tests first, close with
evidence (GAP-042), do not re-implement.
Exit: P0 regression tests green; state machines (STATE_MACHINES.md) match code.

## Stage 2 — Launch readiness (P1, commercial corridor release)
Trust: GAP-010 report/block, GAP-011 verification gating, GAP-012 risk queue, GAP-037/038.
Agency workflow: GAP-013 filters, GAP-015 clone/template, GAP-016 bulk, GAP-017 timed
standby, GAP-018 availability/overnight, GAP-019 favourites.
Money: GAP-021 GST invoice/reconciliation, GAP-022 refunds, GAP-023 disputes, GAP-040 credit.
Platform: GAP-007 scheduler, GAP-008 outbox, GAP-009 idempotency, GAP-026 storage,
GAP-027 /api/v1, GAP-028 flags, GAP-029 observability, GAP-033 data lifecycle,
GAP-034 real MSG91/FCM/Razorpay, GAP-035 backup restore drill, GAP-041 support.
Experience: Phase 8 redesign completion, GAP-031 accessibility, GAP-032 HI/MR worker UI,
Android build/signing, Play listing/privacy/deletion.
Legal/CA: checklist in INDIA_BUSINESS_AND_LEGAL_RESEARCH.md §8 — gate for charging.
Exit: end-to-end worker+employer+admin journeys on real integrations (sandbox→live only
with Ajju approval), restore drill evidence, no P0/P1 launch blocker open without
explicit accepted risk.

## Stage 3 — Corridor growth (post-launch, evidence-led)
Funnel optimisation (GAP-024 slices), pass-reason capture → score tuning offline
(GAP-014), reliability consequences (GAP-039), subscriptions/bulk packages for repeat
agencies, WhatsApp fallback, BGV upsell, cafe-weekend second category if data supports.
Exit criteria are metric thresholds set from Stage 2 baseline — not pre-invented.

## Stage 4 — Expansion (only on proof)
Agency org seats (GAP-020), Mumbai second city, retail/hospitality deepening, HTTP cache/
scale-out on measured p95 (GAP-025/030), iOS evaluation. Wage routing only with fresh
legal/licensing review + Ajju approval; otherwise permanently out.

## Explicitly deferred
Kafka/microservices, Redis tier, ML matching, true multi-tenancy, public SEO marketplace,
worker monetisation, gender-priced categories, background location.
