import { create } from 'zustand';

export interface Match {
    id: string;
    shiftId: string;
    shiftTitle: string;
    employerId: string;
    employerName: string;
    employerAvatar?: string;
    workerId: string;
    workerName: string;
    workerAvatar?: string;
    score: number;
    status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';
    expiresAt: string;
    createdAt: string;
    chatRoomId?: string;
}

interface MatchState {
    matches: Match[];
    isLoading: boolean;
    fetchMatches: () => Promise<void>;
    acceptMatch: (matchId: string) => Promise<void>;
    declineMatch: (matchId: string) => Promise<void>;
    addMatch: (match: Match) => void;
}

const MOCK_MATCHES: Match[] = [
    {
        id: 'match1', shiftId: '1', shiftTitle: 'Morning Barista Needed',
        employerId: 'emp1', employerName: 'Morning Brew Cafe',
        score: 87, status: 'ACCEPTED',
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        createdAt: new Date(Date.now() - 3600000).toISOString(),
        chatRoomId: 'chat1', workerId: '', workerName: '',
    },
    {
        id: 'match2', shiftId: '2', shiftTitle: 'Kitchen Prep Cook',
        employerId: 'emp2', employerName: 'Downtown Bistro',
        score: 72, status: 'PENDING',
        expiresAt: new Date(Date.now() + 72000000).toISOString(),
        createdAt: new Date(Date.now() - 7200000).toISOString(),
        workerId: '', workerName: '',
    },
];

export const useMatchStore = create<MatchState>((set) => ({
    matches: [],
    isLoading: false,

    fetchMatches: async () => {
        set({ isLoading: true });
        try {
            set({ matches: MOCK_MATCHES });
        } catch (error) {
            console.error('Failed to fetch matches:', error);
        } finally {
            set({ isLoading: false });
        }
    },

    acceptMatch: async (matchId: string) => {
        try {
            set((state) => ({
                matches: state.matches.map(match =>
                    match.id === matchId ? { ...match, status: 'ACCEPTED' as const } : match
                ),
            }));
        } catch (error) {
            console.error('Failed to accept match:', error);
        }
    },

    declineMatch: async (matchId: string) => {
        try {
            set((state) => ({
                matches: state.matches.map(match =>
                    match.id === matchId ? { ...match, status: 'DECLINED' as const } : match
                ),
            }));
        } catch (error) {
            console.error('Failed to decline match:', error);
        }
    },

    addMatch: (match: Match) => {
        set((state) => ({
            matches: [match, ...state.matches],
        }));
    },
}));
