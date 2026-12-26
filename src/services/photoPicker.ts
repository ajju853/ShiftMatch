import { launchImageLibrary } from 'react-native-image-picker';

/**
 * Native profile-photo picker (Phase 10, closes D-NATIVE-PHOTO).
 *
 * Library: react-native-image-picker 7.1.2 (exact pin) — the version
 * contemporary with RN 0.73.4. It uses the Android system photo picker /
 * ACTION_GET_CONTENT, so NO storage or camera permission is needed and
 * none is declared in AndroidManifest.xml (see docs/android/PERMISSIONS.md).
 * Web keeps the DOM <input type=file> path in ProfileScreen; webpack
 * resolves photoPicker.web.ts instead of this file.
 *
 * Backend contract (POST /me/photo): jpg/png/webp, max 2MB. We downscale
 * to max 1024px and validate type/size here so the user gets an instant,
 * honest error instead of a server 422.
 */
export type PickedPhoto = { uri: string; name: string; type: string };

export type PhotoPickResult =
  | { status: 'picked'; photo: PickedPhoto }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Pure validation, unit-tested in __tests__/native.test.ts. */
export function validatePickedPhoto(asset: {
  uri?: string;
  type?: string;
  fileSize?: number;
  fileName?: string;
}): PhotoPickResult {
  if (!asset.uri) {
    return { status: 'error', message: 'Photo nahi mili, dobara try karo' };
  }
  const type = asset.type ?? 'image/jpeg';
  if (!ALLOWED_PHOTO_TYPES.includes(type)) {
    return { status: 'error', message: 'Sirf JPG, PNG ya WebP photo chalegi' };
  }
  if (asset.fileSize != null && asset.fileSize > MAX_PHOTO_BYTES) {
    return { status: 'error', message: 'Photo 2MB se chhoti rakho' };
  }
  const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  return {
    status: 'picked',
    photo: { uri: asset.uri, name: asset.fileName ?? `profile.${ext}`, type },
  };
}

export async function pickProfilePhoto(): Promise<PhotoPickResult> {
  const response = await launchImageLibrary({
    mediaType: 'photo',
    selectionLimit: 1,
    maxWidth: 1024,
    maxHeight: 1024,
    quality: 0.8,
    includeBase64: false,
  });
  if (response.didCancel) {
    return { status: 'cancelled' };
  }
  if (response.errorCode) {
    return {
      status: 'error',
      message:
        response.errorCode === 'permission'
          ? 'Photo ki permission nahi mili. Settings se allow karo ya bina photo ke aage badho — initials dikhenge.'
          : 'Photo picker khul nahi paya, dobara try karo',
    };
  }
  const asset = response.assets?.[0];
  if (!asset) {
    return { status: 'cancelled' };
  }
  return validatePickedPhoto(asset);
}
