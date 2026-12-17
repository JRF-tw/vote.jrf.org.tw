const { before, test } = require('node:test');
const assert = require('node:assert/strict');
const { setBrowserGlobals } = require('./browser-globals.cjs');

let createBallot, createSubmission;
before(async () => {
  ({ createBallot, createSubmission } = await import('../assets/site/ballot.js'));
});

const eventCodes = ['1', '2', '3', '4', '5', '6', '7', '8'];

function setup(fetchImpl = async () => ({}), count = 5, emailEntry = 'entry.email') {
  const elements = Object.fromEntries(['#doSend', '#dlgBack', '#dlg', '#dlgInner', '#toast', '#voteError', '#voterEmail', '#emailError'].map(id => [id, {
    isConnected: true, disabled: false, focus() { this.focused = true; }, scrollIntoView() {},
    close() {}, showModal() { this.open = true; }, closest() { return this; },
    setAttribute(name, value) { this[name] = value; }, removeAttribute(name) { delete this[name]; }
  }]));
  const input = elements['#voterEmail'];
  Object.assign(input, { value: ' voter@example.com ', validity: { typeMismatch: false } });
  const requests = [], messages = [], saved = [];
  for (const id of ['#toast']) {
    elements[id].classList = { add() { messages.push({ id, text: elements[id].textContent }); }, remove() {} };
  }
  const C = { year: 2026, deadline: '2026-12-31T23:59:59+08:00', minPicks: 1, maxPicks: 7, announce: '2027 年 1 月', googleForm: { action: 'https://example.com/formResponse', picksEntry: 'entry.picks', picksValueWidth: 2, emailEntry } };
  const context = { C, now: Date.parse(C.deadline) - 60000 };
  setBrowserGlobals({
    document: { querySelector: id => elements[id], querySelectorAll: () => [] },
    localStorage: {
      getItem: () => JSON.stringify({ picks: eventCodes.slice(0, count), sent: false }),
      setItem: (key, value) => saved.push(value)
    },
    setTimeout: () => 0,
    clearTimeout: () => {},
    fetch: async (...args) => { requests.push(args); return fetchImpl(...args); }
  });
  const byCode = Object.fromEntries(eventCodes.map(code => [code, { title: `事件 ${code}`, news: [] }]));
  const ballot = createBallot(C, { status: 'open' }, byCode, () => context.now);
  const { confirmList, sendList } = createSubmission({ config: C, ballot, byCode, onSent: () => { context.page = 'result'; } });
  Object.assign(context, { sendList, st: ballot.state });
  confirmList();
  context.dialog = elements['#dlgInner'].innerHTML;
  input.oninput?.();
  return { context, elements, requests, messages, saved };
}

test('confirmation submits the selected codes and trimmed E-mail once without storing the address', async () => {
  for (const count of [1, 7]) {
    const { context, elements, requests, saved } = setup(undefined, count);
    assert.match(context.dialog, /<label for="voterEmail">E-mail<\/label>/);
    assert.match(context.dialog, /id="emailError" role="alert"[\s\S]*id="voterEmail" type="email"/);
    assert.equal(elements['#voterEmail'].focused, undefined);
    await Promise.all([context.sendList(), context.sendList()]);
    assert.equal(requests.length, 1);
    const [url, options] = requests[0];
    assert.equal(url, context.C.googleForm.action);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.mode, 'no-cors');
    assert.deepEqual([...options.body], [
      ...eventCodes.slice(0, count).map(code => ['entry.picks', '0' + code]),
      ['entry.email', 'voter@example.com']
    ]);
    assert.equal(JSON.parse(saved.at(-1)).sent, true);
    assert.doesNotMatch(saved.at(-1), /voter@example\.com/);
    assert.equal(elements['#voterEmail'].value, '');
    assert.equal(context.page, 'result');
  }
});

test('empty and malformed E-mail addresses never send a vote and the inline error clears on edit', async () => {
  const { context, elements, requests } = setup();
  const input = elements['#voterEmail'], error = elements['#emailError'];
  for (const value of ['', 'missing-domain', 'name@example']) {
    input.value = value;
    input.oninput();
    await context.sendList();
    assert.equal(input['aria-invalid'], 'true');
    assert.ok(error.textContent);
    assert.equal(requests.length, 0);
  }
  input.value = 'name@example.com';
  input.oninput();
  assert.equal(error.textContent, '');
  assert.equal(input['aria-invalid'], undefined);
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
  assert.equal(elements['#voterEmail'].value, ' voter@example.com ');
  retry = true;
  await context.sendList();
  assert.equal(context.st.sent, true);
  assert.equal(requests[0][1].body.toString(), requests[1][1].body.toString());
});

test('missing E-mail configuration disables submission without a fallback', async () => {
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
