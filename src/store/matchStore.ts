import { create } from 'zustand';
import { matchesApi } from '../api/matches';
import { apiErrorMessage } from '../api/client';
import { Match } from '../types/api';

interface MatchState {
  matches: Match[];
  isLoading: boolean;
  error: string | null;
  fetchMatches: () => Promise<void>;
  reconfirm: (matchId: string) => Promise<Match>;
  cancel: (matchId: string) => Promise<Match>;
  rate: (matchId: string, stars: number) => Promise<void>;
  upsert: (match: Match) => void;
}

export const useMatchStore = create<MatchState>((set, get) => ({
  matches: [],
  isLoading: false,
  error: null,

  fetchMatches: async () => {
    set({ isLoading: true, error: null });
    try {
      const matches = await matchesApi.mine();
      set({ matches });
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

  cancel: async (matchId: string) => {
    const updated = await matchesApi.cancel(matchId);
    get().upsert(updated);
    return updated;
  },

  rate: async (matchId: string, stars: number) => {
    await matchesApi.rate(matchId, stars);
  },

  upsert: (match: Match) => {
    set(state => ({
      matches: state.matches.some(m => m.id === match.id)
        ? state.matches.map(m => (m.id === match.id ? match : m))
        : [match, ...state.matches],
    }));
  },
}));
