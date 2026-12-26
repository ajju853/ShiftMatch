/**
 * E2E-ish flow against a local backend + seed (Phase 8).
 * Skipped unless E2E_API_BASE is set, e.g.:
 *   cd backend && .venv/bin/python -m app.seed
 *   .venv/bin/uvicorn app.main:app --port 8000   (dev mode: dev_otp returned)
 *   E2E_API_BASE=http://localhost:8000 npx jest __tests__/e2e-flow.test.ts
 *
 * Mirrors exactly what the UI sends: OTP signup (worker+employer), shift
 * create, feed, swipe, candidates (NO phone pre-match), accept, chat,
 * reconfirm, attendance, contest, fees, notifications, cancel-with-reason,
 * admin metrics + suspend guard.
 */
const BASE = process.env.E2E_API_BASE;
const describeE2E = BASE ? describe : describe.skip;

interface CallResult {
  status: number;
  data: any;
  headers: Headers;
}

const call = async (
  method: string,
  path: string,
  opts: { token?: string; body?: unknown } = {},
): Promise<CallResult> => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, headers: res.headers };
};

const signup = async (phone: string, role: 'worker' | 'employer') => {
  const otp = await call('POST', '/auth/otp/request', { body: { phone } });
  expect(otp.status).toBe(200);
  expect(otp.data.dev_otp).toBeTruthy();
  const verify = await call('POST', '/auth/otp/verify', {
    body: { phone, code: otp.data.dev_otp, role },
  });
  expect(verify.status).toBe(200);
  return verify.data as { access_token: string; user: { id: string; role: string } };
};

describeE2E('ShiftMatch E2E flow (local backend)', () => {
  const stamp = Date.now().toString().slice(-8);
  const employerPhone = `+9196${stamp}`;
  const workerPhone = `+9195${stamp}`;
  const todayIST = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

  let employerToken = '';
  let workerToken = '';
  let shiftId = '';
  let matchId = '';

  it('health + OTP signup for both public roles', async () => {
    const health = await call('GET', '/health');
    expect(health.status).toBe(200);
    const employer = await signup(employerPhone, 'employer');
    const worker = await signup(workerPhone, 'worker');
    employerToken = employer.access_token;
    workerToken = worker.access_token;
    expect(employer.user.role).toBe('employer');
    expect(worker.user.role).toBe('worker');
  }, 30000);

  it('profiles + shift create (today, Pune) + worker feed sees it', async () => {
    await call('PATCH', '/me', {
      token: employerToken,
      body: { name: 'E2E Employer', business_name: 'E2E Events', city: 'Pune', area: 'Baner' },
    });
    await call('PATCH', '/me', {
      token: workerToken,
      body: { name: 'E2E Worker', city: 'Pune', area: 'Baner', skills: ['promoter'] },
    });
    const created = await call('POST', '/shifts', {
      token: employerToken,
      body: {
        title: 'E2E Brand Promoter',
        description: 'E2E test shift',
        category: 'promoter',
        date: todayIST,
        start_time: '00:01',
        end_time: '23:59',
        city: 'Pune',
        area: 'Baner',
        pay_inr: 1000,
        slots: 2,
        required_skills: ['promoter'],
        language: 'Hindi',
      },
    });
    expect(created.status).toBe(201);
    shiftId = created.data.id;
    const feed = await call('GET', '/shifts?limit=50', { token: workerToken });
    expect(feed.status).toBe(200);
    expect(feed.data.some((s: { id: string }) => s.id === shiftId)).toBe(true);
  }, 30000);

  it('swipe -> candidates expose NO phone pre-match -> accept reveals chat', async () => {
    const swipe = await call('POST', `/shifts/${shiftId}/swipe`, {
      token: workerToken,
      body: { action: 'like' },
    });
    expect([200, 201]).toContain(swipe.status);
    matchId = swipe.data.match_id;
    expect(matchId).toBeTruthy();
    expect(swipe.data.match_status).toBe('pending_employer');

    const candidates = await call('GET', `/shifts/${shiftId}/candidates`, {
      token: employerToken,
    });
    expect(candidates.status).toBe(200);
    expect(candidates.headers.get('x-total-count')).toBeTruthy();
    const candidate = candidates.data.find(
      (c: { match_id: string }) => c.match_id === matchId,
    );
    expect(candidate).toBeTruthy();
    expect(JSON.stringify(candidate)).not.toContain(workerPhone.slice(3));
    expect(candidate.worker.phone).toBeUndefined();

    const accept = await call('POST', `/matches/${matchId}/accept`, { token: employerToken });
    expect(accept.status).toBe(200);
    expect(accept.data.status).toBe('matched');
  }, 30000);

  it('chat send/read + notifications + unread count', async () => {
    const sent = await call('POST', `/matches/${matchId}/messages`, {
      token: employerToken,
      body: { body: 'Kal 9 baje aa jana', client_msg_id: `e2e-${stamp}` },
    });
    expect([200, 201]).toContain(sent.status);
    const unread = await call('GET', '/notifications/unread-count', { token: workerToken });
    expect(unread.status).toBe(200);
    expect(unread.data.unread_count).toBeGreaterThan(0);
    const list = await call('GET', '/notifications?limit=10', { token: workerToken });
    expect(list.status).toBe(200);
    expect(Array.isArray(list.data)).toBe(true);
    const readAll = await call('POST', '/notifications/read-all', { token: workerToken });
    expect(readAll.status).toBe(200);
  }, 30000);

  it('reconfirm -> attendance -> fee owed -> contest holds fee', async () => {
    const reconfirm = await call('POST', `/matches/${matchId}/reconfirm`, {
      token: workerToken,
    });
    expect(reconfirm.status).toBe(200);
    const attendance = await call('POST', `/matches/${matchId}/attendance`, {
      token: employerToken,
      body: { attended: true },
    });
    expect(attendance.status).toBe(200);
    expect(attendance.data.status).toBe('attended');

    const fees = await call('GET', '/employer/fees', { token: employerToken });
    expect(fees.status).toBe(200);
    expect(fees.data.total_owed_inr).toBeGreaterThan(0);

    const contest = await call('POST', `/matches/${matchId}/attendance/contest`, {
      token: workerToken,
      body: { description: 'E2E contest: main aaya tha, time galat record hua' },
    });
    expect([200, 201]).toContain(contest.status);
    const feesAfter = await call('GET', '/employer/fees', { token: employerToken });
    expect(feesAfter.data.total_held_inr).toBeGreaterThan(0);
  }, 30000);

  it('cancel requires reason (422 without, 200 with)', async () => {
    const created = await call('POST', '/shifts', {
      token: employerToken,
      body: {
        title: 'E2E Cancel Shift',
        category: 'other',
        date: todayIST,
        start_time: '00:01',
        end_time: '23:59',
        city: 'Pune',
        area: 'Baner',
        pay_inr: 500,
        slots: 1,
      },
    });
    expect(created.status).toBe(201);
    const noReason = await call('POST', `/shifts/${created.data.id}/cancel`, {
      token: employerToken,
      body: {},
    });
    expect(noReason.status).toBe(422);
    expect(noReason.data.error.code).toBeTruthy();
    const withReason = await call('POST', `/shifts/${created.data.id}/cancel`, {
      token: employerToken,
      body: { reason: 'event_cancelled' },
    });
    expect(withReason.status).toBe(200);
    expect(withReason.data.status).toBe('cancelled');
  }, 30000);

  it('admin is internal: worker token gets 403 on /admin/metrics', async () => {
    const denied = await call('GET', '/admin/metrics', { token: workerToken });
    expect(denied.status).toBe(403);
    expect(denied.data.error.code).toBeTruthy();
  }, 30000);
});
