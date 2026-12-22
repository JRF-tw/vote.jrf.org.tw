const { before, test } = require('node:test');
const assert = require('node:assert/strict');
const { setBrowserGlobals } = require('./browser-globals.cjs');

let createBallot, createSubmission, createFolder, formLink;
before(async () => {
  ({ createFolder } = await import('../assets/site/folder.js'));
  ({ createBallot, createSubmission, formLink } = await import('../assets/site/ballot.js'));
});

const eventCodes = ['1', '2', '3', '4', '5', '6', '7', '8'];
const viewUrl = 'https://docs.google.com/forms/d/e/FORM/viewform';

function setup({ count = 5, form = {}, userAgent = 'Mozilla/5.0', cookie = '' } = {}) {
  const elements = Object.fromEntries(['#doSend', '#folderClose', '#folderLeave', '#dlg', '#dlgInner', '#toast', '#voteError', '#doneSend', '#reopen'].map(id => [id, {
    isConnected: true, addEventListener() {}, disabled: false, textContent: '', focus() {}, scrollIntoView() {}, close() { this.open = false; }, showModal() { this.open = true; }
  }]));
  elements['#toast'].classList = { add() {}, remove() {} };
  const opened = [], saved = [], requests = [];
  const C = { year: 2026, deadline: '2026-12-31T23:59:59+08:00', minPicks: 1, maxPicks: 7, announce: '2027 年 1 月',
    googleForm: { viewUrl, picksEntry: 'entry.picks', ...form } };
  const context = { C, now: Date.parse(C.deadline) - 60000, sentCount: 0 };
  setBrowserGlobals({
    document: { cookie, querySelector: id => elements[id], querySelectorAll: () => [] },
    navigator: { userAgent },
    localStorage: {
      getItem: () => JSON.stringify({ picks: eventCodes.slice(0, count), sent: false }),
      setItem: (key, value) => saved.push(value)
    },
    open: (...args) => { opened.push(args); return null; },
    setTimeout: () => 0,
    clearTimeout: () => {},
    fetch: async (...args) => { requests.push(args); throw new Error('the site must not contact the form directly'); }
  });
  const byCode = Object.fromEntries(eventCodes.map(code => [code, { title: `事件 ${code}`, news: [] }]));
  const ballot = createBallot(C, { status: 'open' }, byCode, () => context.now);
  const submission = createSubmission({ config: C, ballot, onSent: () => { context.sentCount++; } });
  const numbers = new Map(eventCodes.map((code, index) => [code, index + 1]));
  const openFolder = createFolder(ballot, byCode, numbers, submission, () => {});
  Object.assign(context, { submission, st: ballot.state, openFolder });
  openFolder();
  context.dialog = elements['#dlgInner'].innerHTML;
  return { context, elements, opened, saved, requests, ballot };
}

test('the form link pre-fills two-digit picks and LINE opens outside the app', () => {
  const url = new URL(formLink({ viewUrl, picksEntry: 'entry.9' }, ['3', '12', '30']));
  assert.equal(url.origin + url.pathname, viewUrl);
  assert.equal(url.searchParams.get('usp'), 'pp_url');
  assert.deepEqual(url.searchParams.getAll('entry.9'), ['03', '12', '30']);
  assert.equal(url.searchParams.has('openExternalBrowser'), false);
  assert.equal(new URL(formLink({ viewUrl, picksEntry: 'entry.9' }, ['1'], 'Mozilla/5.0 Line/14.2.0')).searchParams.get('openExternalBrowser'), '1');
  assert.equal(formLink({ viewUrl: '', picksEntry: 'entry.9' }, ['1']), '');
});

test('folder explains Google sign-in and the recorded E-mail without asking for one', () => {
  const { context, elements } = setup({ count: 2 });
  assert.match(context.dialog, /data-folder-remove="2"/);
  assert.match(context.dialog, /登入 Google 帳號/);
  assert.match(context.dialog, /記錄你登入的 Google 帳號 E-mail/);
  assert.doesNotMatch(context.dialog, /<input|voterEmail/);
  assert.match(context.dialog, /id="doSend"/);
  assert.equal(elements['#doSend'].disabled, false);
  context.st.picks.splice(0);
  context.openFolder();
  assert.doesNotMatch(elements['#dlgInner'].innerHTML, /doSend/);
});

test('leaving offers submission without navigating or sending automatically', () => {
  for (const count of [0, 2]) {
    const { context, elements, opened } = setup({ count });
    let exits = 0;
    context.openFolder({ onLeave: () => exits++ });
    const html = elements['#dlgInner'].innerHTML;
    const row = html.match(/class="dlg-actions vote-actions">([\s\S]*?)<\/div>/)[1];
    assert.deepEqual([...row.matchAll(/<button[^>]+id="([^"]+)"/g)].map(m => m[1]),
      count ? ['doSend', 'folderClose', 'folderLeave'] : ['folderClose', 'folderLeave']);
    elements['#folderClose'].onclick();
    assert.equal(exits, 0);
    context.openFolder({ onLeave: () => exits++ });
    elements['#folderLeave'].onclick();
    elements['#folderLeave'].onclick(); // Double activation must not resume the same exit twice.
    assert.equal(exits, 1);
    assert.equal(opened.length, 0);
  }
});

test('sending opens the pre-filled form and records the vote only after the voter confirms', () => {
  for (const count of [1, 7]) {
    const { context, elements, opened, saved, requests, ballot } = setup({ count });
    elements['#doSend'].onclick();
    assert.equal(opened.length, 1);
    const [href, target, features] = opened[0];
    assert.equal(target, '_blank');
    assert.equal(features, 'noopener');
    assert.deepEqual(new URL(href).searchParams.getAll('entry.picks'), eventCodes.slice(0, count).map(code => code.padStart(2, '0')));
    assert.match(elements['#dlgInner'].innerHTML, /在 Google 表單送出了嗎/);
    assert.match(elements['#dlgInner'].innerHTML, /id="reopen" href="https:\/\/docs\.google\.com/);
    assert.equal(ballot.state.sent, false, 'opening the form alone does not count as sent');
    elements['#doneSend'].onclick();
    assert.equal(ballot.state.sent, true);
    assert.equal(JSON.parse(saved.at(-1)).sent, true);
    assert.equal(context.sentCount, 1);
    context.submission.markDone();
    assert.equal(context.sentCount, 1, 'a second confirmation is ignored');
    assert.equal(requests.length, 0);
  }
});

test('public form config pre-fills the live picks entry with options 01 to 30', async () => {
  const { config } = await import('../assets/config.js');
  assert.match(config.googleForm.viewUrl, /^https:\/\/docs\.google\.com\/forms\/d\/e\/[^/]+\/viewform$/);
  const url = new URL(formLink(config.googleForm, ['1', '9', '29', '30']));
  assert.deepEqual(url.searchParams.getAll('entry.1333646016'), ['01', '09', '29', '30']);
});

test('in-app browsers are warned that Google sign-in may fail', () => {
  const { context } = setup({ userAgent: 'Mozilla/5.0 [FBAN/FBIOS;FBAV/450.0]' });
  assert.match(context.dialog, /App 內建的瀏覽器/);
  assert.doesNotMatch(setup().context.dialog, /App 內建的瀏覽器/);
});

test('invalid counts, expired ballots and earlier votes do not open the form', () => {
  for (const count of [0, 8]) {
    const { context, opened } = setup({ count });
    context.submission.sendList();
    assert.equal(opened.length, 0, String(count));
  }
  const late = setup();
  late.context.now += 61000;
  late.elements['#doSend'].onclick();
  assert.equal(late.opened.length, 0);
  assert.match(late.elements['#voteError'].textContent, /截止/);
  const voted = setup({ cookie: 'jrf-review-2026-launch-1-sent=1' });
  voted.context.submission.sendList();
  assert.equal(voted.opened.length, 0);
});

test('missing configuration or a lower form limit disables sending', () => {
  const missing = setup({ form: { viewUrl: '' } });
  assert.equal(missing.elements['#doSend'].disabled, true);
  assert.match(missing.elements['#voteError'].textContent, /尚未開放/);
  missing.context.submission.sendList();
  assert.equal(missing.opened.length, 0);
  for (const count of [6, 7]) {
    const { context, elements, opened } = setup({ count, form: { maxSelections: 5 } });
    assert.equal(elements['#doSend'].disabled, true);
    assert.match(elements['#voteError'].textContent, /最多接受 5 件/);
    context.submission.sendList();
    assert.equal(opened.length, 0);
    assert.equal(context.st.sent, false);
  }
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
