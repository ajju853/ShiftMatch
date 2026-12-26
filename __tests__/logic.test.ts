/**
 * Phase 8 logic tests: formatting (INR/IST), validation mirrors of backend
 * rules, error-envelope parsing, role routing, capabilities, status meta.
 */
jest.mock('react-native', () => ({
  Platform: { OS: 'web', select: (o: Record<string, unknown>) => o.web ?? o.default },
}));
jest.mock('../src/services/storage', () => ({
  getToken: jest.fn(async () => null),
  saveTokens: jest.fn(async () => undefined),
  clearAll: jest.fn(async () => undefined),
}));
jest.mock('../src/constants/config', () => ({
  API_CONFIG: { BASE_URL: 'http://localhost:8000', TIMEOUT: 5000 },
}));

import { kindForStatus, parseErrorEnvelope, toApiError } from '../src/api/client';
import { resolveShell } from '../src/navigation/roleRouting';
import { Match, User } from '../src/types/api';
import {
  capabilitiesForAdmin,
  hasCapability,
  SCOPE_CAPABILITIES,
} from '../src/utils/capabilities';
import {
  daysUntilIST,
  earningsFromMatches,
  formatINR,
  formatPhone,
  formatShiftDate,
  formatTimeRange,
  initialsOf,
  profileCompletion,
  todayIST,
} from '../src/utils/format';
import {
  APPLICATION_STATUSES,
  BOOKING_STATUSES,
  CANCELLATION_REASONS,
  CHAT_OPEN_STATUSES,
  FEE_STATUS,
  INVOICE_STATUS,
  MATCH_STATUS,
  PHONE_REVEALED_STATUSES,
  SHIFT_STATUS,
} from '../src/utils/status';
import {
  isValidDateString,
  validateAvailabilityWindow,
  validateCancel,
  validateOtp,
  validatePhone10,
  validateShiftForm,
} from '../src/utils/validation';

const baseUser = (overrides: Partial<User> = {}): User =>
  ({
    id: 'u1',
    phone: '+919876543210',
    role: 'worker',
    name: 'Test Worker',
    photo_url: null,
    city: 'Pune',
    area: 'Baner',
    skills: ['promoter'],
    languages: ['Hindi'],
    expected_day_rate_inr: 800,
    business_name: null,
    business_type: null,
    is_verified: false,
    is_suspended: false,
    rating_avg: null,
    rating_count: 0,
    show_up_rate: null,
    shifts_completed: 0,
    cancellations: 0,
    late_cancellations: 0,
    created_at: null,
    ...overrides,
  }) as User;

describe('formatINR (en-IN grouping)', () => {
  it('formats rupees with Indian digit grouping', () => {
    expect(formatINR(800)).toBe('₹800');
    expect(formatINR(1500)).toBe('₹1,500');
    expect(formatINR(100000)).toBe('₹1,00,000');
    expect(formatINR(0)).toBe('₹0');
  });
});

describe('IST date helpers (wall-clock, no TZ shift)', () => {
  it('formats shift date from parts', () => {
    expect(formatShiftDate('2026-12-27')).toContain('27');
    expect(formatShiftDate('2026-12-27')).toContain('Dec');
  });
  it('time range is 24h IST-labelled', () => {
    expect(formatTimeRange('09:00:00', '17:00:00')).toContain('09:00');
    expect(formatTimeRange('09:00:00', '17:00:00')).toContain('IST');
  });
  it('todayIST uses Asia/Kolkata, not UTC', () => {
    // 2026-12-26T20:00Z = 2026-12-27 01:30 IST
    expect(todayIST(new Date('2026-12-26T20:00:00Z'))).toBe('2026-12-27');
    expect(todayIST(new Date('2026-12-26T10:00:00Z'))).toBe('2026-12-26');
  });
  it('daysUntilIST counts IST calendar days', () => {
    const now = new Date('2026-12-26T10:00:00Z'); // 15:30 IST, 26 Dec
    expect(daysUntilIST('2026-12-26', now)).toBe(0);
    expect(daysUntilIST('2026-12-27', now)).toBe(1);
    expect(daysUntilIST('2026-12-25', now)).toBe(-1);
  });
});

describe('phone + initials', () => {
  it('masks phone when asked', () => {
    expect(formatPhone('+919876543210')).toContain('98765');
    expect(formatPhone('+919876543210', true)).not.toContain('98765');
  });
  it('initials from name', () => {
    expect(initialsOf('Ajju Kumar')).toBe('AK');
    expect(initialsOf('')).toBe('?');
    expect(initialsOf(null)).toBe('?');
  });
});

describe('profileCompletion is honest', () => {
  it('full worker profile = 100%', () => {
    const result = profileCompletion(baseUser({ photo_url: 'x.jpg' }));
    expect(result.percent).toBe(100);
    expect(result.missing).toEqual([]);
  });
  it('missing fields are listed, not hidden', () => {
    const result = profileCompletion(baseUser({ name: null, skills: [] }));
    expect(result.percent).toBeLessThan(100);
    expect(result.missing).toContain('Naam');
    expect(result.missing).toContain('Skills');
  });
});

describe('earningsFromMatches counts attended only', () => {
  const match = (status: Match['status'], date: string, pay: number): Match =>
    ({
      id: `m-${date}-${status}`,
      status,
      shift: { title: 'Shift', date, pay_inr: pay },
    }) as unknown as Match;
  it('sums attended shift pay, ignores others', () => {
    const now = new Date('2026-12-26T10:00:00Z');
    const summary = earningsFromMatches(
      [
        match('attended', '2026-12-20', 1000),
        match('attended', '2026-11-15', 800),
        match('no_show', '2026-12-21', 1000),
        match('matched', '2026-12-28', 1200),
      ],
      now,
    );
    expect(summary.totalRecordedInr).toBe(1800);
    expect(summary.shiftsAttended).toBe(2);
    expect(summary.thisMonthInr).toBe(1000);
    expect(summary.rows[0].date).toBe('2026-12-20');
  });
});

describe('validation mirrors backend', () => {
  it('phone: 10 digits starting 6-9', () => {
    expect(validatePhone10('9876543210')).toBeNull();
    expect(validatePhone10('5876543210')).not.toBeNull();
    expect(validatePhone10('98765')).not.toBeNull();
    expect(validatePhone10('abcdefghij')).not.toBeNull();
  });
  it('otp: exactly 6 digits', () => {
    expect(validateOtp('123456')).toBeNull();
    expect(validateOtp('12345')).not.toBeNull();
  });
  it('date strings must be real calendar dates', () => {
    expect(isValidDateString('2026-02-28')).toBe(true);
    expect(isValidDateString('2026-02-30')).toBe(false);
    expect(isValidDateString('27-12-2026')).toBe(false);
  });
  it('shift form bounds', () => {
    const good = validateShiftForm(
      {
        title: 'Brand promoter',
        date: '2999-01-01',
        start_time: '09:00',
        end_time: '17:00',
        city: 'Pune',
        area: 'Baner',
        pay_inr: 1000,
        slots: 5,
      },
      { requireFutureDate: true },
    );
    expect(good).toEqual({});
    const bad = validateShiftForm({
      title: 'ab',
      date: '2020-01-01',
      start_time: '17:00',
      end_time: '09:00',
      city: '',
      area: '',
      pay_inr: 50,
      slots: 0,
    });
    expect(Object.keys(bad).sort()).toEqual(
      ['area', 'city', 'date', 'end_time', 'pay_inr', 'slots', 'title'].sort(),
    );
  });
  it('cancel requires reason; other requires note', () => {
    expect(validateCancel({})).not.toBeNull();
    expect(validateCancel({ reason: 'illness' })).toBeNull();
    expect(validateCancel({ reason: 'other' })).not.toBeNull();
    expect(validateCancel({ reason: 'other', note: 'Family function' })).toBeNull();
  });
  it('availability window end after start', () => {
    expect(
      validateAvailabilityWindow({ weekday: 0, date: null, start_time: '09:00', end_time: '17:00' }),
    ).toBeNull();
    expect(
      validateAvailabilityWindow({ weekday: 0, date: null, start_time: '17:00', end_time: '09:00' }),
    ).not.toBeNull();
    expect(
      validateAvailabilityWindow({ weekday: null, date: null, start_time: '09:00', end_time: '17:00' }),
    ).not.toBeNull();
  });
});

describe('error envelope parsing', () => {
  it('reads {error:{code,message,details}}', () => {
    const parsed = parseErrorEnvelope(
      { error: { code: 'AVAILABILITY_CONFLICT', message: 'Overlap hai', details: { x: 1 } }, detail: 'Overlap hai' },
      409,
    );
    expect(parsed.message).toBe('Overlap hai');
    expect(parsed.code).toBe('AVAILABILITY_CONFLICT');
    expect(parsed.details).toEqual({ x: 1 });
  });
  it('falls back to string detail, then validation array, then status', () => {
    expect(parseErrorEnvelope({ detail: 'Nope' }, 400).message).toBe('Nope');
    expect(
      parseErrorEnvelope({ detail: [{ msg: 'Field required' }] }, 422).message,
    ).toBe('Field required');
    expect(parseErrorEnvelope(null, 500).message).toContain('500');
    expect(parseErrorEnvelope(null, null).message).toContain('connect');
  });
  it('kind mapping drives UI copy', () => {
    expect(kindForStatus(null)).toBe('offline');
    expect(kindForStatus(401)).toBe('session_expired');
    expect(kindForStatus(403)).toBe('forbidden');
    expect(kindForStatus(404)).toBe('not_found');
    expect(kindForStatus(409)).toBe('conflict');
    expect(kindForStatus(422)).toBe('validation');
    expect(kindForStatus(429)).toBe('rate_limited');
    expect(kindForStatus(503)).toBe('server');
  });
  it('toApiError never throws on junk', () => {
    expect(toApiError('boom').kind).toBe('offline');
    expect(toApiError(new Error('x')).message).toBe('x');
  });
});

describe('resolveShell role routing', () => {
  const input = (overrides: object) => ({
    isBootstrapping: false,
    isAuthenticated: true,
    user: baseUser(),
    ...overrides,
  });
  it('bootstrapping first', () => {
    expect(resolveShell(input({ isBootstrapping: true }))).toBe('bootstrapping');
  });
  it('logged out -> auth', () => {
    expect(resolveShell(input({ isAuthenticated: false, user: null }))).toBe('auth');
  });
  it('worker / employer / admin shells', () => {
    expect(resolveShell(input({ user: baseUser({ role: 'worker' }) }))).toBe('worker');
    expect(resolveShell(input({ user: baseUser({ role: 'employer' }) }))).toBe('employer');
    expect(resolveShell(input({ user: baseUser({ role: 'admin' }) }))).toBe('admin');
  });
  it('suspended beats role', () => {
    expect(
      resolveShell(input({ user: baseUser({ role: 'admin', is_suspended: true }) })),
    ).toBe('suspended');
  });
});

describe('admin capabilities structure', () => {
  it('platform scope has every capability (single admin role today)', () => {
    const caps = capabilitiesForAdmin();
    expect(hasCapability(caps, 'users.suspend')).toBe(true);
    expect(hasCapability(caps, 'fees.waive')).toBe(true);
    expect(hasCapability(caps, 'audit.view')).toBe(true);
  });
  it('future sub-roles are narrower (designed, not enforced)', () => {
    expect(SCOPE_CAPABILITIES.support).not.toContain('fees.waive');
    expect(SCOPE_CAPABILITIES.finance).not.toContain('users.suspend');
    expect(SCOPE_CAPABILITIES.security).toContain('audit.view');
  });
});

describe('status meta completeness (never colour alone)', () => {
  it('every status has label + tone + hint', () => {
    [MATCH_STATUS, SHIFT_STATUS, FEE_STATUS, INVOICE_STATUS].forEach(map => {
      Object.values(map).forEach(meta => {
        expect(meta.label.length).toBeGreaterThan(0);
        expect(meta.labelEn.length).toBeGreaterThan(0);
        expect(meta.tone).toBeTruthy();
        expect(meta.hint.length).toBeGreaterThan(0);
      });
    });
  });
  it('match != booking: pending is application, matched+ is booking', () => {
    expect(APPLICATION_STATUSES).toContain('pending_employer');
    expect(APPLICATION_STATUSES).not.toContain('matched');
    expect(BOOKING_STATUSES).toContain('matched');
    expect(BOOKING_STATUSES).not.toContain('pending_employer');
  });
  it('chat + phone privacy gates', () => {
    expect(CHAT_OPEN_STATUSES).toEqual(['matched', 'confirmed', 'attended']);
    expect(PHONE_REVEALED_STATUSES).not.toContain('pending_employer');
    expect(PHONE_REVEALED_STATUSES).not.toContain('standby');
  });
  it('all 11 cancellation reasons present', () => {
    expect(CANCELLATION_REASONS).toHaveLength(11);
    expect(CANCELLATION_REASONS.map(r => r.code)).toContain('other');
  });
});
