import { PermissionsAndroid, Platform } from 'react-native';

/**
 * Push-notification permission flow (Phase 10, D-PUSH / GAP-034 partial).
 *
 * What exists now:
 * - POST_NOTIFICATIONS declared in AndroidManifest.xml.
 * - Runtime request on Android 13+ (API 33), triggered ONLY when the user
 *   turns "Push notifications" ON in Settings — never on first launch
 *   (Play policy + user trust: ask in context, with the benefit visible).
 *
 * What does NOT exist yet (honest stub, Phase 12 / GAP-034):
 * - No FCM: no google-services.json, no Firebase project, no device-token
 *   registration endpoint wired. `registerForPush` therefore returns
 *   'not-configured' instead of faking a token. In-app notifications
 *   (Notifications centre) work regardless of this permission.
 */
export type PushPermissionStatus =
  | 'granted'
  | 'denied'
  | 'never_ask_again'
  | 'not_required' // Android < 13 or non-Android: no runtime permission
  | 'unsupported'; // web

/** Pure gate, unit-tested: runtime permission exists only on Android 13+. */
export function needsNotificationPermission(os: string, apiLevel: number): boolean {
  return os === 'android' && apiLevel >= 33;
}

function androidApiLevel(): number {
  return typeof Platform.Version === 'number' ? Platform.Version : 0;
}

export async function checkPushPermission(): Promise<PushPermissionStatus> {
  if (Platform.OS === 'web') {
    return 'unsupported';
  }
  if (!needsNotificationPermission(Platform.OS, androidApiLevel())) {
    return 'not_required';
  }
  const granted = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
  );
  return granted ? 'granted' : 'denied';
}

export async function requestPushPermission(): Promise<PushPermissionStatus> {
  if (Platform.OS === 'web') {
    return 'unsupported';
  }
  if (!needsNotificationPermission(Platform.OS, androidApiLevel())) {
    return 'not_required';
  }
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    {
      title: 'Notifications allow karo?',
      message:
        'Shift accept, cancel ya reminder ki khabar turant phone par milegi. Kabhi bhi Settings se band kar sakte ho.',
      buttonPositive: 'Allow karo',
      buttonNegative: 'Abhi nahi',
    },
  );
  if (result === PermissionsAndroid.RESULTS.GRANTED) {
    return 'granted';
  }
  if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
    return 'never_ask_again';
  }
  return 'denied';
}

/**
 * FCM device-token registration — NOT configured yet. Returns an honest
 * status; callers must not claim push delivery works until Phase 12 wires
 * Firebase (google-services.json + token endpoint + server sender).
 */
export async function registerForPush(): Promise<'not-configured'> {
  return 'not-configured';
}
