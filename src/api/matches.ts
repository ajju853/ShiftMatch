import api from './client';
import { FeesSummary, Match } from '../types/api';

export const matchesApi = {
  /** Apne saare matches (shift detail ke saath), dono role ke liye. */
  mine: async (): Promise<Match[]> => {
    const { data } = await api.get<Match[]>('/matches/mine');
    return data;
  },

  accept: async (matchId: string): Promise<Match> => {
    const { data } = await api.post<Match>(`/matches/${matchId}/accept`);
    return data;
  },

  reject: async (matchId: string): Promise<Match> => {
    const { data } = await api.post<Match>(`/matches/${matchId}/reject`);
    return data;
  },

  /** Worker: "main aa raha hoon" — shift se 3 din pehle se shift wale din tak. */
  reconfirm: async (matchId: string): Promise<Match> => {
    const { data } = await api.post<Match>(`/matches/${matchId}/reconfirm`);
    return data;
  },

  cancel: async (matchId: string): Promise<Match> => {
    const { data } = await api.post<Match>(`/matches/${matchId}/cancel`);
    return data;
  },

  /** Employer: shift wale din ya baad me attendance. Aaya to fee ledger me judti hai. */
  attendance: async (matchId: string, attended: boolean): Promise<Match> => {
    const { data } = await api.post<Match>(`/matches/${matchId}/attendance`, {
      attended,
    });
    return data;
  },

  rate: async (matchId: string, stars: number, comment?: string): Promise<void> => {
    await api.post(`/matches/${matchId}/rating`, { stars, comment });
  },
};

export const feesApi = {
  summary: async (): Promise<FeesSummary> => {
    const { data } = await api.get<FeesSummary>('/employer/fees');
    return data;
  },
};
