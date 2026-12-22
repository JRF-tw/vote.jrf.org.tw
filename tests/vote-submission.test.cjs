const { before, test } = require('node:test');
const assert = require('node:assert/strict');
const { setBrowserGlobals } = require('./browser-globals.cjs');

let createBallot, createSubmission, formLink;
before(async () => {
  ({ createBallot, createSubmission, formLink } = await import('../assets/site/ballot.js'));
});

const eventCodes = ['1', '2', '3', '4', '5', '6', '7', '8'];
const viewUrl = 'https://docs.google.com/forms/d/e/FORM/viewform';

function element() {
  return { isConnected: true, disabled: false, open: false, textContent: '', innerHTML: '', focus() {}, close() { this.open = false; }, showModal() { this.open = true; } };
}

function setup({ count = 5, form = { viewUrl, picksEntry: 'entry.picks', picksValueWidth: 2 }, userAgent = 'Mozilla/5.0', cookie = '' } = {}) {
  const elements = Object.fromEntries(['#doSend', '#dlgBack', '#dlg', '#dlgInner', '#toast', '#voteError', '#doneSend', '#reopen'].map(id => [id, element()]));
  elements['#toast'].classList = { add() {}, remove() {} };
  const saved = [], timers = [];
  const C = { year: 2026, deadline: '2026-12-31T23:59:59+08:00', minPicks: 1, maxPicks: 7, announce: '2027 年 1 月', googleForm: form };
  const context = { C, now: Date.parse(C.deadline) - 60000, sentCount: 0 };
  setBrowserGlobals({
    document: { cookie, querySelector: id => elements[id], querySelectorAll: () => [] },
    navigator: { userAgent },
    localStorage: {
      getItem: () => JSON.stringify({ picks: eventCodes.slice(0, count), sent: false }),
      setItem: (key, value) => saved.push(value)
    },
    setTimeout: fn => { timers.push(fn); return timers.length; },
    clearTimeout: () => {},
    fetch: async () => { throw new Error('the site must not contact the form directly'); }
  });
  const byCode = Object.fromEntries(eventCodes.map(code => [code, { title: `事件 ${code}`, news: [] }]));
  const ballot = createBallot(C, { status: 'open' }, byCode, () => context.now);
  const submission = createSubmission({ config: C, ballot, byCode, onBack() {}, onSent: () => { context.sentCount++; } });
  const runTimers = () => timers.splice(0).forEach(fn => fn());
  return { context, elements, saved, ballot, submission, runTimers };
}

const hrefOf = html => (html.match(/id="doSend" href="([^"]+)"/) || [])[1]?.replaceAll('&amp;', '&');

test('the form link pre-fills zero-padded picks in event order', () => {
  const url = new URL(formLink({ viewUrl, picksEntry: 'entry.9', picksValueWidth: 2 }, ['3', '12']));
  assert.equal(url.origin + url.pathname, viewUrl);
  assert.equal(url.searchParams.get('usp'), 'pp_url');
  assert.deepEqual(url.searchParams.getAll('entry.9'), ['03', '12']);
  assert.equal(url.searchParams.has('openExternalBrowser'), false);
  assert.equal(formLink({ viewUrl: '', picksEntry: 'entry.9' }, ['1']), '');
  assert.equal(formLink({ viewUrl, picksEntry: '' }, ['1']), '');
});

test('LINE gets a link that opens outside the in-app browser', () => {
  const url = new URL(formLink({ viewUrl, picksEntry: 'entry.9' }, ['1'], 'Mozilla/5.0 Line/14.2.0'));
  assert.equal(url.searchParams.get('openExternalBrowser'), '1');
});

test('confirming opens the pre-filled form in a new tab without contacting the form', () => {
  for (const count of [1, 7]) {
    const { elements, ballot, submission } = setup({ count });
    submission.confirmList();
    const html = elements['#dlgInner'].innerHTML;
    assert.match(html, /target="_blank" rel="noopener"/);
    assert.match(html, /登入 Google 帳號/);
    assert.match(html, /記錄你登入的 Google 帳號 Email/);
    assert.doesNotMatch(html, /<input|<form/i);
    assert.deepEqual(new URL(hrefOf(html)).searchParams.getAll('entry.picks'), eventCodes.slice(0, count).map(c => c.padStart(2, '0')));
    assert.equal(ballot.state.sent, false, 'opening the form alone does not count as sent');
  }
});

test('the vote is recorded only after the voter confirms sending it on Google', () => {
  const { context, elements, saved, ballot, submission, runTimers } = setup();
  submission.confirmList();
  elements['#doSend'].onclick();
  runTimers();
  assert.match(elements['#dlgInner'].innerHTML, /在 Google 表單送出了嗎/);
  assert.match(elements['#dlgInner'].innerHTML, /id="reopen" href="https:\/\/docs\.google\.com/);
  assert.equal(ballot.state.sent, false);
  elements['#doneSend'].onclick();
  assert.equal(ballot.state.sent, true);
  assert.equal(JSON.parse(saved.at(-1)).sent, true);
  assert.equal(context.sentCount, 1);
  submission.markDone();
  assert.equal(context.sentCount, 1, 'a second confirmation is ignored');
});

test('in-app browsers are warned that Google sign-in may fail', () => {
  const { elements, submission } = setup({ userAgent: 'Mozilla/5.0 [FBAN/FBIOS;FBAV/450.0]' });
  submission.confirmList();
  assert.match(elements['#dlgInner'].innerHTML, /App 內建的瀏覽器/);
  const plain = setup();
  plain.submission.confirmList();
  assert.doesNotMatch(plain.elements['#dlgInner'].innerHTML, /App 內建的瀏覽器/);
});

test('invalid counts, expired ballots and earlier votes do not open the form', () => {
  for (const count of [0, 8]) {
    const { elements, submission } = setup({ count });
    submission.confirmList();
    assert.equal(elements['#dlgInner'].innerHTML, '', String(count));
  }
  const late = setup();
  late.context.now += 61000;
  late.submission.confirmList();
  assert.equal(late.elements['#dlgInner'].innerHTML, '', 'deadline passed while the page was open');
  const lateClick = setup();
  lateClick.submission.confirmList();
  lateClick.context.now += 61000;
  let prevented = false;
  lateClick.elements['#doSend'].onclick({ preventDefault() { prevented = true; } });
  assert.ok(prevented);
  assert.match(lateClick.elements['#voteError'].textContent, /截止/);
  const voted = setup({ cookie: 'jrf-review-2026-launch-1-sent=1' });
  voted.submission.confirmList();
  assert.equal(voted.elements['#dlgInner'].innerHTML, '');
});

test('missing form configuration disables the button', () => {
  const { elements, submission } = setup({ form: { viewUrl: '', picksEntry: 'entry.picks' } });
  submission.confirmList();
  assert.match(elements['#dlgInner'].innerHTML, /<button class="btn btn-primary" id="doSend" disabled>/);
  assert.match(elements['#voteError'].textContent, /尚未開放/);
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
