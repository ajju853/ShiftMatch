import api from './client';
import {
  Candidate,
  CreateShiftInput,
  Shift,
  ShiftCategory,
  SwipeAction,
  SwipeResult,
} from '../types/api';

export const shiftsApi = {
  /** Worker feed — open, aaj/aage ki, worker ke sheher ki, score ranked. */
  feed: async (params?: {
    category?: ShiftCategory;
    area?: string;
    limit?: number;
    offset?: number;
  }): Promise<Shift[]> => {
    const { data } = await api.get<Shift[]>('/shifts', { params });
    return data;
  },

  /** Employer ki apni shifts. */
  mine: async (): Promise<Shift[]> => {
    const { data } = await api.get<Shift[]>('/shifts/mine');
    return data;
  },

  create: async (input: CreateShiftInput): Promise<Shift> => {
    const { data } = await api.post<Shift>('/shifts', input);
    return data;
  },

  cancel: async (shiftId: string): Promise<Shift> => {
    const { data } = await api.post<Shift>(`/shifts/${shiftId}/cancel`);
    return data;
  },

  swipe: async (shiftId: string, action: SwipeAction): Promise<SwipeResult> => {
    const { data } = await api.post<SwipeResult>(`/shifts/${shiftId}/swipe`, {
      action,
    });
    return data;
  },

  /** Employer: is shift par like karne wale workers, score ranked. */
  candidates: async (shiftId: string): Promise<Candidate[]> => {
    const { data } = await api.get<Candidate[]>(
      `/shifts/${shiftId}/candidates`,
    );
    return data;
  },
};
