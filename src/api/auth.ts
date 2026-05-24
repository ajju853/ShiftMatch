import api from './client';
import { ApiResponse } from '../types/api';
import { User } from '../types/user';

export const authApi = {
    requestOTP: async (phone: string): Promise<ApiResponse<{ expiresIn: number }>> => {
        const response = await api.post('/auth/otp/request', { phone });
        return response.data;
    },
    
    verifyOTP: async (phone: string, code: string): Promise<ApiResponse<{
        user: User;
        accessToken: string;
        refreshToken: string;
    }>> => {
        const response = await api.post('/auth/otp/verify', { phone, code });
        return response.data;
    },
    
    logout: async (): Promise<ApiResponse> => {
        const response = await api.post('/auth/logout');
        return response.data;
    },
    
    refreshToken: async (refreshToken: string): Promise<ApiResponse<{
        accessToken: string;
        refreshToken: string;
    }>> => {
        const response = await api.post('/auth/refresh', { refreshToken });
        return response.data;
    },
};
