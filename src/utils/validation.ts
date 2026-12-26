import { CancelInput, CreateShiftInput } from '../types/api';
import { todayIST } from './format';

/** Mirrors backend PHONE_RE: Indian mobile, 10 digits starting 6-9. */
export const validatePhone10 = (digits: string): string | null => {
  if (!/^\d{10}$/.test(digits)) {
    return '10-digit mobile number daalo';
  }
  if (!/^[6-9]/.test(digits)) {
    return 'Mobile number 6, 7, 8 ya 9 se shuru hona chahiye';
  }
  return null;
};

export const validateOtp = (code: string): string | null =>
  /^\d{6}$/.test(code) ? null : '6-digit code daalo';

export const isValidDateString = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

export const isValidTimeString = (value: string): boolean =>
  /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value);

export interface ShiftFormErrors {
  [field: string]: string;
}

/** Mirrors ShiftCreate bounds so users get inline errors before a 422. */
export const validateShiftForm = (
  input: Partial<CreateShiftInput>,
  opts: { requireFutureDate?: boolean } = {},
): ShiftFormErrors => {
  const errors: ShiftFormErrors = {};
  if (!input.title || input.title.trim().length < 3 || input.title.trim().length > 160) {
    errors.title = 'Title 3–160 akshar ka rakho';
  }
  if (!input.date || !isValidDateString(input.date)) {
    errors.date = 'Sahi date chuno';
  } else if (opts.requireFutureDate !== false && input.date < todayIST()) {
    errors.date = 'Date aaj ya aage ki honi chahiye';
  }
  if (!input.start_time || !isValidTimeString(input.start_time)) {
    errors.start_time = 'Start time sahi daalo (HH:MM)';
  }
  if (!input.end_time || !isValidTimeString(input.end_time)) {
    errors.end_time = 'End time sahi daalo (HH:MM)';
  }
  if (
    input.start_time &&
    input.end_time &&
    isValidTimeString(input.start_time) &&
    isValidTimeString(input.end_time) &&
    input.end_time <= input.start_time
  ) {
    errors.end_time = 'End time start ke baad hona chahiye';
  }
  if (!input.city || input.city.trim().length < 2 || input.city.trim().length > 80) {
    errors.city = 'City zaroori hai (2–80 akshar)';
  }
  if (!input.area || input.area.trim().length < 2 || input.area.trim().length > 120) {
    errors.area = 'Area zaroori hai (workers ko yahi dikhega)';
  }
  // BH-35: backend StrictInt rejects 100.5 / 1.5 — catch inline, not 422.
  if (
    input.pay_inr == null ||
    !Number.isInteger(input.pay_inr) ||
    input.pay_inr < 100 ||
    input.pay_inr > 100000
  ) {
    errors.pay_inr = 'Pay ₹100–₹1,00,000 ke beech poora number rakho';
  }
  if (
    input.slots == null ||
    !Number.isInteger(input.slots) ||
    input.slots < 1 ||
    input.slots > 500
  ) {
    errors.slots = 'Slots 1–500 ke beech poora number rakho';
  }
  if (input.description && input.description.length > 2000) {
    errors.description = 'Description 2000 akshar se chhota rakho';
  }
  if (input.required_skills && input.required_skills.length > 20) {
    errors.required_skills = 'Zyada se zyada 20 skills';
  }
  return errors;
};

/** Cancel requires a reason; `other` requires a note (backend GAP-005). */
export const validateCancel = (input: Partial<CancelInput>): string | null => {
  if (!input.reason) {
    return 'Cancel ki wajah chuno';
  }
  if (input.reason === 'other' && (!input.note || input.note.trim().length < 3)) {
    return '"Koi aur wajah" ke liye note likhna zaroori hai';
  }
  if (input.note && input.note.length > 500) {
    return 'Note 500 akshar se chhota rakho';
  }
  return null;
};

export const validateAvailabilityWindow = (w: {
  weekday: number | null;
  date: string | null;
  start_time: string;
  end_time: string;
}): string | null => {
  if (w.weekday == null && !w.date) {
    return 'Din ya date chuno';
  }
  if (w.weekday != null && (w.weekday < 0 || w.weekday > 6)) {
    return 'Din sahi chuno';
  }
  if (w.date && !isValidDateString(w.date)) {
    return 'Date sahi chuno';
  }
  if (!isValidTimeString(w.start_time) || !isValidTimeString(w.end_time)) {
    return 'Time sahi daalo (HH:MM)';
  }
  if (w.end_time <= w.start_time) {
    return 'End time start ke baad hona chahiye';
  }
  return null;
};
