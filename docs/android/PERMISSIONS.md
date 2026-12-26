# ShiftMatch — Android Permissions & Privacy Rationale

Declared in `android/app/src/main/AndroidManifest.xml` — exactly three.
Anything not listed here is **not** requested, and adding one requires
updating this file + Play Data Safety form in the same change.

| Permission | Type | Why | When asked |
|---|---|---|---|
| `INTERNET` | normal (install-time) | API + chat WebSocket to the ShiftMatch backend | never prompted |
| `POST_NOTIFICATIONS` | dangerous (runtime, Android 13+) | Match accept/reject/standby, shift reminders, attendance/fee alerts — time-critical for gig shifts | Only when the user turns "Push notifications" ON in Settings (`src/services/pushNotifications.ts`), with an in-app rationale dialog first. Never on first launch. Denial keeps the server pref OFF and in-app notifications keep working. |
| `ACCESS_COARSE_LOCATION` | dangerous (runtime) | Area-level (approximate) shift discovery for workers | **Declared but not yet requested at runtime** — no geolocation library is installed and discovery currently uses the user's chosen city/area text. See gate below. |

## Deliberately NOT declared

- **Fine/precise location** — exact venue is private until a match is
  accepted (data-visibility rule); approximate area is all discovery
  needs. Precise location would also trigger Play's stricter location
  review.
- **Camera / media / storage** (`CAMERA`, `READ_MEDIA_IMAGES`,
  `READ_EXTERNAL_STORAGE`) — profile photo uses the Android system photo
  picker via `react-native-image-picker`, which needs no permission; the
  user picks one image and only that image is shared with the app.
- **Contacts, SMS, call log, microphone, background location** — no
  product need. OTP is typed/pasted by the user, never auto-read.
- **Foreground service / exact alarms / boot completed** — no background
  work in v1; reminders arrive via push (Phase 12) or in-app.

## Gate before Play submission

`ACCESS_COARSE_LOCATION` must either (a) be wired to a real, user-initiated
"near me" flow with runtime request + rationale, or (b) be **removed from
the manifest**. Shipping a declared-but-unused dangerous permission invites
Play review questions and user distrust. Current status: reserved for the
planned area-discovery improvement; decision needed at submission time.

## Data-safety mapping (summary — full form in PLAY_STORE_CHECKLIST.md)

- Phone number, name, photo (optional), city/area, skills/business
  details, shifts/applications/bookings, chat messages, ratings,
  employer fee/invoice records: collected, encrypted in transit (HTTPS),
  account-deletable in-app (Settings → Danger zone) and via web request.
- Approximate location: only if the gate above resolves to (a); until
  then declare "not collected".
- No data sold, no ads SDK, no third-party analytics SDK in the app.
- Tokens stored in Android Keystore-backed storage
  (`react-native-keychain`), `allowBackup=false` so app data is excluded
  from cloud/device backups.
