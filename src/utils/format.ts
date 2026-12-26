import { Match, User } from '../types/api';

/** ₹ with Indian digit grouping: 1500 -> "₹1,500", 100000 -> "₹1,00,000". */
export const formatINR = (amount: number): string =>
  // BH-36: NaN/Infinity rendered as "₹NaN" in money UI.
  Number.isFinite(amount)
    ? `₹${Math.round(amount).toLocaleString('en-IN')}`
    : '—';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Format a shift date (YYYY-MM-DD, IST wall-clock) from its parts.
 * Never round-trips through Date timezone conversion for the date itself —
 * the weekday is computed in UTC from the calendar parts, which is exact.
 */
export const formatShiftDate = (date: string): string => {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d || m < 1 || m > 12 || d < 1 || d > 31) {
    return date; // BH-36: month 13 printed "undefined"
  }
  const weekday = DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday}, ${d} ${MONTHS[m - 1]}`;
};

export const formatShiftDateLong = (date: string): string => {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d || m < 1 || m > 12 || d < 1 || d > 31) {
    return date;
  }
  const weekday = DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday}, ${d} ${MONTHS[m - 1]} ${y}`;
};

/** "10:00:00" -> "10:00". Times are IST wall-clock as typed by the employer. */
export const formatTime = (time: string): string => time.slice(0, 5);

export const formatTimeRange = (start: string, end: string): string =>
  `${formatTime(start)}–${formatTime(end)} IST`;

/** Today in Asia/Kolkata as YYYY-MM-DD (matches backend today_ist()). */
export const todayIST = (now: Date = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

/** Whole days from today (IST) until a YYYY-MM-DD date. Negative = past. */
export const daysUntilIST = (date: string, now: Date = new Date()): number => {
  const today = todayIST(now);
  const toMs = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toMs(date) - toMs(today)) / 86400000);
};

/** Relative label for an ISO timestamp: "abhi", "5 min pehle", "2 ghante pehle", date. */
export const formatRelative = (iso: string, now: Date = new Date()): string => {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) {
    return '';
  }
  const diffMin = Math.floor((now.getTime() - then) / 60000);
  if (diffMin < 1) {
    return 'abhi';
  }
  if (diffMin < 60) {
    return `${diffMin} min pehle`;
  }
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) {
    return `${diffH} ghante pehle`;
  }
  const diffD = Math.floor(diffH / 24);
  if (diffD < 7) {
    return `${diffD} din pehle`;
  }
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const formatTimestamp = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return iso;
  }
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  });
};

/** "+919876543210" -> "+91 98765 43210"; masked -> "+91 ••••• 3210". */
export const formatPhone = (phone: string, masked = false): string => {
  const digits = phone.replace(/\D/g, '');
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (local.length !== 10) {
    return phone;
  }
  return masked
    ? `+91 ••••• ${local.slice(5)}`
    : `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
};

export const initialsOf = (name: string | null | undefined): string => {
  if (!name || !name.trim()) {
    return '?';
  }
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    // BH-36: Array.from keeps emoji/Hindi grapheme heads intact (part[0]
    // split surrogate pairs into broken half-characters).
    .map(part => Array.from(part)[0].toUpperCase())
    .join('');
};

/** Deterministic avatar background index from a name/id (stable per person). */
export const avatarHueIndex = (seed: string): number => {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 2147483647;
  }
  return hash % 6;
};

export interface ProfileCompletion {
  percent: number;
  missing: string[];
}

/** Honest profile-completion from real fields; drives Home + onboarding. */
export const profileCompletion = (user: User): ProfileCompletion => {
  const checks: { label: string; done: boolean }[] =
    user.role === 'worker'
      ? [
          { label: 'Naam', done: !!user.name },
          { label: 'City', done: !!user.city },
          { label: 'Area', done: !!user.area },
          { label: 'Skills', done: user.skills.length > 0 },
          { label: 'Languages', done: user.languages.length > 0 },
          { label: 'Expected rate', done: user.expected_day_rate_inr != null },
          { label: 'Photo', done: !!user.photo_url },
        ]
      : [
          { label: 'Naam', done: !!user.name },
          { label: 'Business naam', done: !!user.business_name },
          { label: 'Business type', done: !!user.business_type },
          { label: 'City', done: !!user.city },
          { label: 'Area', done: !!user.area },
          { label: 'Photo', done: !!user.photo_url },
        ];
  const done = checks.filter(c => c.done).length;
  return {
    percent: Math.round((done / checks.length) * 100),
    missing: checks.filter(c => !c.done).map(c => c.label),
  };
};

export interface EarningsSummary {
  totalRecordedInr: number;
  shiftsAttended: number;
  thisMonthInr: number;
  rows: { matchId: string; title: string; date: string; payInr: number }[];
}

/**
 * Recorded shift-pay history derived from attended matches (embedded shift
 * pay). This is NOT a payment record: wages are paid directly by the employer
 * and the platform never holds them — UI copy must say so (SCR-011).
 */
export const earningsFromMatches = (
  matches: Match[],
  now: Date = new Date(),
): EarningsSummary => {
  const attended = matches
    .filter(m => m.status === 'attended' && m.shift)
    .sort((a, b) =>
      b.shift!.date === a.shift!.date
        ? a.id < b.id
          ? -1
          : 1
        : b.shift!.date < a.shift!.date
          ? -1
          : 1,
    );
  const monthPrefix = todayIST(now).slice(0, 7);
  const rows = attended.map(m => ({
    matchId: m.id,
    title: m.shift!.title,
    date: m.shift!.date,
    payInr: m.shift!.pay_inr,
  }));
  return {
    totalRecordedInr: rows.reduce((sum, r) => sum + r.payInr, 0),
    shiftsAttended: rows.length,
    thisMonthInr: rows
      .filter(r => r.date.startsWith(monthPrefix))
      .reduce((sum, r) => sum + r.payInr, 0),
    rows,
  };
};
