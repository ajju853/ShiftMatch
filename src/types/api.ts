// Backend API shapes — source of truth: docs/API_CONTRACT.md + backend/app/schemas.py
// Dates `YYYY-MM-DD`, times `HH:MM:SS`, shift date/times are Asia/Kolkata wall-clock.
// Phase 8: regenerated against the Phase 4/4B contract (error envelope,
// WorkerPublicOut, cancel reasons, contest, notifications, admin, invoices).

/** Two PUBLIC roles (worker, employer). `admin` is internal-only: it is never
 *  selectable at signup and only ever assigned server-side. */
export type Role = 'worker' | 'employer' | 'admin';
export type PublicRole = 'worker' | 'employer';

export type ShiftCategory =
  | 'promoter'
  | 'usher'
  | 'event_hospitality'
  | 'cafe'
  | 'warehouse'
  | 'retail'
  | 'other';

export type ShiftStatus = 'open' | 'paused' | 'cancelled' | 'hidden';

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
  | 'cancelled'
  | 'expired';

export type CancellationReason =
  | 'schedule_conflict'
  | 'personal_emergency'
  | 'illness'
  | 'travel_issue'
  | 'venue_changed'
  | 'event_cancelled'
  | 'staffing_no_longer_needed'
  | 'worker_unavailable'
  | 'employer_request'
  | 'policy_violation'
  | 'other';

/** Cancel bodies always require a reason code; `other` also requires a note. */
export interface CancelInput {
  reason: CancellationReason;
  note?: string;
}

export type FeeStatus = 'owed' | 'held' | 'paid' | 'waived';

export type InvoiceStatus =
  | 'unpaid'
  | 'pending'
  | 'paid'
  | 'failed'
  | 'refund_requested'
  | 'refund_approved'
  | 'refunded'
  | 'void';

export type DisputeStatus = 'open' | 'resolved' | 'rejected';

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
  gstin: string | null;
  is_suspended: boolean;
  is_verified: boolean;
  rating_avg: number | null;
  rating_count: number;
  show_up_rate: number | null;
  shifts_completed: number;
  cancellation_count: number;
  late_cancellation_count: number;
}

/** Worker profile an employer may see BEFORE acceptance. Deliberately has no
 *  phone and no expected rate (ADR-015) — never widen this type. */
export interface WorkerPublic {
  id: string;
  name: string | null;
  photo_url: string | null;
  skills: string[];
  languages: string[];
  area: string | null;
  rating_avg: number | null;
  rating_count: number;
  show_up_rate: number | null;
  shifts_completed: number;
}

/** Role-scoped profile patch. Cross-role fields are a backend 422, and
 *  `photo_url` is not patchable (use POST /me/photo). */
export interface ProfilePatch {
  name?: string;
  city?: string;
  area?: string;
  skills?: string[];
  languages?: string[];
  expected_day_rate_inr?: number;
  business_name?: string;
  business_type?: string;
  gstin?: string;
}

export interface ScoreComponent {
  key: 'skills' | 'area' | 'pay' | 'language' | 'reliability' | 'availability';
  label: string;
  points: number;
  max_points: number;
  detail: string;
}

export interface Shift {
  id: string;
  employer_id: string;
  employer_business_name: string | null;
  employer_name: string | null;
  employer_photo_url: string | null;
  employer_is_verified: boolean;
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
  timezone: string;
  cancellation_reason: CancellationReason | null;
  late_cancellation: boolean;
  /** Worker feed/detail me compatibility score (0-100), warna null. */
  score: number | null;
  /** Score ki wajah per component (core audit); score null ho to khaali. */
  score_breakdown: ScoreComponent[];
  /** Area-centroid approx distance (Phase 9); sirf worker lat/lng bhejne par,
   *  warna null. Exact venue distance kabhi nahi (privacy). */
  distance_km: number | null;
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

/** Guarded patch (GAP-002): server rejects immutable/locked changes with 409s. */
export type ShiftPatch = Partial<CreateShiftInput>;

export interface SwipeResult {
  shift_id: string;
  action: SwipeAction;
  match_id: string | null;
  match_status: MatchStatus | null;
}

export interface Candidate {
  match_id: string;
  worker: WorkerPublic;
  worker_name: string | null;
  worker_photo_url: string | null;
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
  counterpart_name: string | null;
  counterpart_photo_url: string | null;
  counterpart_business_name: string | null;
  /** Revealed only after acceptance (matched/confirmed/attended/no_show). */
  counterpart_phone: string | null;
  cancellation_reason: CancellationReason | null;
  cancelled_by_id: string | null;
  late_cancellation: boolean;
  /** Set on attended/no_show; worker may contest until this instant. */
  attendance_contest_deadline: string | null;
  /** Worker check-in/out (Phase 9); coarse location sirf consent par server par. */
  checked_in_at: string | null;
  checked_out_at: string | null;
  checkin_lat: number | null;
  checkin_lng: number | null;
  unread_count: number;
  created_at: string;
}

export interface Message {
  id: string;
  match_id: string;
  sender_id: string;
  body: string;
  client_msg_id: string | null;
  read_at: string | null;
  created_at: string;
}

export interface Fee {
  id: string;
  match_id: string;
  shift_id: string;
  worker_id: string;
  amount_inr: number;
  status: FeeStatus;
  created_at: string;
}

export interface FeesSummary {
  total_owed_inr: number;
  total_paid_inr: number;
  /** Contest par hold — collectible nahi. */
  total_held_inr: number;
  total_waived_inr: number;
  fees: Fee[];
}

export interface Invoice {
  id: string;
  employer_id: string;
  amount_inr: number;
  currency: string;
  status: InvoiceStatus;
  provider: string;
  provider_order_id: string | null;
  fee_ids: string[];
  paid_at: string | null;
  created_at: string;
  // BH-37: GST breakup was missing from the FE contract; Billing showed
  // amount_inr (taxable) as if it were the payable total.
  gstin: string | null;
  taxable_amount_inr: number;
  gst_rate_percent: number;
  gst_amount_inr: number;
  total_amount_inr: number;
  gst_note: string | null;
}

export interface PayInitiateResult {
  invoice_id: string;
  provider: string;
  provider_order_id: string;
  amount_inr: number;
  amount_paise: number;
  currency: string;
  status: InvoiceStatus;
  sandbox: boolean;
  key_id: string;
  taxable_amount_inr: number;
  gst_amount_inr: number;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  push_status: string;
  push_error: string | null;
  read_at: string | null;
  created_at: string;
}

export interface NotificationPrefs {
  push_enabled: boolean;
  new_candidate: boolean;
  match_updates: boolean;
  reminders: boolean;
  fee_alerts: boolean;
  dispute_alerts: boolean;
}

export interface AvailabilityWindow {
  weekday: number | null; // 0=Mon .. 6=Sun
  date: string | null;
  start_time: string;
  end_time: string;
}

export interface Dispute {
  id: string;
  reporter_id: string;
  type: string; // general | attendance_contest
  fee_id: string | null;
  match_id: string | null;
  shift_id: string | null;
  subject: string;
  description: string;
  status: DisputeStatus;
  resolution: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface Rating {
  id: string;
  match_id: string;
  rater_id: string;
  ratee_id: string;
  stars: number;
  comment: string | null;
  created_at: string;
}

// --------------------------------------------------------------------- admin
export interface AdminUser extends User {
  is_seed: boolean;
  created_at: string | null;
}

export interface AdminMetrics {
  total_users: number;
  workers: number;
  employers: number;
  active_workers: number;
  active_employers: number;
  published_shifts: number;
  total_shifts: number;
  applications: number;
  total_matches: number;
  match_conversion: number;
  booking_conversion: number;
  cancellation_rate: number;
  completion_rate: number;
  attended: number;
  no_show: number;
  cancelled_matches: number;
  fee_revenue_total_inr: number;
  fee_revenue_paid_inr: number;
  fee_revenue_pending_inr: number;
  open_disputes: number;
}

export interface AuditLog {
  id: string;
  admin_id: string;
  action: string;
  target_type: string;
  target_id: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface DisputeResolveInput {
  resolution: string;
  status: 'resolved' | 'rejected';
  fee_action?: 'uphold_fee' | 'waive_fee';
  corrected_attendance?: boolean;
}

export interface ModerateShiftInput {
  action: 'hide' | 'cancel' | 'unhide';
  reason?: string;
  cancellation_reason?: CancellationReason;
}

// ---------------------------------------------------------------------- auth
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

/** Backend error envelope: { error: { code, message, details }, detail }. */
export interface ApiErrorEnvelope {
  error?: { code?: string; message?: string; details?: Record<string, unknown> };
  detail?: unknown;
}

/** List endpoints return a bare array + X-Total-Count header (ADR-016). */
export interface Page<T> {
  items: T[];
  total: number;
}

// ------------------------------------------------------------------ Phase 9
export type ReportReason =
  | 'harassment'
  | 'spam'
  | 'fraud'
  | 'no_show_pattern'
  | 'payment_issue'
  | 'safety'
  | 'other';

export interface ReportInput {
  reported_user_id: string;
  reason: ReportReason;
  description?: string;
  match_id?: string;
  shift_id?: string;
}

export interface UserReport {
  id: string;
  reporter_id: string;
  reported_user_id: string;
  match_id: string | null;
  shift_id: string | null;
  reason: ReportReason;
  description: string;
  status: 'open' | 'reviewed' | 'dismissed' | 'actioned';
  resolution: string | null;
  created_at: string;
}

export interface UserBlock {
  blocker_id: string;
  blocked_user_id: string;
  created_at: string;
}

export interface BulkAcceptResult {
  shift_id: string;
  accepted_count: number;
  accepted: Match[];
}

export interface CheckInInput {
  lat?: number;
  lng?: number;
  location_consent?: boolean;
}
