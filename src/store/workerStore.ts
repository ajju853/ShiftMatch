import AsyncStorage from '@react-native-async-storage/async-storage';
import { WorkerProfile, WorkerOnboardingData, EmployerProfile, EmployerOnboardingData } from '../types';

const STORAGE_KEY = 'shiftmatch_worker_profile';
const EMPLOYER_KEY = 'shiftmatch_employer_profile';

const defaultWorkerProfile: WorkerProfile = {
    id: '', name: '', email: '', phone: '', skills: [],
    hourlyRate: 20, maxDistance: 25, rating: 0, reviewCount: 0, avatar: '',
};

const defaultEmployerProfile: EmployerProfile = {
    id: '', companyName: '', industry: '', description: '', logo: '', rating: 0, reviewCount: 0,
};

function generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

export const workerStore = {
    async saveOnboardingData(data: WorkerOnboardingData): Promise<WorkerProfile> {
        const profile: WorkerProfile = {
            ...defaultWorkerProfile,
            id: generateId(),
            name: data.name,
            email: data.email,
            skills: data.skills,
            hourlyRate: data.hourlyRate,
            maxDistance: data.maxDistance,
        };
        try {
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
        } catch (e) {
            console.warn('Failed to save profile', e);
        }
        return profile;
    },

    async getProfile(): Promise<WorkerProfile | null> {
        try {
            const str = await AsyncStorage.getItem(STORAGE_KEY);
            return str ? JSON.parse(str) : null;
        } catch {
            return null;
        }
    },

    async clearProfile(): Promise<void> {
        try {
            await AsyncStorage.removeItem(STORAGE_KEY);
        } catch {}
    },

    async saveEmployerOnboardingData(data: EmployerOnboardingData): Promise<EmployerProfile> {
        const profile: EmployerProfile = {
            ...defaultEmployerProfile,
            id: generateId(),
            companyName: data.companyName,
            industry: data.industry,
            description: data.description,
        };
        try {
            await AsyncStorage.setItem(EMPLOYER_KEY, JSON.stringify(profile));
        } catch (e) {
            console.warn('Failed to save employer profile', e);
        }
        return profile;
    },

    async getEmployerProfile(): Promise<EmployerProfile | null> {
        try {
            const str = await AsyncStorage.getItem(EMPLOYER_KEY);
            return str ? JSON.parse(str) : null;
        } catch {
            return null;
        }
    },
};
