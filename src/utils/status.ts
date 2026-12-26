import { StatusTone } from '../constants/theme';
import {
  CancellationReason,
  DisputeStatus,
  FeeStatus,
  InvoiceStatus,
  MatchStatus,
  ReportReason,
  ShiftCategory,
  ShiftStatus,
} from '../types/api';

/** One label+tone mapping for every status in the app (design system §2).
 *  Labels are Hinglish for worker/employer; admin screens use `labelEn`. */
export interface StatusMeta {
  label: string;
  labelEn: string;
  tone: StatusTone;
  /** Plain-language explanation shown in timelines/detail. */
  hint: string;
}

export const MATCH_STATUS: Record<MatchStatus, StatusMeta> = {
  pending_employer: {
    label: 'Request bheji — jawab baki',
    labelEn: 'Pending employer',
    tone: 'warning',
    hint: 'Employer ne abhi accept nahi kiya. Ye booking nahi hai.',
  },
  matched: {
    label: 'Match ho gaya',
    labelEn: 'Matched',
    tone: 'primary',
    hint: 'Employer ne accept kar liya. Shift se pehle reconfirm karna hoga.',
  },
  confirmed: {
    label: 'Confirmed — jaana pakka',
    labelEn: 'Confirmed',
    tone: 'success',
    hint: 'Booking pakki hai. Time par report karo.',
  },
  standby: {
    label: 'Standby list me',
    labelEn: 'Standby',
    tone: 'accent',
    hint: 'Slots full hain. Koi cancel kare to tum promote ho sakte ho.',
  },
  attended: {
    label: 'Shift complete',
    labelEn: 'Attended',
    tone: 'success',
    hint: 'Attendance lag gayi hai.',
  },
  no_show: {
    label: 'No-show laga',
    labelEn: 'No-show',
    tone: 'error',
    hint: 'Employer ne absent mark kiya. Galat hai to contest kar sakte ho.',
  },
  rejected: {
    label: 'Employer ne mana kiya',
    labelEn: 'Rejected',
    tone: 'error',
    hint: 'Is shift ke liye select nahi hue.',
  },
  withdrawn: {
    label: 'Request wapas li',
    labelEn: 'Withdrawn',
    tone: 'neutral',
    hint: 'Tumne apni request wapas le li thi.',
  },
  cancelled: {
    label: 'Cancel ho gaya',
    labelEn: 'Cancelled',
    tone: 'error',
    hint: 'Ye booking/request cancel ho gayi hai.',
  },
  expired: {
    label: 'Expire ho gaya',
    labelEn: 'Expired',
    tone: 'neutral',
    hint: 'Time par jawab nahi mila, request band ho gayi.',
  },
};

export const SHIFT_STATUS: Record<ShiftStatus, StatusMeta> = {
  open: { label: 'Open — applications chal rahi hain', labelEn: 'Open', tone: 'success', hint: 'Workers apply kar sakte hain.' },
  paused: { label: 'Paused — applications band', labelEn: 'Paused', tone: 'warning', hint: 'Employer ne filhaal roki hai; resume par feed me wapas aayegi.' },
  cancelled: { label: 'Cancel ho gayi', labelEn: 'Cancelled', tone: 'error', hint: 'Ye shift ab nahi hogi.' },
  hidden: {
    label: 'Admin ne hide ki hai',
    labelEn: 'Hidden',
    tone: 'neutral',
    hint: 'Ye shift workers ko feed me nahi dikh rahi.',
  },
};

export const FEE_STATUS: Record<FeeStatus, StatusMeta> = {
  owed: { label: 'Dena baki', labelEn: 'Owed', tone: 'warning', hint: 'Invoice me pay karna hai.' },
  held: {
    label: 'Contest par hold',
    labelEn: 'Held (contest)',
    tone: 'accent',
    hint: 'Attendance contest chal raha hai — ye fee abhi collectible nahi hai.',
  },
  paid: { label: 'Paid', labelEn: 'Paid', tone: 'success', hint: 'Payment ho gaya hai.' },
  waived: { label: 'Maaf (waived)', labelEn: 'Waived', tone: 'neutral', hint: 'Admin ne fee maaf kar di.' },
};

export const INVOICE_STATUS: Record<InvoiceStatus, StatusMeta> = {
  unpaid: { label: 'Pay karna baki', labelEn: 'Unpaid', tone: 'warning', hint: 'Payment baki hai.' },
  pending: { label: 'Payment chal raha hai', labelEn: 'Pending', tone: 'primary', hint: 'Payment confirm hone ka wait karo.' },
  paid: { label: 'Paid', labelEn: 'Paid', tone: 'success', hint: 'Payment ho gaya hai.' },
  failed: { label: 'Payment fail — dobara try karo', labelEn: 'Failed', tone: 'error', hint: 'Dobara pay try kar sakte ho.' },
  refund_requested: { label: 'Refund manga hai', labelEn: 'Refund requested', tone: 'accent', hint: 'Admin review karega.' },
  refund_approved: { label: 'Refund approve ho gaya', labelEn: 'Refund approved', tone: 'primary', hint: 'Process hone par paisa wapas aayega.' },
  refunded: { label: 'Refund ho gaya', labelEn: 'Refunded', tone: 'success', hint: 'Paisa wapas ho gaya.' },
  void: { label: 'Void — naya invoice banega', labelEn: 'Void', tone: 'neutral', hint: 'Ye invoice ab valid nahi hai.' },
};

export const DISPUTE_STATUS: Record<DisputeStatus, StatusMeta> = {
  open: { label: 'Open — review chal raha hai', labelEn: 'Open', tone: 'warning', hint: 'Admin review chal raha hai.' },
  resolved: { label: 'Resolve ho gaya', labelEn: 'Resolved', tone: 'success', hint: 'Decision ho gaya hai.' },
  rejected: { label: 'Reject ho gaya', labelEn: 'Rejected', tone: 'error', hint: 'Dispute sahi nahi paya gaya.' },
};

export const CATEGORY_LABEL: Record<ShiftCategory, string> = {
  promoter: 'Promoter',
  usher: 'Usher',
  event_hospitality: 'Event hospitality',
  cafe: 'Cafe',
  warehouse: 'Warehouse',
  retail: 'Retail',
  other: 'Other',
};

export const CANCELLATION_REASONS: { code: CancellationReason; label: string }[] = [
  { code: 'schedule_conflict', label: 'Schedule clash ho gaya' },
  { code: 'personal_emergency', label: 'Personal emergency' },
  { code: 'illness', label: 'Tabiyat kharab hai' },
  { code: 'travel_issue', label: 'Travel / pahunchne me dikkat' },
  { code: 'venue_changed', label: 'Venue badal gaya' },
  { code: 'event_cancelled', label: 'Event cancel ho gaya' },
  { code: 'staffing_no_longer_needed', label: 'Ab staff ki zaroorat nahi' },
  { code: 'worker_unavailable', label: 'Worker available nahi' },
  { code: 'employer_request', label: 'Employer ne kaha' },
  { code: 'policy_violation', label: 'Policy violation' },
  { code: 'other', label: 'Koi aur wajah (note likho)' },
];

export const cancellationReasonLabel = (code: CancellationReason | null): string =>
  CANCELLATION_REASONS.find(r => r.code === code)?.label ?? '';

/** Match != booking: which statuses are applications vs bookings vs history. */
export const APPLICATION_STATUSES: MatchStatus[] = [
  'pending_employer',
  'standby',
  'rejected',
  'withdrawn',
  'expired',
];
export const BOOKING_STATUSES: MatchStatus[] = [
  'matched',
  'confirmed',
  'attended',
  'no_show',
  'cancelled',
];
export const CHAT_OPEN_STATUSES: MatchStatus[] = ['matched', 'confirmed', 'attended'];
/** Phone is revealed only in these states (backend enforces; UI mirrors). */
export const PHONE_REVEALED_STATUSES: MatchStatus[] = [
  'matched',
  'confirmed',
  'attended',
  'no_show',
];

export const REPORT_REASONS: { code: ReportReason; label: string }[] = [
  { code: 'harassment', label: 'Badtameezi / harassment' },
  { code: 'fraud', label: 'Fraud / jhoothi jaankari' },
  { code: 'payment_issue', label: 'Payment ki dikkat' },
  { code: 'no_show_pattern', label: 'Baar-baar no-show / gayab' },
  { code: 'safety', label: 'Safety ki chinta' },
  { code: 'spam', label: 'Spam' },
  { code: 'other', label: 'Kuch aur' },
];
