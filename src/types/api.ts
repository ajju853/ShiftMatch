// Backend API shapes — source of truth: docs/API_CONTRACT.md
// Dates `YYYY-MM-DD`, times `HH:MM:SS`.

export type Role = 'worker' | 'employer';

export type ShiftCategory =
  | 'promoter'
  | 'usher'
  | 'event_hospitality'
  | 'cafe'
  | 'warehouse'
  | 'retail'
  | 'other';

export type ShiftStatus = 'open' | 'cancelled' | 'completed';

export type SwipeAction = 'like' | 'pass' | 'super_like';

export type MatchStatus =
  | 'pending_employer'
  | 'matched'
  | 'confirmed'
  | 'standby'
  | 'attended'
  | 'no_show'
  | 'rejected'
  | 'withdrawn'
  | 'cancelled';

export interface User {
  id: string;
  phone: string;
  role: Role;
  name: string | null;
  city: string | null;
  area: string | null;
  photo_url: string | null;
  skills: string[];
  languages: string[];
  expected_day_rate_inr: number | null;
  business_name: string | null;
  business_type: string | null;
  rating_avg: number | null;
  rating_count: number;
  show_up_rate: number | null;
  shifts_completed: number;
}

export interface ProfilePatch {
  name?: string;
  city?: string;
  area?: string;
  photo_url?: string;
  skills?: string[];
  languages?: string[];
  expected_day_rate_inr?: number;
  business_name?: string;
  business_type?: string;
}

export interface Shift {
  id: string;
  employer_id: string;
  employer_business_name: string | null;
  title: string;
  category: ShiftCategory;
  description: string | null;
  date: string;
  start_time: string;
  end_time: string;
  city: string;
  area: string;
  lat: number | null;
  lng: number | null;
  pay_inr: number;
  slots: number;
  slots_filled: number;
  required_skills: string[];
  language: string | null;
  status: ShiftStatus;
  /** Worker feed me compatibility score (0-100), warna null. */
  score: number | null;
  created_at: string;
}

export interface CreateShiftInput {
  title: string;
  category: ShiftCategory;
  description?: string;
  date: string;
  start_time: string;
  end_time: string;
  city: string;
  area: string;
  lat?: number;
  lng?: number;
  pay_inr: number;
  slots: number;
  required_skills: string[];
  language?: string;
}

export interface SwipeResult {
  shift_id: string;
  action: SwipeAction;
  match_id: string | null;
  match_status: MatchStatus | null;
}

export interface Candidate {
  match_id: string;
  worker: User;
  status: MatchStatus;
  score: number;
  super_like: boolean;
  standby_position: number | null;
}

export interface Match {
  id: string;
  shift_id: string;
  worker_id: string;
  employer_id: string;
  status: MatchStatus;
  score: number;
  super_like: boolean;
  standby_position: number | null;
  shift: Shift | null;
  created_at: string;
}

export interface Message {
  id: string;
  match_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export interface Fee {
  id: string;
  match_id: string;
  shift_id: string;
  worker_id: string;
  amount_inr: number;
  status: string;
  created_at: string;
}

export interface FeesSummary {
  total_owed_inr: number;
  total_paid_inr: number;
  fees: Fee[];
}

export interface OtpRequestResult {
  message: string;
  /** Sirf backend dev mode me aata hai, prod me null. */
  dev_otp: string | null;
}

export interface TokenResult {
  access_token: string;
  refresh_token: string;
  token_type: string;
  is_new_user: boolean;
  user: User;
}
