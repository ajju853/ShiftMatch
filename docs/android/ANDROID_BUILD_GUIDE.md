# ShiftMatch — Android Build Guide (Windows PC)

Exact steps for Ajju's Windows machine. This machine (Linux VM) has no
JDK/Android SDK, so the first real APK build happens here. Nothing below
has been run yet — treat the first run as a verification task and note
any error verbatim.

## 1. Install prerequisites (one-time)

1. **Node.js 18 LTS or newer** — https://nodejs.org (check: `node -v`).
2. **JDK 17** — install via Android Studio (next step bundles a JDK) or
   Temurin 17 from https://adoptium.net. RN 0.73 requires JDK 17 exactly;
   JDK 21+ breaks the Gradle/Kotlin versions in this project.
3. **Android Studio** (latest stable) — https://developer.android.com/studio
   During setup install: Android SDK Platform 34, Android SDK Build-Tools
   34.0.0, Android SDK Command-line Tools, and (optional) an emulator
   system image (API 34, Google APIs, x86_64).
   In SDK Manager also confirm **NDK (Side by side) 25.1.8937393** —
   `android/build.gradle` pins it; Gradle can auto-download it if
   licences are accepted.

## 2. Environment variables (one-time)

Windows Settings → search "environment variables" → Edit the system
environment variables → Environment Variables. Add for your user:

| Variable | Value (adjust username) |
|---|---|
| `ANDROID_HOME` | `C:\Users\<you>\AppData\Local\Android\Sdk` |
| `JAVA_HOME` | `C:\Program Files\Android\Android Studio\jbr` (bundled JDK 17) or your Temurin 17 path |

Append to `Path`: `%ANDROID_HOME%\platform-tools`,
`%ANDROID_HOME%\cmdline-tools\latest\bin`, `%JAVA_HOME%\bin`.

Open a **new** PowerShell and verify:

```powershell
java -version        # must say 17.x
adb --version
sdkmanager --list | Select-String "platforms;android-34"
```

Accept SDK licences once: `sdkmanager --licenses` (answer `y`).

## 3. Get the code and JS dependencies

```powershell
git clone <repo-url> ShiftMatch
cd ShiftMatch
git checkout feat/complete-product
npm install
```

## 4. Backend for the app to talk to

The app's dev API base is `http://10.0.2.2:8000` on the emulator
(`src/constants/config.ts`) — that reaches your PC's localhost. Start the
backend first (see backend README), then:

- **Emulator:** no config change needed.
- **Physical phone (same Wi-Fi):** run backend with `--host 0.0.0.0`,
  temporarily set `DEV_BASE_URL` in `src/constants/config.ts` to
  `http://<your-PC-LAN-IP>:8000`, and add that IP as a `<domain>` in
  `android/app/src/debug/res/xml/network_security_config.xml` (debug
  only — never in `src/main`). Revert both before committing.

## 5. Build & run debug

```powershell
# Terminal 1: Metro bundler
npm start

# Terminal 2: build + install + launch on emulator/connected phone
npm run android
```

Or pure Gradle (no Metro needed for a standalone debug APK; JS is bundled
by the RN gradle plugin for release, debug expects Metro):

```powershell
cd android
.\gradlew.bat assembleDebug
# APK: android\app\build\outputs\apk\debug\app-debug.apk
adb install -r app\build\outputs\apk\debug\app-debug.apk
```

First Gradle run downloads Gradle 8.3 + dependencies — several minutes
and ~1–2 GB. If `debug.keystore` is missing on a fresh clone, regenerate
it per RELEASE_SIGNING.md.

### First-run verification checklist (record results)

- [ ] App installs, splash (navy + S) shows, welcome screen renders.
- [ ] OTP login against local backend works (worker + employer).
- [ ] Discover swipe is smooth (reanimated/gesture-handler native code).
- [ ] Profile photo picker opens system picker; chosen photo uploads.
- [ ] Shift create: date/time open platform calendar/clock dialogs.
- [ ] Settings → Push notifications ON asks Android 13+ permission;
      deny → pref stays OFF with honest toast; allow → pref ON.
- [ ] Chat WebSocket connects; notifications centre loads.
- [ ] TalkBack pass on welcome/discover/profile (GAP-031).
- [ ] Test on a low-end/older device or API 26–30 emulator image too.

## 6. Release AAB (Play upload)

1. Create the upload keystore + `~/.gradle/gradle.properties` entries —
   RELEASE_SIGNING.md.
2. Bump `versionCode`/`versionName` in `android/app/build.gradle`.
3. Point the app at production: `API_CONFIG.BASE_URL` release value in
   `src/constants/config.ts` must be the real HTTPS API domain.
4. Build:

```powershell
cd android
.\gradlew.bat bundleRelease
# AAB: android\app\build\outputs\bundle\release\app-release.aab
```

5. Smoke-test the release build before upload:
   `.\gradlew.bat assembleRelease`, install the APK on a phone, run the
   checklist above (release uses Hermes bytecode + bundled JS, no Metro).

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| `SDK location not found` | `ANDROID_HOME` unset, or create `android\local.properties` with `sdk.dir=C:\\Users\\<you>\\AppData\\Local\\Android\\Sdk` (git-ignored) |
| `Unsupported class file major version` | Wrong JDK — must be 17 (`java -version`) |
| `Failed to install … INSTALL_FAILED_UPDATE_INCOMPATIBLE` | Old build with different signing key installed — uninstall first |
| Red screen "Unable to load script" | Metro not running (`npm start`) or phone can't reach PC — `adb reverse tcp:8081 tcp:8081` |
| Cleartext HTTP blocked | Expected outside debug allowlist — see §4 |
| NDK/CMake errors | Install NDK 25.1.8937393 in SDK Manager |

## CI note

`.github/workflows` exists but the trigger fix (main/develop → master)
is still pending manual repair (GitHub App lacks workflows permission).
An Android CI job (JDK 17 + `assembleDebug`) should be added once that
is fixed; until then builds are local-only.
