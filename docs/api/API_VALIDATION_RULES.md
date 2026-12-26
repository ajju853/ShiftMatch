# ShiftMatch — API Validation Rules
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Source schemas.py + service rules. Layers: frontend → API (Pydantic) → service (state/ownership/conflict) → DB constraints; critical rules server-side.
- Phone: normalise 10-digit/91-prefixed → ^\+91[6-9]\d{9}$; OTP code exactly 6.
- Profile: name≤120, city≤80, area≤120, photo_url≤500 (G8 arbitrary URL), expected rate 0–100000, business_name≤160, business_type≤60. Role-scoping Phase 3.
- Shift create: title 3–160, category enum, city 2–80, area 2–120, lat −90..90, lng −180..180, pay 100–100000, slots 1–500 (default 1), language≤40; service: date not past, end>start.
- Shift patch: same bounds optional fields. Swipe action enum. Attendance bool. Message body 1–2000, client_msg_id≤80. Rating stars 1–5, comment≤1000.
- Availability weekday 0–6, windows≤50. Dispute subject 3–160, description≤2000; resolve resolution 1–2000. Moderate action hide|unhide|cancel, reason≤500. Idempotency key≤120, refund reason≤1000.
- Unknown fields: ignored today (G9) → reject Phase 3. Feed limit 1–200.
Matrix: [../validation/VALIDATION_MATRIX.md](../validation/VALIDATION_MATRIX.md)
