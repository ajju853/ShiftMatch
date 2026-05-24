export interface Shift {
    id: string;
    employerId: string;
    employerName: string;
    employerRating: number;
    title: string;
    description: string;
    startTime: string;
    endTime: string;
    hourlyRate: number;
    latitude: number;
    longitude: number;
    distance: number;
    skillsRequired: string[];
    spotsAvailable: number;
    status: 'ACTIVE' | 'FILLED' | 'EXPIRED';
    createdAt: string;
}
