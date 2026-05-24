export type UserRole = 'WORKER' | 'EMPLOYER';

export interface User {
    id: string;
    phone: string;
    name: string;
    email?: string;
    role: UserRole;
    avatar?: string;
    rating: number;
    isVerified: boolean;
    createdAt: string;
}

export interface WorkerProfile {
    userId: string;
    skills: string[];
    experience: number;
    hourlyRate: number;
    latitude: number;
    longitude: number;
    maxDistance: number;
    availability: string[];
    bio?: string;
}

export interface EmployerProfile {
    userId: string;
    companyName: string;
    industry: string;
    verified: boolean;
    logo?: string;
    rating: number;
}
