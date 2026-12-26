/**
 * Phase 10 native wiring: pure logic behind the photo picker, native
 * date/time fields, and push-permission gate. Native modules are mocked;
 * the real dialogs can only be verified on a device (see
 * docs/android/ANDROID_BUILD_GUIDE.md).
 */
jest.mock('react-native', () => ({
  Platform: { OS: 'android', Version: 34 },
  PermissionsAndroid: {
    PERMISSIONS: { POST_NOTIFICATIONS: 'android.permission.POST_NOTIFICATIONS' },
    RESULTS: { GRANTED: 'granted', DENIED: 'denied', NEVER_ASK_AGAIN: 'never_ask_again' },
    check: jest.fn(async () => true),
    request: jest.fn(async () => 'granted'),
  },
  Pressable: 'Pressable',
  StyleSheet: { create: (s: Record<string, unknown>) => s },
  Text: 'Text',
  View: 'View',
}));

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
}));

jest.mock('@react-native-community/datetimepicker', () => 'DateTimePicker');
jest.mock('react-native-vector-icons/Ionicons', () => 'Ionicons');

import { launchImageLibrary } from 'react-native-image-picker';
import {
  formatDateValue,
  formatTimeValue,
  parseDateValue,
  parseTimeValue,
} from '../src/components/ui/NativeDateTimeField';
import { pickProfilePhoto, validatePickedPhoto } from '../src/services/photoPicker';
import {
  needsNotificationPermission,
  registerForPush,
  requestPushPermission,
} from '../src/services/pushNotifications';

const mockLaunch = launchImageLibrary as jest.Mock;

describe('photo picker validation (POST /me/photo contract)', () => {
  it('accepts a jpg under 2MB and keeps uri/name/type', () => {
    expect(
      validatePickedPhoto({ uri: 'file:///x.jpg', type: 'image/jpeg', fileSize: 1000, fileName: 'x.jpg' }),
    ).toEqual({ status: 'picked', photo: { uri: 'file:///x.jpg', name: 'x.jpg', type: 'image/jpeg' } });
  });

  it('rejects >2MB and non-image types with honest messages', () => {
    expect(validatePickedPhoto({ uri: 'u', type: 'image/png', fileSize: 3 * 1024 * 1024 }).status).toBe('error');
    expect(validatePickedPhoto({ uri: 'u', type: 'image/gif', fileSize: 10 }).status).toBe('error');
    expect(validatePickedPhoto({}).status).toBe('error');
  });

  it('maps picker cancel/error/asset results', async () => {
    mockLaunch.mockResolvedValueOnce({ didCancel: true });
    await expect(pickProfilePhoto()).resolves.toEqual({ status: 'cancelled' });

    mockLaunch.mockResolvedValueOnce({ errorCode: 'permission' });
    const denied = await pickProfilePhoto();
    expect(denied.status).toBe('error');

    mockLaunch.mockResolvedValueOnce({
      assets: [{ uri: 'file:///p.webp', type: 'image/webp', fileSize: 500 }],
    });
    await expect(pickProfilePhoto()).resolves.toEqual({
      status: 'picked',
      photo: { uri: 'file:///p.webp', name: 'profile.webp', type: 'image/webp' },
    });
  });
});

describe('native date/time value formats (no timezone day-shift)', () => {
  it('formats local parts as YYYY-MM-DD and HH:MM', () => {
    const d = new Date(2026, 11, 28, 9, 5);
    expect(formatDateValue(d)).toBe('2026-12-28');
    expect(formatTimeValue(d)).toBe('09:05');
  });

  it('parses wire values back to the same local day/time', () => {
    const fallback = new Date(2026, 0, 1, 12, 0);
    expect(formatDateValue(parseDateValue('2026-12-28', fallback))).toBe('2026-12-28');
    expect(formatTimeValue(parseTimeValue('18:30', fallback))).toBe('18:30');
    expect(parseDateValue('garbage', fallback)).toBe(fallback);
    expect(parseTimeValue('', fallback)).toBe(fallback);
  });
});

describe('push permission gate', () => {
  it('runtime permission only on Android 13+ (API 33)', () => {
    expect(needsNotificationPermission('android', 33)).toBe(true);
    expect(needsNotificationPermission('android', 32)).toBe(false);
    expect(needsNotificationPermission('ios', 17)).toBe(false);
    expect(needsNotificationPermission('web', 0)).toBe(false);
  });

  it('requests on Android 14 and reports granted', async () => {
    await expect(requestPushPermission()).resolves.toBe('granted');
  });

  it('FCM registration is honestly not-configured (Phase 12)', async () => {
    await expect(registerForPush()).resolves.toBe('not-configured');
  });
});
