# ShiftMatch — Worker Experience (Phase 8)

Mobile-first; desktop gets dark navy sidebar + wider columns. Hinglish copy,
verb-first buttons, ₹ en-IN, 24h IST times.

## Journey
1. **Welcome** — navy hero, "Find Flexible Shifts Near You", value points
   (pay saaf, phone match ke baad hi), phone entry with inline validation.
   Worker hamesha free — stated up front.
2. **OTP** — 6 boxes, paste support, backspace-to-previous, auto-verify,
   wrong/expired/rate-limited copy distinct, resend timer.
3. **Role selection** (new users) — Worker/Employer only, permanent-role
   warning. Admin never offered.
4. **Onboarding** — name/location → skills → expected rate, progress ring,
   save-per-step, skip, resumable from Profile.
5. **Home** — greeting, pending-applications button, profile-completion
   card, category chips, recommended shifts with match% badges, upcoming
   bookings.
6. **Discover** — swipe deck (preserved animation, Pass/Super/Apply big
   labelled buttons) + list view; category/area filters (server), text
   search + sort (client, labelled); applied state shown.
7. **Shift detail** — verified employer, rating, pay hero, spots, date/time
   IST, area/city (exact venue post-match), skills, Apply/Super/Pass.
8. **Applications** — pending/standby/closed tabs; "match ≠ booking" hints;
   standby position.
9. **Bookings** — upcoming/completed/cancelled; reconfirm in window, phone
   post-accept, chat, cancel with reason, attendance contest within 48h,
   rating with comment.
10. **Chat** — rooms with unread badges, receipts (Bheja gaya/Padha),
    connection banner + reconnect, optimistic send with failed-retry,
    dispute flag.
11. **Earnings** — recorded shift-pay total/this-month/attended, monthly
    chart, history; honest banner: employer seedha pay karta hai, platform
    paisa nahi rakhta. No fake pending/paid wallet.
12. **Profile/Settings** — photo upload, completion + missing fields,
    reliability, edit form, availability editor, notification preferences,
    help/disputes, privacy, account deletion (type DELETE), logout.

## States
Loading skeletons, designed empty states with actions, kind-aware errors
with retry, offline banner (session kept), pending/expired/blocked copy,
duplicate-submit guards, destructive confirmations, ≥44px targets,
labels/roles, reduced-motion respect.
