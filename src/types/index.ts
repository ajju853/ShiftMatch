export interface WorkerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  skills: string[];
  hourlyRate: number;
  maxDistance: number;
  rating: number;
  reviewCount: number;
  avatar: string;
}

export interface EmployerProfile {
  id: string;
  companyName: string;
  industry: string;
  description: string;
  logo: string;
  rating: number;
  reviewCount: number;
}

export interface Shift {
  id: string;
  employerId: string;
  employerName: string;
  employerAvatar: string;
  employerRating: number;
  title: string;
  description: string;
  hourlyRate: number;
  skills: string[];
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  distance: number;
  latitude: number;
  longitude: number;
  status: 'open' | 'applied' | 'filled' | 'cancelled';
}

export type OnboardingStep = 1 | 2 | 3 | 4;

export interface WorkerOnboardingData {
  name: string;
  email: string;
  skills: string[];
  hourlyRate: number;
  maxDistance: number;
}

export interface EmployerOnboardingData {
  companyName: string;
  industry: string;
  description: string;
  shiftTitle: string;
  shiftRate: number;
  shiftSkills: string[];
  location: string;
}
