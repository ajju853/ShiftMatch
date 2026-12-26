/**
 * Frontend-perspective smoke test — wahi endpoints/payloads jo app bhejta hai.
 *
 * Pehle backend chalao (dev mode, taaki dev_otp mile):
 *   cd backend && .venv/bin/uvicorn app.main:app --port 8000
 * Phir:
 *   node scripts/smoke-test.mjs            # default http://localhost:8000
 *   API_BASE=http://localhost:8001 node scripts/smoke-test.mjs
 *
 * Poora flow: employer OTP signup -> profile -> shift post -> worker OTP
 * signup -> profile -> feed (score) -> swipe like -> candidates -> accept
 * -> chat REST + WebSocket -> reconfirm -> attendance -> fees -> rating
 * -> refresh rotation -> logout.
 */

const BASE = process.env.API_BASE || 'http://localhost:8000';
const stamp = Date.now().toString().slice(-8);
const employerPhone = `+9198${stamp}`;
const workerPhone = `+9197${stamp}`;
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // IST today; shift window below spans full day so feed+attendance both valid any time

let step = 0;
const ok = (label, extra = '') => {
  step += 1;
  console.log(`  ${step}. ${label}${extra ? ` — ${extra}` : ''}`);
};

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`${method} ${path} -> ${res.status}: ${JSON.stringify(data)}`);
  }
  return data;
}

async function signup(phone, role) {
  const otpRes = await call('POST', '/auth/otp/request', { body: { phone } });
  if (!otpRes.dev_otp) {
    throw new Error('dev_otp nahi mila — backend dev mode me chalao (MSG91 key khali)');
  }
  // Frontend pehle bina role verify karta hai; naya user ho to role ke saath dobara.
  try {
    return await call('POST', '/auth/otp/verify', {
      body: { phone, code: otpRes.dev_otp },
    });
  } catch (e) {
    if (!/role/i.test(e.message)) throw e;
    return call('POST', '/auth/otp/verify', {
      body: { phone, code: otpRes.dev_otp, role },
    });
  }
}

async function main() {
  console.log(`Smoke test -> ${BASE}`);

  const health = await call('GET', '/health');
  ok('health', JSON.stringify(health));

  const employer = await signup(employerPhone, 'employer');
  ok('employer OTP signup', `is_new_user=${employer.is_new_user}`);
  const eTok = employer.access_token;

  await call('PATCH', '/me', {
    token: eTok,
    body: {
      name: 'Ajju',
      business_name: 'Pune Events Agency',
      business_type: 'event agency',
      city: 'Pune',
      area: 'Baner',
    },
  });
  ok('employer profile patch');

  const shift = await call('POST', '/shifts', {
    token: eTok,
    body: {
      title: 'Mall brand promoter',
      category: 'promoter',
      description: 'Weekend mall activation',
      date: today,
      start_time: '00:01',
      end_time: '23:59',
      city: 'Pune',
      area: 'Baner',
      pay_inr: 1500,
      slots: 1,
      required_skills: ['promoter', 'customer service'],
      language: 'hindi',
    },
  });
  ok('shift post', `${shift.title}, ₹${shift.pay_inr}`);

  const worker = await signup(workerPhone, 'worker');
  ok('worker OTP signup', `is_new_user=${worker.is_new_user}`);
  const wTok = worker.access_token;

  await call('PATCH', '/me', {
    token: wTok,
    body: {
      name: 'Sneha',
      city: 'Pune',
      area: 'Baner',
      skills: ['promoter', 'customer service'],
      languages: ['hindi', 'marathi'],
      expected_day_rate_inr: 1200,
    },
  });
  ok('worker profile patch');

  const feed = await call('GET', '/shifts?limit=50', { token: wTok });
  const feedShift = feed.find(s => s.id === shift.id);
  if (!feedShift) throw new Error('shift worker feed me nahi dikhi');
  ok('worker feed', `score=${feedShift.score}`);

  const swipe = await call('POST', `/shifts/${shift.id}/swipe`, {
    token: wTok,
    body: { action: 'super_like' },
  });
  ok('swipe super_like', `status=${swipe.match_status}`);
  const matchId = swipe.match_id;

  const candidates = await call('GET', `/shifts/${shift.id}/candidates`, {
    token: eTok,
  });
  ok('candidates', `${candidates.length} candidate, score=${candidates[0]?.score}`);

  const accepted = await call('POST', `/matches/${matchId}/accept`, { token: eTok });
  ok('employer accept', `status=${accepted.status}`);

  const msg = await call('POST', `/matches/${matchId}/messages`, {
    token: eTok,
    body: { body: 'Namaste, kal 10 baje report karna' },
  });
  ok('chat REST send', msg.body);

  // WebSocket: worker connect karke message bheje, echo milna chahiye.
  const wsUrl = `${BASE.replace(/^http/, 'ws')}/ws/matches/${matchId}?token=${wTok}`;
  const wsEcho = await new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const timer = setTimeout(() => reject(new Error('WS timeout')), 5000);
    ws.onopen = () => ws.send(JSON.stringify({ body: 'Ji, main aa jaungi' }));
    ws.onmessage = event => {
      clearTimeout(timer);
      ws.close();
      resolve(JSON.parse(event.data));
    };
    ws.onerror = () => reject(new Error('WS error'));
  });
  ok('chat WebSocket echo', wsEcho.body);

  const history = await call('GET', `/matches/${matchId}/messages`, { token: wTok });
  ok('chat history', `${history.length} messages`);

  const reconfirmed = await call('POST', `/matches/${matchId}/reconfirm`, {
    token: wTok,
  });
  ok('worker reconfirm', `status=${reconfirmed.status}`);

  const attended = await call('POST', `/matches/${matchId}/attendance`, {
    token: eTok,
    body: { attended: true },
  });
  ok('attendance', `status=${attended.status}`);

  const fees = await call('GET', '/employer/fees', { token: eTok });
  ok('fees ledger', `total_owed_inr=${fees.total_owed_inr}`);
  if (fees.total_owed_inr <= 0) throw new Error('fee ledger me nahi judi');

  await call('POST', `/matches/${matchId}/rating`, {
    token: wTok,
    body: { stars: 5 },
  });
  ok('worker rating employer ko');

  const refreshed = await call('POST', '/auth/refresh', {
    body: { refresh_token: worker.refresh_token },
  });
  ok('refresh rotation', 'naye tokens mile');

  await call('POST', '/auth/logout', {
    body: { refresh_token: refreshed.refresh_token },
  });
  ok('logout');

  console.log('\nSMOKE TEST PASS — poora flow asli backend par chala.');
}

main().catch(e => {
  console.error('\nSMOKE TEST FAIL:', e.message);
  process.exit(1);
});
