import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { API_CONFIG } from '../constants/config';
import { clearTokens, getToken, saveTokens } from '../services/storage';
import { TokenResult } from '../types/api';

/**
 * Ek hi typed API client (docs/API_CONTRACT.md).
 * - Har request me Authorization: Bearer <access_token>
 * - 401 aaye to ek baar /auth/refresh (rotation) karke request retry
 * - Refresh bhi fail ho to tokens saaf + session-expired handler (logout)
 */

type SessionExpiredHandler = () => void;
let sessionExpiredHandler: SessionExpiredHandler | null = null;

/** authStore yahan apna logout register karta hai. */
export const setSessionExpiredHandler = (
  handler: SessionExpiredHandler | null,
): void => {
  sessionExpiredHandler = handler;
};

export class ApiError extends Error {
  status: number | null;
  constructor(message: string, status: number | null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** Backend error body { detail: "..." } se saaf message nikalo. */
export const apiErrorMessage = (error: unknown): string => {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (axios.isAxiosError(error)) {
    const detail = (error.response?.data as { detail?: unknown } | undefined)
      ?.detail;
    if (typeof detail === 'string') {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0] as { msg?: string };
      if (first?.msg) {
        return first.msg;
      }
    }
    if (!error.response) {
      return 'Server se connect nahi ho paya. Backend chal raha hai kya?';
    }
    return `Request fail hui (${error.response.status})`;
  }
  return error instanceof Error ? error.message : 'Kuch galat ho gaya';
};

const toApiError = (error: AxiosError): ApiError =>
  new ApiError(apiErrorMessage(error), error.response?.status ?? null);

const api = axios.create({
  baseURL: API_CONFIG.BASE_URL,
  timeout: API_CONFIG.TIMEOUT,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const token = await getToken('access');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Ek saath kai 401 aaye to refresh sirf ek baar chalega.
let refreshPromise: Promise<string> | null = null;

const refreshAccessToken = async (): Promise<string> => {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const refreshToken = await getToken('refresh');
      if (!refreshToken) {
        throw new ApiError('Session khatm ho gaya, dobara login karo', 401);
      }
      // Interceptor wala instance nahi — warna refresh par bhi 401 loop banega.
      const response = await axios.post<TokenResult>(
        `${API_CONFIG.BASE_URL}/auth/refresh`,
        { refresh_token: refreshToken },
        { timeout: API_CONFIG.TIMEOUT },
      );
      await saveTokens(response.data.access_token, response.data.refresh_token);
      return response.data.access_token;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

api.interceptors.response.use(
  response => response,
  async (error: AxiosError) => {
    const original = error.config as RetryableConfig | undefined;
    const isAuthEndpoint = original?.url?.startsWith('/auth/');

    if (error.response?.status === 401 && original && !original._retry && !isAuthEndpoint) {
      original._retry = true;
      try {
        const accessToken = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${accessToken}`;
        return await api(original);
      } catch {
        await clearTokens();
        sessionExpiredHandler?.();
        return Promise.reject(
          new ApiError('Session khatm ho gaya, dobara login karo', 401),
        );
      }
    }
    return Promise.reject(toApiError(error));
  },
);

export default api;
