const { before, test } = require('node:test');
const assert = require('node:assert/strict');
const { setBrowserGlobals } = require('./browser-globals.cjs');

let createBallot, createSubmission;
before(async () => {
  ({ createBallot, createSubmission } = await import('../assets/site/ballot.js'));
});

const eventCodes = ['1', '2', '3', '4', '5', '6', '7', '8'];

function setup(fetchImpl = async () => ({}), count = 5, entry = "entry.picks", extra = {}) {
  const elements = Object.fromEntries(['#doSend', '#dlgBack', '#dlg', '#dlgInner', '#toast', '#voteError', '#voteCaptcha'].map(id => [id, {
    isConnected: true, addEventListener() {}, disabled: false, focus() {}, scrollIntoView() {}, close() {}, showModal() { this.open = true; }
  }]));
  const requests = [], messages = [], saved = [];
  for (const id of ['#toast']) {
    elements[id].classList = { add() { messages.push({ id, text: elements[id].textContent }); }, remove() {} };
  }
  const C = { year: 2026, deadline: '2026-12-31T23:59:59+08:00', minPicks: 1, maxPicks: 7, announce: '2027 年 1 月', googleForm: { action: 'https://example.com/formResponse', picksEntry: entry, picksValueWidth: 2 }, ...extra.config };
  const context = { C, now: Date.parse(C.deadline) - 60000 };
  setBrowserGlobals({
    document: { querySelector: id => elements[id], querySelectorAll: () => [] },
    localStorage: {
      getItem: () => JSON.stringify({ picks: eventCodes.slice(0, count), sent: false }),
      setItem: (key, value) => saved.push(value)
    },
    setTimeout: () => 0,
    clearTimeout: () => {},
    fetch: async (...args) => { requests.push(args); return fetchImpl(...args); },
    ...extra.globals
  });
  const byCode = Object.fromEntries(eventCodes.map(code => [code, { title: `事件 ${code}`, news: [] }]));
  const ballot = createBallot(C, { status: 'open' }, byCode, () => context.now);
  const { confirmList, sendList } = createSubmission({ config: C, ballot, byCode, onSent: () => { context.page = 'result'; } });
  Object.assign(context, { sendList, st: ballot.state });
  confirmList();
  context.dialog = elements['#dlgInner'].innerHTML;
  return { context, elements, requests, messages, saved };
}

test('confirmation collects no contact details and submits only the selected codes once', async () => {
  for (const count of [1, 7]) {
    const { context, requests, saved } = setup(undefined, count);
    assert.doesNotMatch(context.dialog, /email|電子郵件|<input/i);
    await Promise.all([context.sendList(), context.sendList()]);
    assert.equal(requests.length, 1);
    const [url, options] = requests[0];
    assert.equal(url, context.C.googleForm.action);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.mode, 'no-cors');
    assert.deepEqual([...options.body], eventCodes.slice(0, count).map(code => ['entry.picks', code.padStart(2, '0')]));
    assert.equal(JSON.parse(saved.at(-1)).sent, true);
    assert.equal(context.page, 'result');
  }
});

test('invalid counts and expired votes are not submitted', async () => {
  for (const count of [0, 8, 2]) {
    const { context, requests } = setup(undefined, count);
    if (count === 2) context.now += 61000;
    await context.sendList();
    assert.equal(requests.length, 0);
  }
});

test('network failure preserves the draft and allows retry', async () => {
  let retry = false;
  const { context, elements, requests } = setup(async () => {
    if (!retry) throw new Error('offline');
  });
  await context.sendList();
  assert.equal(context.st.sent, false);
  assert.ok(elements['#voteError'].textContent);
  assert.equal(elements['#doSend'].disabled, false);
  retry = true;
  await context.sendList();
  assert.equal(context.st.sent, true);
  assert.equal(requests[0][1].body.toString(), requests[1][1].body.toString());
});

test('missing configuration disables submission without a fallback', async () => {
  const { context, elements, requests } = setup(undefined, 1, '');
  assert.equal(elements['#doSend'].disabled, true);
  assert.match(elements['#voteError'].textContent, /尚未開放/);
  await context.sendList();
  assert.equal(requests.length, 0);
});

test('a sent cookie prevents resubmission without local storage', async () => {
  const { context, requests } = setup();
  document.cookie = 'jrf-review-2026-launch-1-sent=1';
  await context.sendList();
  assert.equal(requests.length, 0);
});

test('corrupted local storage falls back to an empty ballot instead of crashing', () => {
  const byCode = Object.fromEntries(eventCodes.map(code => [code, { title: `事件 ${code}`, news: [] }]));
  const C = { year: 2026, deadline: '2026-12-31T23:59:59+08:00', minPicks: 1, maxPicks: 7 };
  for (const raw of ['1', '"x"', 'true', 'null', '[]', '{"picks":"01"}', '{"picks":[1,"1","99","__proto__"]}', '{"sent":"false","picks":["2"]}', 'not json']) {
    setBrowserGlobals({
      document: { cookie: '', querySelector: () => null, querySelectorAll: () => [] },
      localStorage: { getItem: () => raw, setItem() {} }
    });
    const ballot = createBallot(C, { status: 'open' }, byCode, () => Date.parse(C.deadline) - 60000);
    assert.ok(Array.isArray(ballot.state.picks), raw);
    assert.ok(ballot.state.picks.every(code => typeof code === 'string' && Object.hasOwn(byCode, code)), raw);
    assert.equal(ballot.state.sent, false, raw);
  }
});

function fakeTurnstile() {
  const calls = { render: 0, reset: 0 };
  return { calls, turnstile: {
    render(box, options) { calls.render++; this.options = options; options.callback('token-' + calls.render); return 'w1'; },
    reset() { calls.reset++; this.options.callback('token-reset-' + calls.reset); }
  } };
}
const serviceConfig = { submit: { endpoint: '/api/submit', turnstileSiteKey: 'site-key' } };
const tick = () => new Promise(resolve => setImmediate(resolve));

test('submission service sends zero-padded picks with the Turnstile token and confirms receipt', async () => {
  const { calls, turnstile } = fakeTurnstile();
  const { context, requests } = setup(async () => ({ ok: true, json: async () => ({ ok: true }) }), 3, 'entry.picks',
    { config: serviceConfig, globals: { turnstile } });
  await tick();
  assert.equal(calls.render, 1);
  assert.match(context.dialog, /id="voteCaptcha"/);
  await context.sendList();
  assert.equal(requests.length, 1);
  const [url, options] = requests[0];
  assert.equal(url, '/api/submit');
  assert.deepEqual(JSON.parse(options.body), { picks: ['01', '02', '03'], token: 'token-1' });
  assert.equal(context.st.sent, true);
});

test('submission service rejection keeps the draft, shows the reason and refreshes the token', async () => {
  const { calls, turnstile } = fakeTurnstile();
  let reply = { status: 429, body: { ok: false, error: 'rate_limited' } };
  const { context, elements, requests } = setup(async () => ({ ok: reply.status < 400, json: async () => reply.body }), 2, 'entry.picks',
    { config: serviceConfig, globals: { turnstile } });
  await tick();
  await context.sendList();
  assert.equal(context.st.sent, false);
  assert.match(elements['#voteError'].textContent, /次數太多/);
  assert.equal(calls.reset, 1);
  reply = { status: 200, body: { ok: true } };
  await context.sendList();
  assert.equal(JSON.parse(requests[1][1].body).token, 'token-reset-1');
  assert.equal(context.st.sent, true);
});

test('submission service does not send without a Turnstile token', async () => {
  const turnstile = { render() { return 'w1'; }, reset() {} };
  const { context, requests } = setup(undefined, 2, 'entry.picks', { config: serviceConfig, globals: { turnstile } });
  await tick();
  await context.sendList();
  assert.equal(requests.length, 0);
});
