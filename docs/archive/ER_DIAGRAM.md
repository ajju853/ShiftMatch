# ShiftMatch — ER Diagram

From `backend/app/models.py` (2026-12-26). In-progress tables (admin, notifications,
availability, payments) are not shown until merged.

```mermaid
erDiagram
  USERS ||--o{ OTP_CODES : "phone (no FK)"
  USERS ||--o{ REFRESH_TOKENS : "has"
  USERS ||--o{ SHIFTS : "employer posts"
  USERS ||--o{ SWIPES : "worker swipes"
  SHIFTS ||--o{ SWIPES : "swiped on"
  USERS ||--o{ MATCHES : "worker in"
  USERS ||--o{ MATCHES : "employer in"
  SHIFTS ||--o{ MATCHES : "has candidates"
  MATCHES ||--o{ MESSAGES : "chat"
  USERS ||--o{ MESSAGES : "sends"
  MATCHES ||--o| FEES : "attended creates one"
  SHIFTS ||--o{ FEES : "fee for"
  USERS ||--o{ FEES : "employer owes"
  MATCHES ||--o{ RATINGS : "rated after attended"
  USERS ||--o{ RATINGS : "rater / ratee"

  USERS {
    string id PK
    string phone UK
    enum role "worker|employer"
    string name
    string city
    string area
    string photo_url
    json skills
    json languages
    int expected_day_rate_inr
    string business_name
    string business_type
    datetime created_at
  }
  OTP_CODES {
    string id PK
    string phone
    string code_hash
    datetime expires_at
    int attempts
    bool consumed
  }
  REFRESH_TOKENS {
    string id PK
    string user_id FK
    string jti_hash UK
    datetime expires_at
    bool revoked
  }
  SHIFTS {
    string id PK
    string employer_id FK
    string title
    enum category
    date date
    time start_time
    time end_time
    string city
    string area
    float lat
    float lng
    int pay_inr
    int slots
    json required_skills
    string language
    enum status "open|cancelled"
  }
  SWIPES {
    string id PK
    string worker_id FK
    string shift_id FK
    enum action "like|pass|super_like"
  }
  MATCHES {
    string id PK
    string shift_id FK
    string worker_id FK
    string employer_id FK
    enum status "pending_employer|matched|confirmed|standby|attended|no_show|cancelled|rejected|withdrawn"
    float score
    bool super_like
    int standby_position
    datetime reconfirmed_at
    datetime attendance_at
  }
  MESSAGES {
    string id PK
    string match_id FK
    string sender_id FK
    text body
    datetime created_at
  }
  FEES {
    string id PK
    string match_id FK_UK
    string shift_id FK
    string employer_id FK
    string worker_id FK
    int amount_inr
    enum status "owed|paid|waived"
  }
  RATINGS {
    string id PK
    string match_id FK
    string rater_id FK
    string ratee_id FK
    int stars
    text comment
  }
```

Uniqueness: swipes(worker_id, shift_id), matches(worker_id, shift_id),
fees(match_id), ratings(match_id, rater_id), users(phone), refresh_tokens(jti_hash).
