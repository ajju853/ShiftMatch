import axios from 'axios';
import { API_CONFIG } from '../constants/config';
import { getToken, saveToken, clearToken } from '../services/storage';

const api = axios.create({
    baseURL: API_CONFIG.BASE_URL,
    timeout: API_CONFIG.TIMEOUT,
    headers: {
        'Content-Type': 'application/json',
    },
});

api.interceptors.request.use(
    async (config) => {
        const token = await getToken();
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;
        
        if (error.response?.status === 401 && !originalRequest._retry) {
            originalRequest._retry = true;
            
            try {
                const refreshToken = await getToken('refresh');
                const response = await axios.post(`${API_CONFIG.BASE_URL}/auth/refresh`, {
                    refreshToken,
                });
                
                const { accessToken, refreshToken: newRefreshToken } = response.data.data;
                await saveToken(accessToken);
                await saveToken(newRefreshToken, 'refresh');
                
                originalRequest.headers.Authorization = `Bearer ${accessToken}`;
                return api(originalRequest);
            } catch (refreshError) {
                await clearToken();
                return Promise.reject(refreshError);
            }
        }
        
        return Promise.reject(error);
    }
);

export default api;
