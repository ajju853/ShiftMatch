import { create } from 'zustand';
import { shiftsApi } from '../api/shifts';
import { apiErrorMessage } from '../api/client';
import { Shift, SwipeAction, SwipeResult } from '../types/api';

interface SwipeState {
  shifts: Shift[];
  currentIndex: number;
  isLoading: boolean;
  error: string | null;
  fetchShifts: () => Promise<void>;
  swipe: (shiftId: string, action: SwipeAction) => Promise<SwipeResult>;
  reset: () => void;
}

export const useSwipeStore = create<SwipeState>((set, get) => ({
  shifts: [],
  currentIndex: 0,
  isLoading: false,
  error: null,

  fetchShifts: async () => {
    set({ isLoading: true, error: null });
    try {
      const shifts = await shiftsApi.feed({ limit: 50 });
      set({ shifts, currentIndex: 0 });
    } catch (error) {
      set({ shifts: [], currentIndex: 0, error: apiErrorMessage(error) });
    } finally {
      set({ isLoading: false });
    }
  },

  swipe: async (shiftId: string, action: SwipeAction) => {
    // Card aage badhao, API call asli hai — fail ho to error upar jaayega
    // aur deck user ko batayega. Like/super-like se match pending_employer
    // banta hai; employer accept kare tabhi asal match hota hai.
    set({ currentIndex: get().currentIndex + 1 });
    return shiftsApi.swipe(shiftId, action);
  },

  reset: () => set({ shifts: [], currentIndex: 0, error: null }),
}));
