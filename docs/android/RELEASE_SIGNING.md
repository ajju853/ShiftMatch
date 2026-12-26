# ShiftMatch — Release Signing

**Rule: no real keystore, password, or alias secret is ever committed.**
`.gitignore` ignores `*.keystore` and `*.jks` repo-wide.

## Debug signing

`android/app/build.gradle` debug config uses the standard RN template
`debug.keystore` (alias `androiddebugkey`, password `android` — public,
well-known). The file exists locally from the template but is git-ignored;
on a fresh clone regenerate it:

```bash
cd android/app
keytool -genkeypair -v -storetype PKCS12 -keystore debug.keystore \
  -alias androiddebugkey -storepass android -keypass android \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -dname "CN=Android Debug,O=Android,C=US"
```

Debug-signed builds are for development only and are rejected by Play.

## Release signing (upload key)

The release `signingConfig` reads four values from environment variables
(CI) or `~/.gradle/gradle.properties` (local machine, **outside** the
repo). If unset, release builds are left unsigned and fail at the signing
step — they never silently fall back to the debug key.

| Variable / gradle property | Meaning |
|---|---|
| `SHIFTMATCH_RELEASE_STORE_FILE` | Absolute path to the upload keystore |
| `SHIFTMATCH_RELEASE_STORE_PASSWORD` | Keystore password |
| `SHIFTMATCH_RELEASE_KEY_ALIAS` | Key alias |
| `SHIFTMATCH_RELEASE_KEY_PASSWORD` | Key password |

### One-time: create the upload keystore (Ajju, on his PC)

```powershell
keytool -genkeypair -v -storetype PKCS12 `
  -keystore "$env:USERPROFILE\shiftmatch-upload.keystore" `
  -alias shiftmatch-upload -keyalg RSA -keysize 2048 -validity 10000
```

Answer the name/org prompts, choose strong passwords, and **back the file
+ passwords up in two places** (password manager + offline copy). With
Play App Signing, Google holds the app signing key and this is only the
upload key — losing it is recoverable via Play Console support, but it
still blocks releases until reset.

### Local builds: `C:\Users\<you>\.gradle\gradle.properties`

```properties
SHIFTMATCH_RELEASE_STORE_FILE=C:/Users/<you>/shiftmatch-upload.keystore
SHIFTMATCH_RELEASE_STORE_PASSWORD=<secret>
SHIFTMATCH_RELEASE_KEY_ALIAS=shiftmatch-upload
SHIFTMATCH_RELEASE_KEY_PASSWORD=<secret>
```

Forward slashes in the path; this file lives outside the repo and must
never be copied into it.

### CI builds

Inject the same four names as CI secrets (keystore as a base64 secret
decoded to a temp file whose path goes in `SHIFTMATCH_RELEASE_STORE_FILE`).
Never echo them in logs.

## Build the release bundle

```powershell
cd android
.\gradlew.bat bundleRelease
# → android\app\build\outputs\bundle\release\app-release.aab
```

Verify before upload: `jarsigner -verify` is not applicable to AABs; use
Play Console's bundle explorer, or build `assembleRelease` and check
`apksigner verify --print-certs app-release.apk` shows the upload cert,
not `CN=Android Debug`.

## Versioning

`versionCode` (integer, must increase every upload) and `versionName`
(user-visible) live in `android/app/build.gradle` — currently `1` /
`1.0.0`. Bump both in the release commit; keep `versionName` in sync with
`package.json` version.
