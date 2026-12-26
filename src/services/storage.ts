import * as Keychain from 'react-native-keychain';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types/api';

/**
 * Token storage.
 *
 * Purana bug: access aur refresh token ek hi Keychain entry me save hote
 * the (bina `service` option ke setGenericPassword ek hi default entry
 * likhta hai), isliye refresh token save karte hi access token overwrite
 * ho jaata tha aur getToken() ek ko hamesha null deta tha.
 *
 * Fix: har token apni alag Keychain `service` ke under save hota hai
 * (docs/API_CONTRACT.md ke hisaab se):
 *   - shiftmatch.access_token
 *   - shiftmatch.refresh_token
 * Web par src/web/mocks/keychain.js bhi service-wise alag rakhta hai.
 */
const ACCESS_TOKEN_SERVICE = 'shiftmatch.access_token';
const REFRESH_TOKEN_SERVICE = 'shiftmatch.refresh_token';
const USER_KEY = 'shiftmatch.user_data';

export type TokenType = 'access' | 'refresh';

const serviceFor = (type: TokenType): string =>
  type === 'access' ? ACCESS_TOKEN_SERVICE : REFRESH_TOKEN_SERVICE;

export const saveToken = async (
  token: string,
  type: TokenType = 'access',
): Promise<void> => {
  await Keychain.setGenericPassword(type, token, { service: serviceFor(type) });
};

export const saveTokens = async (
  accessToken: string,
  refreshToken: string,
): Promise<void> => {
  await saveToken(accessToken, 'access');
  await saveToken(refreshToken, 'refresh');
};

export const getToken = async (
  type: TokenType = 'access',
): Promise<string | null> => {
  const credentials = await Keychain.getGenericPassword({
    service: serviceFor(type),
  });
  return credentials ? credentials.password : null;
};

export const clearTokens = async (): Promise<void> => {
  await Keychain.resetGenericPassword({ service: ACCESS_TOKEN_SERVICE });
  await Keychain.resetGenericPassword({ service: REFRESH_TOKEN_SERVICE });
};

/** @deprecated clearTokens() use karo — dono token saaf karta hai. */
export const clearToken = clearTokens;

export const saveUser = async (user: User): Promise<void> => {
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
};

export const getUser = async (): Promise<User | null> => {
  const userStr = await AsyncStorage.getItem(USER_KEY);
  return userStr ? (JSON.parse(userStr) as User) : null;
};

export const clearUser = async (): Promise<void> => {
  await AsyncStorage.removeItem(USER_KEY);
};

export const clearAll = async (): Promise<void> => {
  await clearTokens();
  await clearUser();
};
