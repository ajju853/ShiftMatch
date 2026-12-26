import api, { toPage } from './client';
import { BulkAcceptResult, CancelInput, CheckInInput, Dispute, Match, Page, Rating } from '../types/api';

export const matchesApi = {
  /** Apne saare matches (shift detail + counterpart ke saath), dono role. */
  mine: async (params?: { limit?: number; offset?: number }): Promise<Page<Match>> => {
    const response = await api.get<Match[]>('/matches/mine', { params });
    return toPage(response);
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

  /** Reason zaroori hai; counterpart ko hamesha notification jaati hai. */
  cancel: async (matchId: string, input: CancelInput): Promise<Match> => {
    const { data } = await api.post<Match>(`/matches/${matchId}/cancel`, input);
    return data;
  },

  /** Employer: shift wale din ya baad me attendance. Aaya to fee banti hai. */
  attendance: async (matchId: string, attended: boolean): Promise<Match> => {
    const { data } = await api.post<Match>(`/matches/${matchId}/attendance`, { attended });
    return data;
  },

  /** Worker: attendance/no-show contest (48h window); fee hold ho jaati hai. */
  contestAttendance: async (matchId: string, description: string): Promise<Dispute> => {
    const { data } = await api.post<Dispute>(`/matches/${matchId}/attendance/contest`, {
      description,
    });
    return data;
  },

  /** Worker check-in (Phase 9): sirf shift wale din (IST), matched/confirmed par.
   *  Location sirf consent ke saath; server coarse (~111m) store karta hai. */
  checkIn: async (matchId: string, input: CheckInInput = {}): Promise<Match> => {
    const { data } = await api.post<Match>(`/matches/${matchId}/check-in`, input);
    return data;
  },

  checkOut: async (matchId: string): Promise<Match> => {
    const { data } = await api.post<Match>(`/matches/${matchId}/check-out`);
    return data;
  },

  /** Employer bulk accept (Phase 9): atomic — capacity/block/conflict par
   *  poora batch rukta hai, koi partial accept nahi hota. */
  bulkAccept: async (shiftId: string, matchIds: string[]): Promise<BulkAcceptResult> => {
    const { data } = await api.post<BulkAcceptResult>(`/shifts/${shiftId}/bulk-accept`, {
      match_ids: matchIds,
    });
    return data;
  },

  rate: async (matchId: string, stars: number, comment?: string): Promise<Rating> => {
    const { data } = await api.post<Rating>(`/matches/${matchId}/rating`, {
      stars,
      ...(comment ? { comment } : {}),
    });
    return data;
  },
};

export const disputesApi = {
  create: async (input: {
    match_id?: string;
    shift_id?: string;
    subject: string;
    description?: string;
  }): Promise<Dispute> => {
    const { data } = await api.post<Dispute>('/disputes', input);
    return data;
  },

  mine: async (params?: { limit?: number; offset?: number }): Promise<Page<Dispute>> => {
    const response = await api.get<Dispute[]>('/disputes/mine', { params });
    return toPage(response);
  },
};
