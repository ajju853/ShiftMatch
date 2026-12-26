import { create } from 'zustand';
import { shiftsApi } from '../api/shifts';
import { feesApi, matchesApi } from '../api/matches';
import { apiErrorMessage } from '../api/client';
import {
  Candidate,
  CreateShiftInput,
  FeesSummary,
  Match,
  Shift,
} from '../types/api';

interface EmployerState {
  myShifts: Shift[];
  candidates: Record<string, Candidate[]>;
  /** Shift ke matched/confirmed workers — attendance ke liye. */
  shiftMatches: Record<string, Match[]>;
  fees: FeesSummary | null;
  isLoading: boolean;
  error: string | null;
  fetchMyShifts: () => Promise<void>;
  createShift: (input: CreateShiftInput) => Promise<Shift>;
  cancelShift: (shiftId: string) => Promise<void>;
  fetchCandidates: (shiftId: string) => Promise<void>;
  acceptCandidate: (shiftId: string, matchId: string) => Promise<Match>;
  rejectCandidate: (shiftId: string, matchId: string) => Promise<Match>;
  fetchShiftMatches: (shiftId: string) => Promise<void>;
  markAttendance: (
    shiftId: string,
    matchId: string,
    attended: boolean,
  ) => Promise<Match>;
  fetchFees: () => Promise<void>;
}

export const useEmployerStore = create<EmployerState>((set, get) => ({
  myShifts: [],
  candidates: {},
  shiftMatches: {},
  fees: null,
  isLoading: false,
  error: null,

  fetchMyShifts: async () => {
    set({ isLoading: true, error: null });
    try {
      const myShifts = await shiftsApi.mine();
      set({ myShifts });
    } catch (error) {
      set({ error: apiErrorMessage(error) });
    } finally {
      set({ isLoading: false });
    }
  },

  createShift: async (input: CreateShiftInput) => {
    const shift = await shiftsApi.create(input);
    set(state => ({ myShifts: [shift, ...state.myShifts] }));
    return shift;
  },

  cancelShift: async (shiftId: string) => {
    const updated = await shiftsApi.cancel(shiftId);
    set(state => ({
      myShifts: state.myShifts.map(s => (s.id === shiftId ? updated : s)),
    }));
  },

  fetchCandidates: async (shiftId: string) => {
    const candidates = await shiftsApi.candidates(shiftId);
    set(state => ({
      candidates: { ...state.candidates, [shiftId]: candidates },
    }));
  },

  acceptCandidate: async (shiftId: string, matchId: string) => {
    const updated = await matchesApi.accept(matchId);
    await Promise.all([
      get().fetchCandidates(shiftId),
      get().fetchShiftMatches(shiftId),
      get().fetchMyShifts(),
    ]);
    return updated;
  },

  rejectCandidate: async (shiftId: string, matchId: string) => {
    const updated = await matchesApi.reject(matchId);
    await get().fetchCandidates(shiftId);
    return updated;
  },

  fetchShiftMatches: async (shiftId: string) => {
    // Backend me per-shift matches endpoint nahi hai; /matches/mine se
    // is shift ke matched/confirmed/attended/no_show nikaalte hain.
    const mine = await matchesApi.mine();
    const forShift = mine.filter(
      m =>
        m.shift_id === shiftId &&
        ['matched', 'confirmed', 'attended', 'no_show', 'standby'].includes(
          m.status,
        ),
    );
    set(state => ({
      shiftMatches: { ...state.shiftMatches, [shiftId]: forShift },
    }));
  },

  markAttendance: async (shiftId: string, matchId: string, attended: boolean) => {
    const updated = await matchesApi.attendance(matchId, attended);
    await Promise.all([get().fetchShiftMatches(shiftId), get().fetchMyShifts()]);
    return updated;
  },

  fetchFees: async () => {
    set({ isLoading: true, error: null });
    try {
      const fees = await feesApi.summary();
      set({ fees });
    } catch (error) {
      set({ error: apiErrorMessage(error) });
    } finally {
      set({ isLoading: false });
    }
  },
}));
