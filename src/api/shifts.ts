import api, { toPage } from './client';
import {
  CancelInput,
  Candidate,
  CreateShiftInput,
  Page,
  Shift,
  ShiftCategory,
  ShiftPatch,
  SwipeAction,
  SwipeResult,
} from '../types/api';

export const shiftsApi = {
  /** Worker feed — open, aaj/aage ki, worker ke sheher ki, score ranked. */
  feed: async (params?: {
    category?: ShiftCategory;
    area?: string;
    /** Worker location (consent par) — distance_km area-centroid approx aata hai. */
    lat?: number;
    lng?: number;
    limit?: number;
    offset?: number;
  }): Promise<Page<Shift>> => {
    const response = await api.get<Shift[]>('/shifts', { params });
    return toPage(response);
  },

  /** Employer ki apni shifts. */
  mine: async (params?: { limit?: number; offset?: number }): Promise<Page<Shift>> => {
    const response = await api.get<Shift[]>('/shifts/mine', { params });
    return toPage(response);
  },

  get: async (shiftId: string): Promise<Shift> => {
    const { data } = await api.get<Shift>(`/shifts/${shiftId}`);
    return data;
  },

  create: async (input: CreateShiftInput): Promise<Shift> => {
    const { data } = await api.post<Shift>('/shifts', input);
    return data;
  },

  /** Guarded patch — 409 codes (SHIFT_NOT_EDITABLE etc.) ApiError.code me aate hain. */
  patch: async (shiftId: string, patch: ShiftPatch): Promise<Shift> => {
    const { data } = await api.patch<Shift>(`/shifts/${shiftId}`, patch);
    return data;
  },

  /** Reason zaroori hai; affected workers ko hamesha notification jaati hai. */
  cancel: async (shiftId: string, input: CancelInput): Promise<Shift> => {
    const { data } = await api.post<Shift>(`/shifts/${shiftId}/cancel`, input);
    return data;
  },

  /** Employer: shift pause — feed/swipe/accept band, applications rehti hain. */
  pause: async (shiftId: string): Promise<Shift> => {
    const { data } = await api.post<Shift>(`/shifts/${shiftId}/pause`);
    return data;
  },

  /** Employer: paused shift wapas open (date guzar gayi ho to 409). */
  resume: async (shiftId: string): Promise<Shift> => {
    const { data } = await api.post<Shift>(`/shifts/${shiftId}/resume`);
    return data;
  },

  swipe: async (shiftId: string, action: SwipeAction): Promise<SwipeResult> => {
    const { data } = await api.post<SwipeResult>(`/shifts/${shiftId}/swipe`, { action });
    return data;
  },

  /** Employer: is shift par like karne wale workers (public profile only). */
  candidates: async (
    shiftId: string,
    params?: { limit?: number; offset?: number },
  ): Promise<Page<Candidate>> => {
    const response = await api.get<Candidate[]>(`/shifts/${shiftId}/candidates`, { params });
    return toPage(response);
  },
};
