const { before, test } = require('node:test');
const assert = require('node:assert/strict');
const { setBrowserGlobals } = require('./browser-globals.cjs');

let createBallot, createSubmission;
before(async () => {
  ({ createBallot, createSubmission } = await import('../assets/site/ballot.js'));
});

const eventCodes = ['01', '02', '03', '04', '05', '06', '07', '08'];

function setup(fetchImpl = async () => ({}), count = 5) {
  const elements = Object.fromEntries(['#voterEmail', '#doSend', '#dlgBack', '#dlg', '#dlgInner', '#toast', '#emailError', '#emailFormatToast'].map(id => [id, {
    value: '', disabled: false, focus() {}, scrollIntoView() {}, close() {}, showModal() { this.open = true; }
  }]));
  const requests = [], messages = [], saved = [];
  for (const id of ['#toast', '#emailFormatToast']) {
    elements[id].classList = { add() { messages.push({ id, text: elements[id].textContent }); }, remove() {} };
  }
  const C = { year: 2026, deadline: '2026-12-31T23:59:59+08:00', minPicks: 1, maxPicks: 7, announce: '2027 年 1 月', googleForm: {
    action: 'https://example.com/formResponse', picksEntry: 'entry.picks', emailEntry: 'entry.email'
  } };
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
  return { context, elements, requests, messages, saved };
}

test('empty or whitespace-only E-mail disables submission and makes no request', async () => {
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

test('valid E-mail is trimmed and sent with all selected event codes', async () => {
  const { context, elements, requests, saved } = setup();
  elements['#voterEmail'].value = '  voter+news@example.com  ';
  elements['#voterEmail'].oninput();
  assert.equal(elements['#doSend'].disabled, false);
  await context.sendList();
  assert.equal(requests.length, 1);
  const [url, options] = requests[0];
  assert.equal(url, context.C.googleForm.action);
  assert.equal(options.method, 'POST');
  assert.equal(options.mode, 'no-cors');
  assert.deepEqual(options.body.getAll('entry.picks'), eventCodes.slice(0, 5));
  assert.equal(options.body.get('entry.email'), 'voter+news@example.com');
  assert.equal(context.st.sent, true);
  assert.equal(context.page, 'result');
  assert.equal(saved.length, 1);
  assert.equal(saved[0].includes('voter+news@example.com'), false);
});

test('in-flight requests cannot be duplicated', async () => {
  let finish;
  const { context, elements, requests } = setup(() => new Promise(resolve => { finish = resolve; }));
  elements['#voterEmail'].value = 'voter@example.com';
  const pending = context.sendList();
  assert.equal(elements['#doSend'].disabled, true);
  assert.equal(elements['#voterEmail'].disabled, true);
  await context.sendList();
  assert.equal(requests.length, 1);
  finish();
  await pending;
});

test('network failure keeps the input and allows retry without marking sent', async () => {
  const { context, elements, requests, saved } = setup(async () => { throw new Error('offline'); });
  elements['#voterEmail'].value = 'voter@example.com';
  await context.sendList();
  assert.equal(context.st.sent, false);
  assert.equal(saved.length, 0);
  assert.equal(elements['#voterEmail'].value, 'voter@example.com');
  assert.equal(elements['#voterEmail'].disabled, false);
  assert.equal(elements['#doSend'].disabled, false);
  await context.sendList();
  assert.equal(requests.length, 2);
});

test('missing E-mail field configuration and expired voting prevent requests', async () => {
  for (const condition of ['missing-entry', 'expired']) {
    const { context, elements, requests } = setup();
    elements['#voterEmail'].value = 'voter@example.com';
    if (condition === 'missing-entry') context.C.googleForm.emailEntry = '';
    else context.now = Date.parse(context.C.deadline) + 1;
    await context.sendList();
    assert.equal(requests.length, 0);
    assert.equal(context.st.sent, false);
  }
});


test('basic E-mail format rejects missing parts, spaces, and repeated @ without sending', async () => {
  for (const email of ['test', 'name@', '@example.com', 'name@example', 'name example@test.com', 'name@@example.com']) {
    const { context, elements, requests, messages } = setup();
    elements['#voterEmail'].value = email;
    await context.sendList();
    assert.equal(requests.length, 0, email);
    assert.equal(context.st.sent, false);
    assert.deepEqual(messages.at(-1), { id: '#emailFormatToast', text: elements['#emailError'].textContent });
    assert.match(messages.at(-1).text, /E-mail 格式/);
    assert.equal(elements['#doSend'].disabled, false);
  }
});

test('one through seven picks can open the confirmation and send all selected codes', async () => {
  for (let count = 1; count <= 7; count++) {
    const { context, elements, requests } = setup(undefined, count);
    assert.match(context.dialog, /id="doSend"/);
    elements['#voterEmail'].value = 'voter@example.com';
    await context.sendList();
    assert.equal(requests.length, 1);
    assert.deepEqual(requests[0][1].body.getAll('entry.picks'), eventCodes.slice(0, count));
    assert.equal(context.st.sent, true);
  }
});

test('zero or more than seven picks cannot open the confirmation or send a request', async () => {
  for (const count of [0, 8]) {
    const { context, elements, requests } = setup(undefined, count);
    assert.equal(context.dialog, undefined);
    elements['#voterEmail'].value = 'voter@example.com';
    await context.sendList();
    assert.equal(requests.length, 0);
    assert.equal(context.st.sent, false);
  }
});
