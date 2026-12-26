import { create } from 'zustand';
import { authApi } from '../api/auth';
import { ApiError, isOfflineError, setSessionExpiredHandler } from '../api/client';
import {
  clearAll,
  getToken,
  getUser,
  saveTokens,
  saveUser,
} from '../services/storage';
import { ProfilePatch, PublicRole, User } from '../types/api';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isBootstrapping: boolean;
  isLoading: boolean;
  /** New signup -> onboarding flow (skippable, resumable from Profile). */
  needsOnboarding: boolean;
  /** Shown on the login screen after a forced logout. */
  sessionNotice: string | null;
  /** Bootstrap could not reach the server; saved session is kept. */
  bootstrapOffline: boolean;
  bootstrap: () => Promise<void>;
  requestOtp: (phone: string) => Promise<string | null>;
  verifyOtp: (
    phone: string,
    code: string,
    role?: PublicRole,
  ) => Promise<{ needsRole: boolean; isNewUser: boolean }>;
  refreshProfile: () => Promise<void>;
  updateProfile: (patch: ProfilePatch) => Promise<User>;
  uploadPhoto: (file: Blob | { uri: string; name: string; type: string }) => Promise<User>;
  completeOnboarding: () => void;
  deleteAccount: () => Promise<void>;
  logout: () => Promise<void>;
  sessionExpired: () => void;
  clearSessionNotice: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isBootstrapping: true,
  isLoading: false,
  needsOnboarding: false,
  sessionNotice: null,
  bootstrapOffline: false,

  bootstrap: async () => {
    try {
      const [accessToken, savedUser] = await Promise.all([getToken('access'), getUser()]);
      if (!accessToken || !savedUser) {
        set({ user: null, isAuthenticated: false });
        return;
      }
      set({ user: savedUser, isAuthenticated: true });
      const fresh = await authApi.getMe();
      await saveUser(fresh);
      set({ user: fresh, isAuthenticated: true, bootstrapOffline: false });
    } catch (error) {
      if (isOfflineError(error) && get().isAuthenticated) {
        // Network blip must not destroy the session (Phase 8 audit fix):
        // keep the saved user, surface an offline banner, retry on demand.
        set({ bootstrapOffline: true });
      } else if (get().isAuthenticated) {
        await clearAll();
        set({
          user: null,
          isAuthenticated: false,
          sessionNotice: 'Session khatm ho gaya. Dobara login karo.',
        });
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

  verifyOtp: async (phone: string, code: string, role?: PublicRole) => {
    set({ isLoading: true });
    try {
      const result = await authApi.verifyOtp(phone, code, role);
      await saveTokens(result.access_token, result.refresh_token);
      await saveUser(result.user);
      set({
        user: result.user,
        isAuthenticated: true,
        needsOnboarding: result.is_new_user,
        sessionNotice: null,
        bootstrapOffline: false,
      });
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
    set({ user: fresh, bootstrapOffline: false });
  },

  updateProfile: async (patch: ProfilePatch) => {
    const updated = await authApi.patchMe(patch);
    await saveUser(updated);
    set({ user: updated });
    return updated;
  },

  uploadPhoto: async file => {
    const updated = await authApi.uploadPhoto(file);
    await saveUser(updated);
    set({ user: updated });
    return updated;
  },

  completeOnboarding: () => set({ needsOnboarding: false }),

  deleteAccount: async () => {
    await authApi.deleteMe();
    await clearAll();
    set({
      user: null,
      isAuthenticated: false,
      needsOnboarding: false,
      sessionNotice: 'Account delete ho gaya hai.',
    });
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
      set({ user: null, isAuthenticated: false, needsOnboarding: false });
    }
  },

  sessionExpired: () => {
    clearAll().catch(() => undefined);
    set({
      user: null,
      isAuthenticated: false,
      needsOnboarding: false,
      sessionNotice: 'Session khatm ho gaya. Dobara login karo.',
    });
  },

  clearSessionNotice: () => set({ sessionNotice: null }),
}));

setSessionExpiredHandler(() => {
  useAuthStore.getState().sessionExpired();
});
