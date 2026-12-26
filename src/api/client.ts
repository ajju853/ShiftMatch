import axios, { AxiosError, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { API_CONFIG } from '../constants/config';
import { clearTokens, getToken, saveTokens } from '../services/storage';
import { ApiErrorEnvelope, Page, TokenResult } from '../types/api';

/**
 * Ek hi typed API client (docs/API_CONTRACT.md).
 * - Har request me Authorization: Bearer <access_token>
 * - 401 aaye to ek baar /auth/refresh (rotation) karke request retry
 * - Refresh bhi fail ho to tokens saaf + session-expired handler (logout)
 * - Error envelope { error: { code, message, details }, detail } parse hota
 *   hai; code/details ApiError par milte hain taaki UI sahi state dikha sake
 *   (offline vs session-expired vs forbidden vs validation vs conflict).
 */

type SessionExpiredHandler = () => void;
let sessionExpiredHandler: SessionExpiredHandler | null = null;

/** authStore yahan apna logout register karta hai. */
export const setSessionExpiredHandler = (
  handler: SessionExpiredHandler | null,
): void => {
  sessionExpiredHandler = handler;
};

export type ApiErrorKind =
  | 'offline'
  | 'session_expired'
  | 'forbidden'
  | 'not_found'
  | 'validation'
  | 'conflict'
  | 'rate_limited'
  | 'server'
  | 'unknown';

export class ApiError extends Error {
  status: number | null;
  code: string | null;
  details: Record<string, unknown> | null;
  kind: ApiErrorKind;
  constructor(
    message: string,
    status: number | null,
    code: string | null = null,
    details: Record<string, unknown> | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.kind = kindForStatus(status, code);
  }
}

export const kindForStatus = (status: number | null, code?: string | null): ApiErrorKind => {
  if (status == null) {
    return 'offline';
  }
  if (status === 401) {
    return 'session_expired';
  }
  if (status === 403) {
    return 'forbidden';
  }
  if (status === 404) {
    return 'not_found';
  }
  if (status === 409 || code === 'RESOURCE_CONFLICT' || code === 'AVAILABILITY_CONFLICT') {
    return 'conflict';
  }
  if (status === 422 || status === 400) {
    return 'validation';
  }
  if (status === 429) {
    return 'rate_limited';
  }
  if (status >= 500) {
    return 'server';
  }
  return 'unknown';
};

/** Pure envelope parser (unit-tested): body + status -> ApiError fields. */
export const parseErrorEnvelope = (
  data: unknown,
  status: number | null,
): { message: string; code: string | null; details: Record<string, unknown> | null } => {
  const body = (data ?? {}) as ApiErrorEnvelope;
  const code = body.error?.code ?? null;
  const details = body.error?.details ?? null;
  if (body.error?.message) {
    return { message: body.error.message, code, details };
  }
  const detail = body.detail;
  if (typeof detail === 'string' && detail) {
    return { message: detail, code, details };
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as { msg?: string };
    if (first?.msg) {
      return { message: first.msg, code, details };
    }
  }
  if (status == null) {
    return {
      message: 'Server se connect nahi ho paya. Internet check karo, phir dobara try karo.',
      code,
      details,
    };
  }
  return { message: `Request fail hui (${status}). Dobara try karo.`, code, details };
};

export const toApiError = (error: unknown): ApiError => {
  if (error instanceof ApiError) {
    return error;
  }
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? null;
    const parsed = parseErrorEnvelope(error.response?.data, status);
    return new ApiError(parsed.message, status, parsed.code, parsed.details);
  }
  return new ApiError(
    error instanceof Error ? error.message : 'Kuch galat ho gaya',
    null,
  );
};

export const apiErrorMessage = (error: unknown): string => toApiError(error).message;

export const isOfflineError = (error: unknown): boolean =>
  toApiError(error).kind === 'offline';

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
      } catch (refreshError) {
        // BH-34: a network blip during refresh destroyed the whole session.
        // Only an auth rejection (401/403) from refresh ends the session.
        const status = axios.isAxiosError(refreshError)
          ? (refreshError.response?.status ?? null)
          : refreshError instanceof ApiError
            ? refreshError.status
            : null;
        if (status === 401 || status === 403) {
          await clearTokens();
          sessionExpiredHandler?.();
          return Promise.reject(
            new ApiError('Session khatm ho gaya, dobara login karo', 401),
          );
        }
        return Promise.reject(toApiError(refreshError));
      }
    }
    return Promise.reject(toApiError(error));
  },
);

/** List response -> Page using X-Total-Count (bare array body, ADR-016). */
export const toPage = <T>(response: AxiosResponse<T[]>): Page<T> => {
  const header = response.headers?.['x-total-count'];
  const total = header != null ? Number(header) : response.data.length;
  return { items: response.data, total: Number.isNaN(total) ? response.data.length : total };
};

/** Idempotency key for one logical submit; reuse the same key on retry. */
export const newIdempotencyKey = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export default api;
