import { create } from 'zustand';
import { matchesApi } from '../api/matches';
import { apiErrorMessage } from '../api/client';
import { CancelInput, CheckInInput, Match } from '../types/api';

interface MatchState {
  matches: Match[];
  total: number;
  isLoading: boolean;
  error: string | null;
  fetchMatches: () => Promise<void>;
  reconfirm: (matchId: string) => Promise<Match>;
  cancel: (matchId: string, input: CancelInput) => Promise<Match>;
  rate: (matchId: string, stars: number, comment?: string) => Promise<void>;
  contest: (matchId: string, description: string) => Promise<void>;
  checkIn: (matchId: string, input?: CheckInInput) => Promise<Match>;
  checkOut: (matchId: string) => Promise<Match>;
  upsert: (match: Match) => void;
}

export const useMatchStore = create<MatchState>((set, get) => ({
  matches: [],
  total: 0,
  isLoading: false,
  error: null,

  fetchMatches: async () => {
    set({ isLoading: true, error: null });
    try {
      const page = await matchesApi.mine({ limit: 200 });
      set({ matches: page.items, total: page.total });
    } catch (error) {
      set({ error: apiErrorMessage(error) });
    } finally {
      set({ isLoading: false });
    }
  },

  reconfirm: async (matchId: string) => {
    const updated = await matchesApi.reconfirm(matchId);
    get().upsert(updated);
    return updated;
  },

  cancel: async (matchId: string, input: CancelInput) => {
    const updated = await matchesApi.cancel(matchId, input);
    get().upsert(updated);
    return updated;
  },

  rate: async (matchId: string, stars: number, comment?: string) => {
    await matchesApi.rate(matchId, stars, comment);
  },

  contest: async (matchId: string, description: string) => {
    await matchesApi.contestAttendance(matchId, description);
    await get().fetchMatches();
  },

  checkIn: async (matchId: string, input: CheckInInput = {}) => {
    const updated = await matchesApi.checkIn(matchId, input);
    get().upsert(updated);
    return updated;
  },

  checkOut: async (matchId: string) => {
    const updated = await matchesApi.checkOut(matchId);
    get().upsert(updated);
    return updated;
  },

  upsert: (match: Match) => {
    set(state => ({
      matches: state.matches.some(m => m.id === match.id)
        ? state.matches.map(m => (m.id === match.id ? { ...m, ...match } : m))
        : [match, ...state.matches],
    }));
  },
}));
