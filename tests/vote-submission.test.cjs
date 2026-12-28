const { before, test } = require('node:test');
const assert = require('node:assert/strict');
const { setBrowserGlobals } = require('./browser-globals.cjs');

let createBallot, createSubmission, createFolder;
before(async () => {
  ({ createFolder } = await import('../assets/site/folder.js'));
  ({ createBallot, createSubmission } = await import('../assets/site/ballot.js'));
});

const eventCodes = ['1', '2', '3', '4', '5', '6', '7', '8'];

function setup(fetchImpl = async () => ({}), count = 5, entry = "entry.picks", form = {}) {
  const elements = Object.fromEntries(['#emailSuggestions', '#emailDomain', '#voterEmail', '#doSend', '#sendReason', '#folderClose', '#dlg', '#dlgInner', '#toast', '#voteError'].map(id => [id, {
    isConnected: true, addEventListener() {}, disabled: false, focus() {}, scrollIntoView() {}, close() {}, showModal() { this.open = true; }
  }]));
  elements['#emailSuggestions'].children = ['gmail.com', 'hotmail.com'].map(domain => ({
    dataset: { domain }, classList: { toggle(name, active) { this[name] = active; } }
  }));
  const requests = [], messages = [], saved = [];
  for (const id of ['#toast']) {
    elements[id].classList = { add() { messages.push({ id, text: elements[id].textContent }); }, remove() {} };
  }
  const C = { year: 2026, deadline: '2026-12-31T23:59:59+08:00', minPicks: 1, maxPicks: 7, announce: '2027 年 1 月', googleForm: { action: 'https://example.com/formResponse', picksEntry: entry, emailEntry: "entry.email", ...form } };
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
  const submission = createSubmission({ config: C, ballot, onSent: () => { context.page = 'result'; } });
  const numbers = new Map(eventCodes.map((code, index) => [code, index + 1]));
  const openFolder = createFolder(ballot, byCode, numbers, submission, () => {});
  Object.assign(context, { sendList: submission.sendList, st: ballot.state, openFolder });
  openFolder();
  elements['#voterEmail'].value = ' voter@example.com ';
  elements['#voterEmail'].oninput?.();
  context.dialog = elements['#dlgInner'].innerHTML;
  return { context, elements, requests, messages, saved };
}

test('folder combines editable picks and submission and retains Email when removing picks', () => {
  const { context, elements } = setup(undefined, 2);
  assert.match(context.dialog, /data-folder-remove="2"/);
  assert.match(context.dialog, /id="voterEmail"/);
  assert.match(context.dialog, /E-mail/);
  assert.doesNotMatch(context.dialog, /emailError|name@example.com/);
  assert.match(context.dialog, /id="doSend"/);
  assert.doesNotMatch(context.dialog, /下一步|再確認一次/);
  context.st.picks.pop();
  elements['#voterEmail'].value = '';
  context.openFolder();
  assert.equal(elements['#voterEmail'].value, ' voter@example.com ');
  assert.equal(elements['#doSend'].disabled, false);
  context.st.picks.pop();
  context.openFolder();
  assert.doesNotMatch(elements['#dlgInner'].innerHTML, /voterEmail|doSend/);
});

test('disabled submit shows both unmet conditions on separate lines in one bubble', () => {
  const { context, elements } = setup(undefined, 8);
  assert.match(context.dialog, /id="doSend" disabled/);
  assert.equal(context.dialog.match(/id="sendReason"/g).length, 1);
  assert.equal(elements['#sendReason'].textContent, '最多只能選擇7個事件');
  assert.match(context.dialog, /id="voterEmail"/);
  assert.equal(elements['#sendReason'].hidden, false);
  assert.equal(elements['#doSend'].disabled, true);
  assert.equal(elements['#voteError'].textContent || '', '');
  elements['#voterEmail'].value = 'invalid';
  elements['#voterEmail'].oninput();
  assert.equal(elements['#sendReason'].textContent, '最多只能選擇7個事件\n請修正信箱格式或留空');
  context.st.picks.pop();
  context.openFolder();
  assert.equal(elements['#sendReason'].textContent, '請修正信箱格式或留空');
  assert.equal(elements['#sendReason'].hidden, false);
  assert.equal(elements['#doSend'].disabled, true);
  elements['#voterEmail'].value = 'valid@example.org';
  elements['#voterEmail'].oninput();
  assert.equal(elements['#sendReason'].hidden, true);
  assert.equal(elements['#doSend'].disabled, false);
});

test('manual voting dialog has no exit prompt and does not submit on close', () => {
  for (const count of [0, 2]) {
    const { context, elements, requests } = setup(undefined, count);
    const row = context.dialog.match(/class="dlg-actions vote-actions">([\s\S]*?)<\/div>/)[1];
    assert.deepEqual([...row.matchAll(/<button[^>]+id="([^"]+)"/g)].map(m => m[1]),
      count ? ['doSend', 'folderClose'] : ['folderClose']);
    elements['#folderClose'].onclick();
    assert.equal(context.st.picks.length, count);
    assert.equal(requests.length, 0);
  }
});

test('folder submits trimmed Email and selected codes once', async () => {
  for (const count of [1, 7]) {
    const { context, requests, saved } = setup(undefined, count);
    assert.match(context.dialog, /想收到票選結果再填寫/);
    await Promise.all([context.sendList(), context.sendList()]);
    assert.equal(requests.length, 1);
    const [url, options] = requests[0];
    assert.equal(url, context.C.googleForm.action);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.mode, 'no-cors');
    assert.deepEqual(options.body.getAll('entry.picks'), eventCodes.slice(0, count).map(code => code.padStart(2, '0')));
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

test('blank Email enables voting without showing a bubble or sending an email field', async () => {
  for (const value of ['', '   ']) {
    const { context, elements, requests } = setup();
    assert.match(context.dialog, /E-mail（選填）/);
    assert.doesNotMatch(context.dialog, /aria-required="true"|請填寫E-mail/);
    elements['#voterEmail'].value = value;
    elements['#voterEmail'].oninput();
    assert.equal(elements['#doSend'].disabled, false);
    assert.equal(elements['#sendReason'].hidden, true);
    await context.sendList();
    assert.equal(requests.length, 1);
    const body = requests[0][1].body;
    assert.equal(body.has('entry.email'), false);
    assert.deepEqual(body.getAll('entry.picks'), ['01', '02', '03', '04', '05']);
    assert.equal(context.st.sent, true);
  }
});

test('basic Email format rejects missing parts, spaces, and repeated @ without sending', async () => {
  for (const email of ['test', 'name@', '@example.com', 'name@example', 'name example@test.com', 'name@@example.com', 'user@example..com', 'user@.example.com', 'user@example.com.']) {
    const { context, elements, requests, messages } = setup();
    elements['#voterEmail'].value = email;
    elements['#voterEmail'].oninput();
    assert.equal(elements['#doSend'].disabled, true, email);
    await context.sendList();
    assert.equal(requests.length, 0, email);
    assert.equal(context.st.sent, false);
    assert.equal(messages.length, 0);
    assert.equal(elements['#doSend'].disabled, true);
  }
});

test('mobile domain dropdown replaces the suffix and keeps the account without submitting', () => {
  const { elements, requests } = setup();
  const input = elements['#voterEmail'], select = elements['#emailDomain'];
  input.value = 'user+vote@ho';
  select.value = 'gmail.com';
  select.onchange();
  assert.equal(input.value, 'user+vote@gmail.com');
  assert.equal(select.value, '');
  assert.equal(elements['#doSend'].disabled, false);
  assert.equal(requests.length, 0);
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
  assert.equal(elements['#doSend'].disabled, true);
  input.value = 'user+vote@Ho';
  input.oninput();
  assert.equal(suggestions.children[0].classList['is-match'], false);
  assert.equal(suggestions.children[1].classList['is-match'], true);
  suggestions.onclick({ target: { dataset: { domain: 'hotmail.com' } } });
  assert.equal(input.value, 'user+vote@hotmail.com');
  assert.equal(elements['#doSend'].disabled, false);
  assert.equal(requests.length, 0);
  input.value = 'user@custom.tw';
  input.oninput();
  await context.sendList();
  assert.equal(requests[0][1].body.get('entry.email'), input.value);
});

test('public form uses two-digit options and the current optional Email field', async () => {
  const { config } = await import('../assets/config.js');
  const { context, requests } = setup(undefined, 7, undefined, config.googleForm);
  context.st.picks = ['1', '2', '3', '4', '9', '29', '30'];
  await context.sendList();
  const body = requests[0][1].body;
  assert.deepEqual(body.getAll('entry.1333646016'), ['01', '02', '03', '04', '09', '29', '30']);
  assert.equal(body.get('entry.318762976'), 'voter@example.com');
});

test('a lower form limit preserves the draft instead of recording a false success', async () => {
  for (const count of [6, 7]) {
    const { context, elements, requests } = setup(undefined, count, undefined, { maxSelections: 5 });
    assert.equal(elements['#doSend'].disabled, true);
    assert.match(elements['#voteError'].textContent, /最多接受 5 件/);
    await context.sendList();
    assert.equal(requests.length, 0);
    assert.equal(context.st.sent, false);
    assert.equal(context.st.picks.length, count);
  }
});
