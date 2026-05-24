import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi } from '../api/auth';
import { saveToken, getToken, clearToken, saveUser, getUser, clearUser } from '../services/storage';
import { User, UserRole } from '../types/user';

interface AuthState {
    user: User | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    requestOTP: (phone: string) => Promise<void>;
    verifyOTP: (phone: string, code: string) => Promise<void>;
    logout: () => Promise<void>;
    updateUser: (data: Partial<User>) => void;
    setRole: (role: UserRole) => void;
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set, get) => ({
            user: null,
            isAuthenticated: false,
            isLoading: false,

            requestOTP: async (phone: string) => {
                set({ isLoading: true });
                try {
                    await authApi.requestOTP(phone);
                } catch (error: any) {
                    console.error('OTP request failed:', error);
                    throw error;
                } finally {
                    set({ isLoading: false });
                }
            },

            verifyOTP: async (phone: string, code: string) => {
                set({ isLoading: true });
                try {
                    const response = await authApi.verifyOTP(phone, code);
                    const { user, accessToken, refreshToken } = response.data;
                    await saveToken(accessToken);
                    await saveToken(refreshToken, 'refresh');
                    await saveUser(user);
                    set({ user, isAuthenticated: true });
                } catch (error: any) {
                    console.error('OTP verification failed:', error);
                    throw error;
                } finally {
                    set({ isLoading: false });
                }
            },

            logout: async () => {
                try {
                    await authApi.logout();
                } catch (error) {
                    console.error('Logout API error:', error);
                } finally {
                    await clearToken();
                    await clearUser();
                    set({ user: null, isAuthenticated: false });
                }
            },

            updateUser: (data: Partial<User>) => {
                set((state) => ({
                    user: state.user ? { ...state.user, ...data } : null,
                }));
                if (get().user) {
                    saveUser({ ...get().user, ...data });
                }
            },

            setRole: (role: UserRole) => {
                set((state) => ({
                    user: state.user ? { ...state.user, role } : null,
                }));
            },
        }),
        {
            name: 'auth-storage',
            storage: createJSONStorage(() => AsyncStorage),
            partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
        }
    )
);
