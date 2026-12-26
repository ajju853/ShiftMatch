# ShiftMatch — API Specification

Generated from actual routers (`backend/app/routers/*.py`, schemas in
`backend/app/schemas.py`) on 2026-12-26. Live OpenAPI: `GET /docs` on the running
backend. Short contract: docs/API_CONTRACT.md. Base URL local http://localhost:8000.
All JSON; dates YYYY-MM-DD, times HH:MM:SS (IST intent); errors `{detail: string}`.

Auth: `Authorization: Bearer <access_token>` except OTP endpoints, health, and
`GET /shifts/{id}` (unauthenticated — gap G2, SECURITY_AND_PRIVACY).
Status codes: 400 state/validation-of-business-rule, 401 token, 403 role/ownership,
404 missing, 422 schema validation, 429 OTP limits.

## Meta
| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | /health | none | `{status:"ok", env}` |

## Auth (routers/auth.py)
| Method | Path | Body | Success | Errors |
|---|---|---|---|---|
| POST | /auth/otp/request | `{phone}` +91 mobile (10-digit/91-prefixed normalised) | 200 `{message, dev_otp}` dev_otp only dev w/o MSG91 | 422 bad phone, 429 >3/10min |
| POST | /auth/otp/verify | `{phone, code(6), role?}` role required if new | 200 TokenOut `{access_token, refresh_token, token_type:"bearer", is_new_user, user}` | 400 wrong/expired/no-role, 429 attempts≥5 |
| POST | /auth/refresh | `{refresh_token}` | 200 TokenOut (rotated) | 401 invalid/revoked/expired/reused |
| POST | /auth/logout | `{refresh_token}` | 200 `{message:"Logged out"}` (idempotent) | — |

## Profile (routers/users.py)
| GET | /me | any | UserOut incl. rating_avg, rating_count, show_up_rate, shifts_completed |
| PATCH | /me | any | ProfilePatch fields (name, city, area, photo_url, skills[], languages[], expected_day_rate_inr 0–100000, business_name, business_type); unset fields untouched |

UserOut: id, phone, role, name, city, area, photo_url, skills, languages,
expected_day_rate_inr, business_name, business_type + stats. **Phone is included in
candidate payloads — gap G1.**

## Shifts (routers/shifts.py)
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | /shifts | employer | ShiftCreate → 201 ShiftOut. title 3–160, category enum, date, start/end, city, area, lat/lng optional, pay_inr 100–100000, slots 1–500 default 1, required_skills[], language. Past date/end≤start → 400 |
| GET | /shifts | worker | Feed: open, date≥today, worker city filter, query category/area/lat/lng/limit(1–200, def 50)/offset. Ranked score desc, ShiftOut.score set |
| GET | /shifts/mine | employer | Own shifts, date desc |
| GET | /shifts/{id} | **none** | ShiftOut with slots_filled; 404 |
| PATCH | /shifts/{id} | owner employer | title/description/pay_inr/slots/required_skills/language; non-owner 403 |
| POST | /shifts/{id}/cancel | owner | Shift cancelled; pending/matched/confirmed/standby matches cancelled |
| POST | /shifts/{id}/swipe | worker | `{action: like\|pass\|super_like}` → SwipeOut `{shift_id, action, match_id, match_status}`; closed/past → 400 |
| GET | /shifts/{id}/candidates | owner | CandidateOut[] `{match_id, worker:UserOut, status, score, super_like, standby_position}`, super-like then score desc |

ShiftOut: id, employer_id, employer_business_name, title, category, description, date,
start_time, end_time, city, area, lat, lng, pay_inr, slots, slots_filled,
required_skills, language, status, score, created_at.

## Matches (routers/matches.py)
| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | /matches/mine | any | Own matches (by role), created desc, embedded shift |
| POST | /matches/{id}/accept | owner employer | pending → matched, or standby+position if slots full; else 400 |
| POST | /matches/{id}/reject | owner | pending/standby → rejected |
| POST | /matches/{id}/reconfirm | match worker | matched, 3-days-before…shift-day → confirmed |
| POST | /matches/{id}/cancel | either party | pending/matched/confirmed/standby → cancelled; promotes standby #1 if slot freed |
| POST | /matches/{id}/attendance | owner employer | `{attended: bool}`, matched/confirmed, on/after date → attended (+fee) / no_show |
| POST | /matches/{id}/rating | either party | `{stars:1–5, comment?≤1000}` → 201 RatingOut; attended only, once per rater |

MatchOut: id, shift_id, worker_id, employer_id, status, score, super_like,
standby_position, shift, created_at.

## Chat (routers/chat.py) — see WEBSOCKET_SPECIFICATION.md
| GET | /matches/{id}/messages | pair, matched/confirmed/attended | MessageOut[] time asc |
| POST | /matches/{id}/messages | same | `{body 1–2000}` → 201 MessageOut |
| WS | /ws/matches/{id}?token= | access token | live messages, persisted |

## Fees (routers/fees.py)
| GET | /employer/fees | employer | `{total_owed_inr, total_paid_inr, fees: FeeOut[]}` desc; FeeOut: id, match_id, shift_id, worker_id, amount_inr, status, created_at |

## Planned / in-progress endpoints (not in code yet — do not call)
Admin APIs, notifications, payments (Razorpay order/webhook), availability, match
expiration job, chat read receipts, photo upload, account deletion. Specs to be added
here when merged; FR-021…FR-028.
