const { before, test } = require('node:test');
const assert = require('node:assert/strict');
const { setBrowserGlobals } = require('./browser-globals.cjs');

let createBallot, createSubmission;
before(async () => {
  ({ createBallot, createSubmission } = await import('../assets/site/ballot.js'));
});

const eventCodes = ['01', '02', '03', '04', '05', '06', '07', '08'];

function setup(fetchImpl = async () => ({}), count = 5, entry = "entry.picks") {
  const elements = Object.fromEntries(['#emailSuggestions', '#voterEmail', '#emailError', '#emailFormatToast', '#doSend', '#dlgBack', '#dlg', '#dlgInner', '#toast', '#voteError'].map(id => [id, {
    isConnected: true, addEventListener() {}, disabled: false, focus() {}, scrollIntoView() {}, close() {}, showModal() { this.open = true; }
  }]));
  elements['#emailSuggestions'].children = ['gmail.com', 'hotmail.com'].map(domain => ({
    dataset: { domain }, classList: { toggle(name, active) { this[name] = active; } }
  }));
  const requests = [], messages = [], saved = [];
  for (const id of ['#toast', '#emailFormatToast']) {
    elements[id].classList = { add() { messages.push({ id, text: elements[id].textContent }); }, remove() {} };
  }
  const C = { year: 2026, deadline: '2026-12-31T23:59:59+08:00', minPicks: 1, maxPicks: 7, announce: '2027 年 1 月', googleForm: { action: 'https://example.com/formResponse', picksEntry: entry, emailEntry: "entry.email" } };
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
  elements['#voterEmail'].value = ' voter@example.com ';
  elements['#voterEmail'].oninput?.();
  context.dialog = elements['#dlgInner'].innerHTML;
  return { context, elements, requests, messages, saved };
}

test('confirmation submits trimmed Email and selected codes once', async () => {
  for (const count of [1, 7]) {
    const { context, requests, saved } = setup(undefined, count);
    assert.match(context.dialog, /請填寫您的 Email/);
    await Promise.all([context.sendList(), context.sendList()]);
    assert.equal(requests.length, 1);
    const [url, options] = requests[0];
    assert.equal(url, context.C.googleForm.action);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.mode, 'no-cors');
    assert.deepEqual(options.body.getAll('entry.picks'), eventCodes.slice(0, count));
    assert.deepEqual(options.body.getAll('entry.email'), ['voter@example.com']);
    assert.doesNotMatch(saved.join(''), /voter@example/);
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

test('empty or whitespace-only Email disables submission and makes no request', async () => {
  const { context, elements, requests } = setup();
  assert.match(context.dialog, /id="doSend" disabled/);
  assert.match(context.dialog, /type="text" inputmode="email"/);
  for (const value of ['', '   ']) {
    elements['#voterEmail'].value = value;
    elements['#voterEmail'].oninput();
    assert.equal(elements['#doSend'].disabled, true);
    await context.sendList();
  }
  assert.equal(requests.length, 0);
  assert.equal(context.st.sent, false);
});

test('basic Email format rejects missing parts, spaces, and repeated @ without sending', async () => {
  for (const email of ['test', 'name@', '@example.com', 'name@example', 'name example@test.com', 'name@@example.com']) {
    const { context, elements, requests, messages } = setup();
    elements['#voterEmail'].value = email;
    await context.sendList();
    assert.equal(requests.length, 0, email);
    assert.equal(context.st.sent, false);
    assert.deepEqual(messages.at(-1), { id: '#emailFormatToast', text: elements['#emailError'].textContent });
    assert.match(messages.at(-1).text, /Email 格式/);
    assert.equal(elements['#doSend'].disabled, false);
  }
});

test('Email suggestions appear before typing, highlight matches and complete the domain without submitting', async () => {
  const { elements, requests, context } = setup();
  const input = elements['#voterEmail'];
  const suggestions = elements['#emailSuggestions'];
  assert.equal(context.dialog.match(/data-domain=/g).length, 6);
  input.value = '';
  input.setSelectionRange = (start, end) => assert.deepEqual([start, end], [0, 0]);
  suggestions.onclick({ target: { dataset: { domain: 'gmail.com' } } });
  assert.equal(input.value, '@gmail.com');
  input.value = 'user+vote@Ho';
  input.oninput();
  assert.equal(suggestions.children[0].classList['is-match'], false);
  assert.equal(suggestions.children[1].classList['is-match'], true);
  suggestions.onclick({ target: { dataset: { domain: 'hotmail.com' } } });
  assert.equal(input.value, 'user+vote@hotmail.com');
  assert.equal(requests.length, 0);
  input.value = 'user@custom.tw';
  input.oninput();
  await context.sendList();
  assert.equal(requests[0][1].body.get('entry.email'), input.value);
});
