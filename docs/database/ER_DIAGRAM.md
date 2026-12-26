# ShiftMatch — ER Diagram
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

```mermaid
erDiagram
  users ||--o{ refresh_tokens : has
  users ||--o{ shifts : "employer posts"
  users ||--o{ swipes : "worker"
  shifts ||--o{ swipes : receives
  shifts ||--o{ matches : has
  users ||--o{ matches : "worker"
  users ||--o{ matches : "employer"
  matches ||--o{ messages : has
  users ||--o{ messages : sends
  matches ||--o| fees : "attended creates"
  shifts ||--o{ fees : has
  invoices ||--o{ fees : groups
  invoices ||--o{ payments : has
  matches ||--o{ ratings : has
  users ||--o{ notifications : receives
  users ||--o| notification_preferences : has
  users ||--o{ worker_availability : declares
  users ||--o{ disputes : reports
  matches ||--o{ disputes : about
  users ||--o{ audit_logs : "admin acts"
  users ||--o{ invoices : "employer owes"
```
Standalone: otp_codes (by phone), webhook_events (provider+event_id unique). Full columns: [DATA_DICTIONARY](DATA_DICTIONARY.md).
