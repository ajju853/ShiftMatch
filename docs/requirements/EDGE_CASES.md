# ShiftMatch — Edge Cases
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

| Case | Current behaviour | Status/gap |
|---|---|---|
| Re-like after pass/reject | Same match row reopens | Implemented |
| Accept beyond slots | Standby + position, never overbook | Implemented |
| Parallel accepts | Lock+FOR UPDATE+recount; 5/2 test | Implemented, G7 renumber residual |
| Standby reject/cancel | Position gaps possible | G7 |
| Patch slots below filled | Not blocked | Known gap |
| Reconfirm too early/late | 400 | Implemented |
| Attendance before date / from pending | 400 | Implemented |
| Attendance from matched w/o reconfirm | Allowed v1 | Accepted, revisit |
| Duplicate fee | Unique match_id blocks | Implemented |
| Duplicate message (client_msg_id) | Deduped REST+WS | Implemented |
| Duplicate webhook / pay retry | event_id / idempotency_key dedupe | Implemented sandbox |
| OTP brute force / request flood | 5 attempts, 3 req/10min →429; no IP limit/CAPTCHA | G5 |
| Expired pending match accept | Expired status; target MATCH_EXPIRED code | Partial (code Phase 3) |
| Overlapping confirmed shifts | Accept blocked 409 | Implemented |
| Worker coords absent / area string mismatch | Score falls to distance/8 neutral | Implemented, taxonomy Planned |
| Expected rate unset / no history | Neutrals 12 / 7 keep newcomers visible | Implemented |
| Suspended mid-session | Token/refresh/OTP blocked; WS mid-connection recheck absent | G6 |
| Deleted account with fees | PII anonymised, fees retained | Implemented |
| Unknown input fields | Silently ignored | G9 Phase 3 |
| Arbitrary photo_url | Accepted via PATCH | G8 Phase 3 |
| Shift in past / end≤start / pay out of bounds | 400/422 | Implemented |
| Chat before accept / outsider | 403 REST, WS 4403; bad token 4401 | Implemented |
