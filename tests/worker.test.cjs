const { before, afterEach, test } = require('node:test');
const assert = require('node:assert/strict');

let worker, validPicks;
const realFetch = globalThis.fetch;
before(async () => { ({ default: worker, validPicks } = await import('../worker/src/index.js')); });
afterEach(() => { globalThis.fetch = realFetch; });

const env = (extra = {}) => ({
  ALLOWED_HOSTS: 'vote.jrf.org.tw', EVENT_COUNT: '28', MIN_PICKS: '1', MAX_PICKS: '7',
  DEADLINE: '2999-12-31T23:59:59+08:00', TURNSTILE_SECRET: 's', FORM_ACTION: 'https://forms.example/formResponse', PICKS_ENTRY: 'entry.1',
  SUBMIT_LIMIT: { limit: async () => ({ success: true }) }, ...extra
});
const request = (body, headers = {}) => new Request('https://vote.jrf.org.tw/api/submit', {
  method: 'POST',
  headers: { Origin: 'https://vote.jrf.org.tw', 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9', ...headers },
  body: typeof body === 'string' ? body : JSON.stringify(body)
});
function mockUpstream(verdict = { success: true, hostname: 'vote.jrf.org.tw' }, formStatus = 200) {
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push([String(url), options]);
    if (String(url).includes('turnstile')) return new Response(JSON.stringify(verdict));
    return new Response(null, { status: formStatus, headers: formStatus >= 300 && formStatus < 400 ? { Location: 'https://accounts.google.com/' } : {} });
  };
  return calls;
}

test('pick validation accepts 1–7 unique two-digit codes within range only', () => {
  const e = env();
  assert.ok(validPicks(['01'], e));
  assert.ok(validPicks(['01', '02', '03', '04', '05', '06', '28'], e));
  for (const bad of [[], ['01', '01'], ['29'], ['00'], ['1'], [1], ['01', '02', '03', '04', '05', '06', '07', '08'], '01', null]) {
    assert.equal(validPicks(bad, e), false, JSON.stringify(bad));
  }
});

test('a valid vote is verified with Turnstile and forwarded to the form', async () => {
  const calls = mockUpstream();
  const res = await worker.fetch(request({ picks: ['03', '12'], token: 't' }), env());
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(calls.length, 2);
  assert.equal(calls[1][0], 'https://forms.example/formResponse');
  assert.deepEqual([...calls[1][1].body], [['entry.1', '03'], ['entry.1', '12']]);
});

test('requests are rejected before reaching the form', async () => {
  const cases = [
    [request({ picks: ['01'], token: 't' }, { Origin: 'https://evil.example' }), env(), 403, 'origin'],
    [request({ picks: ['01'], token: 't' }, { Origin: '' }), env(), 403, 'origin'],
    [request({ picks: ['01'], token: 't' }), env({ DEADLINE: '2000-01-01T00:00:00Z' }), 403, 'closed'],
    [request({ picks: ['01'], token: 't' }), env({ SUBMIT_LIMIT: { limit: async () => ({ success: false }) } }), 429, 'rate_limited'],
    [request({ picks: ['99'], token: 't' }), env(), 400, 'bad_picks'],
    [request('not json'), env(), 400, 'bad_request'],
    [request({ picks: ['01'], token: 'x'.repeat(9000) }), env(), 413, 'too_large'],
    [request({ picks: ['01'], token: 't' }, { 'Content-Type': 'text/plain' }), env(), 415, 'content_type']
  ];
  for (const [req, e, status, error] of cases) {
    const calls = mockUpstream();
    const res = await worker.fetch(req, e);
    assert.equal(res.status, status, error);
    assert.equal((await res.json()).error, error);
    assert.equal(calls.filter(([url]) => url.includes('forms.example')).length, 0, error);
  }
});

test('failed or foreign-site Turnstile tokens are rejected', async () => {
  for (const verdict of [{ success: false }, { success: true, hostname: 'evil.example' }]) {
    const calls = mockUpstream(verdict);
    const res = await worker.fetch(request({ picks: ['01'], token: 't' }), env());
    assert.equal(res.status, 403);
    assert.equal(calls.length, 1);
  }
});

test('other paths and methods are not served', async () => {
  assert.equal((await worker.fetch(new Request('https://vote.jrf.org.tw/api/other', { method: 'POST' }), env())).status, 404);
  assert.equal((await worker.fetch(new Request('https://vote.jrf.org.tw/api/submit'), env())).status, 405);
});

test('the vote only counts as sent when the form answers 2xx', async () => {
  // 302：表單要求登入或已停止收件；4xx／5xx：題目代號錯誤或 Google 故障
  for (const status of [302, 400, 500]) {
    mockUpstream(undefined, status);
    const res = await worker.fetch(request({ picks: ['01'], token: 't' }), env());
    assert.equal(res.status, 502, String(status));
    assert.deepEqual(await res.json(), { ok: false, error: 'form' });
  }
});
