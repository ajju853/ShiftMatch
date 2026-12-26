/** Bug-hunt regression tests (docs/qa/BUG_HUNT_REPORT.md BH-32..BH-37). */
import { formatINR, formatShiftDate, initialsOf } from '../src/utils/format';
import { validateShiftForm } from '../src/utils/validation';
import { isChatMessageFrame } from '../src/utils/chatFrame';

describe('BH-36 format edge cases', () => {
  it('formatINR never renders NaN/Infinity', () => {
    expect(formatINR(Number.NaN)).toBe('—');
    expect(formatINR(Number.POSITIVE_INFINITY)).toBe('—');
    expect(formatINR(-500)).toBe('₹-500');
  });
  it('formatShiftDate rejects month 13 instead of printing undefined', () => {
    expect(formatShiftDate('2026-13-01')).toBe('2026-13-01');
    expect(formatShiftDate('2026-02-30')).not.toContain('undefined');
  });
  it('initialsOf keeps emoji/Hindi heads intact', () => {
    expect(initialsOf('😀 Kumar')).toBe('😀K');
    expect(initialsOf('अजय कुमार')).toBe('अक');
  });
});

describe('BH-35 shift form integer validation', () => {
  const base = {
    title: 'Mall promoter',
    date: '2099-01-01',
    start_time: '10:00',
    end_time: '18:00',
    city: 'Pune',
    area: 'Baner',
    pay_inr: 1500,
    slots: 2,
  };
  it('rejects fractional pay/slots (backend StrictInt)', () => {
    expect(validateShiftForm({ ...base, pay_inr: 100.5 }).pay_inr).toBeTruthy();
    expect(validateShiftForm({ ...base, slots: 1.5 }).slots).toBeTruthy();
    expect(validateShiftForm(base)).toEqual({});
  });
  it('rejects overlong city/area/description', () => {
    expect(validateShiftForm({ ...base, city: 'x'.repeat(81) }).city).toBeTruthy();
    expect(
      validateShiftForm({ ...base, description: 'x'.repeat(2001) }).description,
    ).toBeTruthy();
  });
});

describe('BH-32 WS frame guard', () => {
  it('error frames are not messages', () => {
    expect(isChatMessageFrame({ error: { code: 'X', message: 'y' } })).toBe(false);
    expect(isChatMessageFrame(null)).toBe(false);
    expect(isChatMessageFrame('hello')).toBe(false);
    expect(
      isChatMessageFrame({
        id: '1',
        match_id: 'm',
        sender_id: 'u',
        body: 'hi',
        client_msg_id: null,
        read_at: null,
        created_at: '2026-12-26T00:00:00Z',
      }),
    ).toBe(true);
  });
});
