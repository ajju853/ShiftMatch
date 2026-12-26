# ShiftMatch — Play Store Submission Checklist

Nothing here is done until ticked with evidence. Owner: Ajju (account,
fees, legal) + coordinator (builds, listing assets).

## Account & policy prerequisites

- [ ] Google Play Console developer account (one-time US$25) — Ajju.
- [ ] **Target API level:** app targets API 34. Play requires targetSdk 35
      for new apps/updates from Aug 2025 → RN upgrade (0.76+) or tested
      targetSdk bump **before** first submission if submitting after that
      date. This is the single biggest submission blocker in Phase 10.
- [ ] Closed-testing requirement for new personal developer accounts:
      12+ testers opted in for 14 continuous days before production
      access. Plan the Pune pilot cohort around this.
- [ ] App category: Business or Productivity; tags: jobs, gig work.
- [ ] Content rating questionnaire (IARC) — user-generated content (chat,
      profiles) + user interaction → expect Teen; answer honestly.
- [ ] Ads declaration: **No ads** (no ads SDK in app).
- [ ] Government/financial/health declarations: not applicable; employer
      fee payments via Razorpay (Phase 12) — declare payment handling
      accurately when live. Workers never pay; no in-app purchases via
      Play Billing (employer fees are B2B services invoiced off-store —
      confirm current Play payments policy wording at submission).

## Listing assets

- [ ] App name: ShiftMatch (check trademark/store uniqueness).
- [ ] Short description (80 chars) + full description (4000 chars),
      English + Hindi (hi-IN) localisation.
- [ ] Icon 512×512 — placeholder exists
      (`docs/android/play-store-icon-512.png`); replace with final brand
      artwork before submission.
- [ ] Feature graphic 1024×500.
- [ ] Phone screenshots (min 2, real device captures — not mockups with
      fake data): welcome, discover, shift detail, bookings, employer
      dashboard, applicants. Hindi/Hinglish UI visible is a plus.
- [ ] Optional promo video.

## Privacy, data safety, account deletion

- [ ] **Privacy policy URL** (public HTTPS page) covering: phone/OTP,
      profile, photo, chat, ratings, employer fees, retention, deletion,
      contact. In-app Privacy screen exists; a public web version is
      still required by Play.
- [ ] **Data Safety form** aligned with PERMISSIONS.md: data collected
      (personal info, photos optional, messages, app activity), encrypted
      in transit, deletion available, no sale/sharing for ads. Approximate
      location: declare only if the coarse-location gate resolves to
      "wired"; otherwise remove the permission and declare not collected.
- [ ] **Account deletion:** in-app (Settings → Danger zone, type-DELETE)
      ✅ implemented; Play also requires a **web deletion-request URL**
      for users who uninstalled — publish one and enter it in Console.
- [ ] UGC policy: chat + profiles = user-generated content → Play
      requires report/block + moderation. **Report/block API is still
      Planned (D-REPORT-BLOCK)** — submission blocker until shipped or
      chat is gated.
- [ ] Permissions declaration: no sensitive permissions beyond
      notifications/coarse location; no background location, no SMS.

## Release mechanics

- [ ] Upload keystore created + backed up; Play App Signing enrolled
      (RELEASE_SIGNING.md).
- [ ] `versionCode`/`versionName` bumped; release AAB built and
      smoke-tested on a physical device (ANDROID_BUILD_GUIDE.md §6).
- [ ] Production API domain live over HTTPS; dev URLs/debug cleartext
      absent from release (verify merged manifest).
- [ ] ProGuard/R8: currently `minifyEnabled=false` (template default).
      Enable + full device regression before production, or consciously
      ship unminified (larger AAB, easier reverse engineering).
- [ ] Internal testing track first → closed testing (12 testers/14 days)
      → staged production rollout (20% → 50% → 100%) with crash
      monitoring (Play vitals; consider Sentry in Phase 12).
- [ ] Force-upgrade path (min-app-version endpoint, GAP-027) verified so
      a bad release can be contained.

## Product-truth checks (listing must not overclaim)

- [ ] No claim of push notifications until FCM ships (Phase 12).
- [ ] No claim of in-app wage payment — employer pays worker directly.
- [ ] Worker-free messaging consistent with the app ("Worker ke liye app
      hamesha free hai"); employer fee only on attendance-confirmed
      filled shift, stated in listing if pricing is mentioned.
- [ ] Screenshots/descriptions show Pune/event-shift beachhead honestly,
      not nationwide availability that doesn't exist yet.
