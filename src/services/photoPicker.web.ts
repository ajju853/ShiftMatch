import type { PhotoPickResult } from './photoPicker';

/**
 * Web stub: ProfileScreen uses the DOM file input on web, so the native
 * picker is never called there. This file exists so webpack never bundles
 * react-native-image-picker (native module) into the web build.
 */
export async function pickProfilePhoto(): Promise<PhotoPickResult> {
  return { status: 'error', message: 'Web par file chooser use karo' };
}
