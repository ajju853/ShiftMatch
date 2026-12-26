import { create } from 'zustand';
import { authApi } from '../api/auth';
import { ApiError, setSessionExpiredHandler } from '../api/client';
import {
  clearAll,
  getToken,
  getUser,
  saveTokens,
  saveUser,
} from '../services/storage';
import { ProfilePatch, Role, User } from '../types/api';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  /** App khulte hi saved session check ho raha hai ya nahi. */
  isBootstrapping: boolean;
  isLoading: boolean;
  bootstrap: () => Promise<void>;
  /** OTP bhejo; dev mode me devOtp wapas aata hai (UI sirf __DEV__ me dikhata hai). */
  requestOtp: (phone: string) => Promise<string | null>;
  /**
   * OTP verify. Naya user + role nahi diya to { needsRole: true } wapas —
   * role choose karke wahi code dobara bhejo.
   */
  verifyOtp: (
    phone: string,
    code: string,
    role?: Role,
  ) => Promise<{ needsRole: boolean; isNewUser: boolean }>;
  refreshProfile: () => Promise<void>;
  updateProfile: (patch: ProfilePatch) => Promise<User>;
  logout: () => Promise<void>;
  /** Session expire (refresh fail) par client ye bulata hai. */
  sessionExpired: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isBootstrapping: true,
  isLoading: false,

  bootstrap: async () => {
    try {
      const [accessToken, savedUser] = await Promise.all([
        getToken('access'),
        getUser(),
      ]);
      if (!accessToken || !savedUser) {
        set({ user: null, isAuthenticated: false });
        return;
      }
      // Saved user se turant andar, phir /me se fresh profile (401 par
      // client khud refresh try karega, fail ho to sessionExpired chalega).
      set({ user: savedUser, isAuthenticated: true });
      const fresh = await authApi.getMe();
      await saveUser(fresh);
      set({ user: fresh, isAuthenticated: true });
    } catch {
      // /me fail (session khatm ya server band) — agar sessionExpired ne
      // pehle hi logout nahi kiya to yahan saaf kar do.
      if (get().isAuthenticated) {
        await clearAll();
        set({ user: null, isAuthenticated: false });
      }
    } finally {
      set({ isBootstrapping: false });
    }
  },

  requestOtp: async (phone: string) => {
    set({ isLoading: true });
    try {
      const result = await authApi.requestOtp(phone);
      return result.dev_otp;
    } finally {
      set({ isLoading: false });
    }
  },

  verifyOtp: async (phone: string, code: string, role?: Role) => {
    set({ isLoading: true });
    try {
      const result = await authApi.verifyOtp(phone, code, role);
      await saveTokens(result.access_token, result.refresh_token);
      await saveUser(result.user);
      set({ user: result.user, isAuthenticated: true });
      return { needsRole: false, isNewUser: result.is_new_user };
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 400 &&
        /role/i.test(error.message)
      ) {
        return { needsRole: true, isNewUser: true };
      }
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  refreshProfile: async () => {
    const fresh = await authApi.getMe();
    await saveUser(fresh);
    set({ user: fresh });
  },

  updateProfile: async (patch: ProfilePatch) => {
    const updated = await authApi.patchMe(patch);
    await saveUser(updated);
    set({ user: updated });
    return updated;
  },

  logout: async () => {
    try {
      const refreshToken = await getToken('refresh');
      if (refreshToken) {
        await authApi.logout(refreshToken);
      }
    } catch {
      // Server par revoke fail ho tab bhi local session saaf hoga.
    } finally {
      await clearAll();
      set({ user: null, isAuthenticated: false });
    }
  },

  sessionExpired: () => {
    clearAll().catch(() => undefined);
    set({ user: null, isAuthenticated: false });
  },
}));

// API client ka refresh fail ho to seedha login screen.
setSessionExpiredHandler(() => {
  useAuthStore.getState().sessionExpired();
});
