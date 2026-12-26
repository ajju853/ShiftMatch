# ShiftMatch — Integration Testing
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Implemented: pytest TestClient integration across auth/shifts/match/chat/phase2 (45 tests) + smoke script employer signup→shift→swipe→accept→reconfirm→attendance→fees 19/19. Webhook/payment, notifications, admin, availability, expiry, photo, deletion covered in test_phase2. Real MSG91/Razorpay/FCM integrations NOT tested — sandbox/stub only.
