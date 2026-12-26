import api from './client';
import {
  AvailabilityWindow,
  OtpRequestResult,
  ProfilePatch,
  PublicRole,
  TokenResult,
  User,
} from '../types/api';

export const authApi = {
  /** OTP bhejo. Dev mode me response me dev_otp bhi aata hai. */
  requestOtp: async (phone: string): Promise<OtpRequestResult> => {
    const { data } = await api.post<OtpRequestResult>('/auth/otp/request', { phone });
    return data;
  },

  /**
   * OTP verify. Naya user hai to role zaroori hai — bina role ke backend
   * 400 deta hai aur OTP consume nahi hota, to role choose karke wahi code
   * dobara bhej sakte hain. Role sirf worker|employer ho sakta hai; admin
   * kabhi public signup se nahi banta.
   */
  verifyOtp: async (
    phone: string,
    code: string,
    role?: PublicRole,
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

  /** Photo upload (jpg/png/webp, max 2MB). Web: File/Blob; native: RN file object. */
  uploadPhoto: async (
    file: Blob | { uri: string; name: string; type: string },
  ): Promise<User> => {
    const form = new FormData();
    // RN FormData accepts the {uri,name,type} shape; web accepts Blob/File.
    form.append('file', file as Blob);
    const { data } = await api.post<User>('/me/photo', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  getAvailability: async (): Promise<AvailabilityWindow[]> => {
    const { data } = await api.get<AvailabilityWindow[]>('/me/availability');
    return data;
  },

  /** Replace-all semantics: purani windows hat jaati hain (max 50). */
  putAvailability: async (
    windows: AvailabilityWindow[],
  ): Promise<AvailabilityWindow[]> => {
    const { data } = await api.put<AvailabilityWindow[]>('/me/availability', { windows });
    return data;
  },

  /** Account deletion: PII anonymise, future matches cancel, tokens revoke. */
  deleteMe: async (): Promise<void> => {
    await api.delete('/me');
  },
};
