# ShiftMatch — Android Architecture (Phase 10)

> Branch `feat/complete-product`, 2026-12-26. Status vocabulary:
> Implemented / Tested / Verified / Partial / Blocked.

## How `android/` was generated

Copied from the official template bundled inside the installed
`react-native@0.73.4` package (`node_modules/react-native/template/android`)
— i.e. exactly the project `npx @react-native-community/cli init` would
produce for this RN version — then adapted:

- Package `com.helloworld` → **`com.shiftmatch.app`** (namespace,
  applicationId, Kotlin package, folder path).
- App name **ShiftMatch** (`settings.gradle` rootProject.name,
  `strings.xml` app_name, `MainActivity.getMainComponentName()` — matches
  `app.json` name registered in `index.js`).
- Permissions, network security config, splash theme, adaptive icon,
  release signing from env/gradle properties (below).
- `react-native-vector-icons` fonts.gradle hook (Ionicons.ttf only).

Verified by `npx react-native config`: project detected as
`com.shiftmatch.app`, `.MainActivity`, and all 9 native dependencies
autolink (async-storage, datetimepicker, gesture-handler, image-picker,
keychain, reanimated, safe-area-context, screens, vector-icons).

## Version matrix (RN 0.73.4 template defaults, unchanged)

| Component | Version |
|---|---|
| React Native | 0.73.4 (React 18.2.0) |
| Gradle wrapper | 8.3 |
| Android Gradle Plugin | via `com.facebook.react:react-native-gradle-plugin` (RN 0.73 pins AGP 8.1.1) |
| Kotlin | 1.8.0 |
| compileSdk / targetSdk | 34 / 34 (Android 14) |
| minSdk | 21 (Android 5.0) |
| buildTools | 34.0.0 |
| NDK | 25.1.8937393 |
| JDK required | 17 |
| versionCode / versionName | 1 / 1.0.0 (matches package.json) |

**Play Store note:** targetSdk 34 satisfies Play's target-API requirement
for submissions through Aug 2025; from Aug 2025 Play requires targetSdk 35
for new apps/updates. Before submitting, plan an RN upgrade (0.76+ targets
35) or a targeted compile/targetSdk 35 bump with device testing — tracked
in PLAY_STORE_CHECKLIST.md. Do not bump blindly: RN 0.73 native code was
not tested by Meta against API 35.

## Hermes ON, New Architecture OFF

`android/gradle.properties`: `hermesEnabled=true`, `newArchEnabled=false`
(template defaults, kept deliberately).

- Hermes: smaller APK, faster startup on low-end devices (our worker
  audience), default and best-tested path for RN 0.73.
- New Architecture (Fabric/TurboModules) off: every current native dep is
  proven on the old architecture; enabling it is a migration requiring a
  full device regression (especially reanimated/gesture-handler swipe),
  not a flag flip. Revisit with the RN upgrade for targetSdk 35.

## Native wiring added in Phase 10

| Gap (UI report) | Fix | Library |
|---|---|---|
| D-NATIVE-PHOTO | `src/services/photoPicker.ts` — system photo picker, downscale 1024px, jpg/png/webp + 2MB validation, wired into ProfileScreen | `react-native-image-picker@7.1.2` (exact pin, RN 0.73-era) |
| D-NATIVE-DATE | `src/components/ui/NativeDateTimeField.tsx` — platform calendar/clock dialogs behind existing `DateField`/`TimeField`; wire formats `YYYY-MM-DD` / `HH:MM` unchanged, formatted from local parts (no UTC day-shift) | `@react-native-community/datetimepicker@7.6.2` (exact pin) |
| D-PUSH (partial) | `src/services/pushNotifications.ts` — Android 13+ `POST_NOTIFICATIONS` runtime request, in-context from Settings toggle; denial keeps pref honestly OFF. FCM token/delivery = Phase 12 (GAP-034), `registerForPush()` returns `'not-configured'` | built-in `PermissionsAndroid`, no new dep |

Web is untouched: `photoPicker.web.ts` / `NativeDateTimeField.web.tsx`
stubs are resolved by webpack (`.web.*` first), so native modules never
enter the web bundle (production webpack build verified green).
`jest.config.js` gained `transformIgnorePatterns` for the two new libs
(they ship untranspiled ESM entries).

## Icon & splash

- Placeholder S-mark generated with Python PIL: navy `#0A1F44` (theme
  navy-900) background, white bold S. Legacy + round PNGs at
  mdpi/hdpi/xhdpi/xxhdpi/xxxhdpi (48–192px), adaptive-icon foregrounds
  (108–432px, S inside safe zone) + `mipmap-anydpi-v26` adaptive XML,
  Play listing icon `docs/android/play-store-icon-512.png` (512×512).
  Replace with final brand artwork before Play submission.
- Minimal splash: `SplashTheme` window background = navy + centred S
  (`drawable/splash_background.xml`), shown until RN first frame. No
  splash library.

## Network security

Release: HTTPS only (`usesCleartextTraffic=false` +
`res/xml/network_security_config.xml` base-config cleartext off).
Debug source-set override allows HTTP only to `10.0.2.2` / `localhost` /
`127.0.0.1` (local dev backend, see `src/constants/config.ts`). A physical
phone testing against a LAN IP in debug will be blocked by this config —
add the LAN IP to the **debug** config only, never to main.

## Build status — honest

**APK/AAB build: BLOCKED on this machine.** No JDK (`java: command not
found`), no Android SDK (`ANDROID_HOME` empty, no `sdkmanager`/`adb`).
Nothing was faked. Evidence that does exist:

- `npx react-native bundle --platform android --dev false` — succeeds,
  2.0 MB production JS bundle (Metro 0.80.12).
- `npx react-native config` — project + 9 autolinked native deps detected.
- All 11 Android XML files parse; gradle/manifest consistency checks pass
  (appId, namespace, versions, Hermes/NewArch flags, no fine location,
  release not debug-signed).
- `npx tsc --noEmit` clean, `npx eslint src __tests__` clean,
  `npx jest` 53/53 (7 e2e skipped without backend env).

First real build + device run must follow ANDROID_BUILD_GUIDE.md on
Ajju's Windows PC (or any machine with JDK 17 + Android SDK). Until then
the Android app is **Implemented, not Verified**.
