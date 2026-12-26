/**
 * Token storage bug ka regression test.
 *
 * Purana bug: access + refresh token ek hi Keychain entry me save hote the,
 * refresh save karte hi access overwrite ho jaata tha. Ab dono alag
 * `service` keys me jaate hain — ye test wahi prove karta hai.
 */

// Service-wise alag entry rakhne wala Keychain fake (native jaisa behaviour).
jest.mock('react-native-keychain', () => {
  const store = new Map<string, { username: string; password: string }>();
  const serviceOf = (options?: { service?: string }) =>
    options?.service || 'default';
  return {
    setGenericPassword: jest.fn(
      async (username: string, password: string, options?: { service?: string }) => {
        store.set(serviceOf(options), { username, password });
        return true;
      },
    ),
    getGenericPassword: jest.fn(async (options?: { service?: string }) => {
      const entry = store.get(serviceOf(options));
      return entry ? { ...entry, service: serviceOf(options) } : false;
    }),
    resetGenericPassword: jest.fn(async (options?: { service?: string }) => {
      store.delete(serviceOf(options));
      return true;
    }),
    __store: store,
  };
});

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (key: string) => store.get(key) ?? null),
      setItem: jest.fn(async (key: string, value: string) => {
        store.set(key, value);
      }),
      removeItem: jest.fn(async (key: string) => {
        store.delete(key);
      }),
    },
  };
});

import * as Keychain from 'react-native-keychain';
import {
  clearTokens,
  getToken,
  saveToken,
  saveTokens,
} from '../src/services/storage';

describe('token storage', () => {
  beforeEach(async () => {
    await clearTokens();
  });

  it('access aur refresh token ek doosre ko overwrite nahi karte', async () => {
    await saveTokens('access-123', 'refresh-456');
    await expect(getToken('access')).resolves.toBe('access-123');
    await expect(getToken('refresh')).resolves.toBe('refresh-456');
  });

  it('alag Keychain service keys use hoti hain', async () => {
    await saveToken('access-123', 'access');
    await saveToken('refresh-456', 'refresh');
    expect(Keychain.setGenericPassword).toHaveBeenCalledWith(
      'access',
      'access-123',
      { service: 'shiftmatch.access_token' },
    );
    expect(Keychain.setGenericPassword).toHaveBeenCalledWith(
      'refresh',
      'refresh-456',
      { service: 'shiftmatch.refresh_token' },
    );
  });

  it('rotation par naye tokens purano ki jagah le lete hain', async () => {
    await saveTokens('access-1', 'refresh-1');
    await saveTokens('access-2', 'refresh-2');
    await expect(getToken('access')).resolves.toBe('access-2');
    await expect(getToken('refresh')).resolves.toBe('refresh-2');
  });

  it('clearTokens dono saaf karta hai', async () => {
    await saveTokens('access-123', 'refresh-456');
    await clearTokens();
    await expect(getToken('access')).resolves.toBeNull();
    await expect(getToken('refresh')).resolves.toBeNull();
  });
});
