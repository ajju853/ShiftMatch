# Evidence — Phase 10 Android (2026-12-26)
Implemented, not Verified. android/ from RN 0.73.4 official template, com.shiftmatch.app,
min21/target34, Hermes on, permissions internet/notifications/coarse location,
cleartext debug-only, release signing env-based no keystore committed, S icon all densities.
Native photo picker + datetime picker wired, push permission flow honest stub.
Verified: react-native bundle android 2.0MB, config autolink 9 deps, XML 11/11,
tsc/eslint clean, Jest 53/53 (coordinator re-run). APK BLOCKED: no JDK/Android SDK here.
Ajju Windows build steps: docs/android/ANDROID_BUILD_GUIDE.md.
Risks: targetSdk34 vs Play API35, coarse location unused runtime, report/block needed
for Play UGC, R8 off. Decision: PASS_WITH_ACCEPTED_RISK (build blocked).
