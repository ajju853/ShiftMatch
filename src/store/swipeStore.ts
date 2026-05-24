import { create } from 'zustand';
import { Shift } from '../types/shift';

interface SwipeState {
    shifts: Shift[];
    currentIndex: number;
    isLoading: boolean;
    hasMore: boolean;
    fetchShifts: (lat?: number, lng?: number, radius?: number) => Promise<void>;
    swipe: (shiftId: string, action: 'LIKE' | 'PASS' | 'SUPER_LIKE') => Promise<{ isMatch: boolean; matchId?: string }>;
    reset: () => void;
}

const MOCK_SHIFTS: Shift[] = [
    {
        id: '1', employerId: 'emp1', employerName: 'Morning Brew Cafe', employerRating: 4.8,
        title: 'Morning Barista Needed', description: 'Looking for experienced barista for morning rush',
        startTime: new Date(Date.now() + 86400000).toISOString(),
        endTime: new Date(Date.now() + 86400000 + 5 * 3600000).toISOString(),
        hourlyRate: 22.50, latitude: 40.7128, longitude: -74.0060, distance: 0.8,
        skillsRequired: ['barista', 'espresso', 'customer service'], spotsAvailable: 2,
        status: 'ACTIVE', createdAt: new Date().toISOString(),
    },
    {
        id: '2', employerId: 'emp2', employerName: 'Downtown Bistro', employerRating: 4.6,
        title: 'Kitchen Prep Cook', description: 'Help with food prep and kitchen cleaning',
        startTime: new Date(Date.now() + 172800000).toISOString(),
        endTime: new Date(Date.now() + 172800000 + 6 * 3600000).toISOString(),
        hourlyRate: 17.50, latitude: 40.7580, longitude: -73.9851, distance: 1.2,
        skillsRequired: ['kitchen prep', 'cleaning', 'food safety'], spotsAvailable: 1,
        status: 'ACTIVE', createdAt: new Date().toISOString(),
    },
    {
        id: '3', employerId: 'emp3', employerName: 'Pizza Express', employerRating: 4.5,
        title: 'Delivery Driver', description: 'Deliver orders within 3 mile radius',
        startTime: new Date(Date.now() + 259200000).toISOString(),
        endTime: new Date(Date.now() + 259200000 + 8 * 3600000).toISOString(),
        hourlyRate: 20.00, latitude: 40.6892, longitude: -73.9784, distance: 2.5,
        skillsRequired: ['delivery', 'driving', 'navigation'], spotsAvailable: 3,
        status: 'ACTIVE', createdAt: new Date().toISOString(),
    },
];

export const useSwipeStore = create<SwipeState>((set, get) => ({
    shifts: [],
    currentIndex: 0,
    isLoading: false,
    hasMore: true,

    fetchShifts: async (lat?: number, lng?: number, radius?: number) => {
        set({ isLoading: true });
        try {
            set({ shifts: MOCK_SHIFTS, currentIndex: 0, hasMore: true });
        } catch (error) {
            console.error('Failed to fetch shifts:', error);
        } finally {
            set({ isLoading: false });
        }
    },

    swipe: async (shiftId: string, action: 'LIKE' | 'PASS' | 'SUPER_LIKE') => {
        const { currentIndex } = get();
        const isMatch = action === 'LIKE' && shiftId === '1';
        set({ currentIndex: currentIndex + 1 });
        return { isMatch, matchId: isMatch ? 'match_123' : undefined };
    },

    reset: () => {
        set({ shifts: [], currentIndex: 0, hasMore: true });
    },
}));
