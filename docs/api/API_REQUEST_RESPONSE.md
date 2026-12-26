# ShiftMatch — API Request/Response Examples
> Status key: **Implemented** = in code 2026-12-26 (backend 45 tests pass, coordinator re-ran) · **Partial** = backend done, UI/prod pending · **Planned** = not built. Known gaps G1–G13: see `KNOWN_ISSUES.md` (repo root, coordinator-kept).

Shapes from backend/app/schemas.py. IDs illustrative UUIDs.
## Auth
`POST /auth/otp/request` {"phone":"+919876543210"} → {"message":"OTP sent","dev_otp":"123456"} (dev_otp null in prod)
`POST /auth/otp/verify` {"phone":"+919876543210","code":"123456","role":"worker"} → {"access_token":"…","refresh_token":"…","token_type":"bearer","is_new_user":true,"user":{UserOut}}
UserOut: id,phone,role,name,city,area,photo_url,skills[],languages[],expected_day_rate_inr,business_name,business_type,is_suspended,is_verified,rating_avg,rating_count,show_up_rate,shifts_completed. **Phone in candidate UserOut = G1.**
## Shift
`POST /shifts` {"title":"Mall brand promoter","category":"promoter","description":"…","date":"2026-12-28","start_time":"10:00:00","end_time":"18:00:00","city":"Pune","area":"Baner","lat":18.56,"lng":73.78,"pay_inr":1500,"slots":2,"required_skills":["promoter"],"language":"hindi"} → ShiftOut (+employer_business_name/name/photo/is_verified, slots_filled, score in feed, status, created_at)
`POST /shifts/{id}/swipe` {"action":"like"} → {"shift_id":"…","action":"like","match_id":"…","match_status":"pending_employer"}
CandidateOut: match_id, worker(UserOut), worker_name, worker_photo_url, status, score, super_like, standby_position.
MatchOut: id,shift_id,worker_id,employer_id,status,score,super_like,standby_position,shift,counterpart_name/photo/business,unread_count,created_at.
## Chat / rating / fees
`POST /matches/{id}/messages` {"body":"Namaste","client_msg_id":"c1"} → MessageOut id,match_id,sender_id,body,client_msg_id,read_at,created_at. WS send {"body":"hello"} broadcast same shape.
`POST /matches/{id}/attendance` {"attended":true} · `POST /matches/{id}/rating` {"stars":5,"comment":"…"} → RatingOut.
`GET /employer/fees` → {"total_owed_inr":199,"total_paid_inr":0,"fees":[FeeOut]}.
## Notifications / disputes / admin
NotificationOut id,type,title,body,data,read_at,created_at · Prefs push_enabled,new_candidate,match_updates,reminders,fee_alerts,dispute_alerts.
DisputeIn match_id?,shift_id?,subject,description → DisputeOut +status/resolution/resolved_by/at. ModerateShiftIn action hide|unhide|cancel, reason?. AdminUserOut = UserOut+is_seed+created_at. AuditLogOut id,admin_id,action,target_type,target_id,details,created_at.
## Payments sandbox
InvoiceOut id,employer_id,amount_inr,status,provider,provider_order_id,fee_ids,paid_at,created_at.
`POST pay/initiate` {"idempotency_key":"k1"} → {"invoice_id":"…","provider":"razorpay_sandbox","provider_order_id":"order_sandbox_…","amount_inr":199,"amount_paise":19900,"currency":"INR","status":"pending","sandbox":true,"key_id":"…"}.
Availability: {"windows":[{"weekday":5,"date":null,"start_time":"09:00:00","end_time":"21:00:00"}]} (≤50).
