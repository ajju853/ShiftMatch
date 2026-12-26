import api from './client';
import {
  OtpRequestResult,
  ProfilePatch,
  Role,
  TokenResult,
  User,
} from '../types/api';

export const authApi = {
  /** OTP bhejo. Dev mode me response me dev_otp bhi aata hai. */
  requestOtp: async (phone: string): Promise<OtpRequestResult> => {
    const { data } = await api.post<OtpRequestResult>('/auth/otp/request', {
      phone,
    });
    return data;
  },

  /**
   * OTP verify. Naya user hai to role zaroori hai — bina role ke backend
   * 400 deta hai ("role ... is required for a new user") aur OTP consume
   * nahi hota, to role choose karke wahi code dobara bhej sakte hain.
   */
  verifyOtp: async (
    phone: string,
    code: string,
    role?: Role,
  ): Promise<TokenResult> => {
    const { data } = await api.post<TokenResult>('/auth/otp/verify', {
      phone,
      code,
      ...(role ? { role } : {}),
    });
    return data;
  },

  logout: async (refreshToken: string): Promise<void> => {
    await api.post('/auth/logout', { refresh_token: refreshToken });
  },

  getMe: async (): Promise<User> => {
    const { data } = await api.get<User>('/me');
    return data;
  },

  patchMe: async (patch: ProfilePatch): Promise<User> => {
    const { data } = await api.patch<User>('/me', patch);
    return data;
  },
};
