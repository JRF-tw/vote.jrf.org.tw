const { before, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { setBrowserGlobals } = require('./browser-globals.cjs');
const root = path.join(__dirname, '..');
let createSite, createTimelineImages, configuration, records, topics, exhibitMarkup, firstKeyOf, monthLabelOf;
before(async () => {
  [{ createSite }, { createTimelineImages }, { config: configuration }, records, topics, { markup: exhibitMarkup }, { firstKey: firstKeyOf, monthLabel: monthLabelOf }] = await Promise.all([
    import('../assets/site/navigation.js'), import('../assets/site/review.js'),
    import('../assets/config.js'), import('../data/events.js'), import('../assets/event-topics.js'),
    import('../assets/exhibition.js'), import('../assets/site/event-dates.js')
  ]);
});
const escape = text => String(text).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]));
const primaryNews = event => event.news.some(news => news.key) ? event.news.filter(news => news.key) : event.news.slice(0, 1);
const firstDate = event => primaryNews(event).map(news => news.date).sort()[0];
const articles = html => [...html.matchAll(/<article class="ev [\s\S]*?<\/article>/g)].map(match => match[0]);
const codeOf = html => html.match(/data-pick="([^"]+)"/)[1];

function setup(storage = {}, options = {}) {
  const elements = new Map();
  const clickListeners = [];
  let timelineButtons = [];
  const document = { cookie: options.cookie || "", querySelectorAll: selector => {
    if (selector === '#dlgInner .d-pic img.pic') return options.dialogImages || [];
    const match = selector.match(/^#timeline \.ev-pick\[data-pick="([^"]+)"\]$/);
    return match ? timelineButtons.filter(button => button.dataset.pick === match[1]) : [];
  },
  addEventListener(type, listener) { if (type === 'click') clickListeners.push(listener); },
  body: { dataset: {}, insertAdjacentHTML() {} }, activeElement: null };
  const element = id => {
    if (!elements.has(id)) elements.set(id, {
      _html: '', writes: 0, children: [],
      get innerHTML() { return this._html; },
      set innerHTML(html) {
        this._html = html;
        this.writes++;
        if (id !== '#timeline') return;
        timelineButtons = articles(html).map(cardHTML => {
          const classes = new Set(cardHTML.match(/class="([^"]+)"/)[1].split(/\s+/));
          const card = { classList: {
            toggle(name, on) { if (on) classes.add(name); else classes.delete(name); },
            contains: name => classes.has(name)
          } };
          const buttonHTML = cardHTML.slice(cardHTML.indexOf('<button class="ev-pick"'));
          const label = { textContent: buttonHTML.match(/class="pick-label">([^<]*)/)[1] };
          const attributes = { 'aria-pressed': buttonHTML.match(/aria-pressed="([^"]+)"/)[1] };
          return { dataset: { pick: codeOf(cardHTML) }, attributes,
            closest: () => card, querySelector: () => label,
            setAttribute(name, value) { attributes[name] = value; },
            focus() { document.activeElement = this; }
          };
        });
      },
      className: '', open: false, clientWidth: 100, offsetWidth: 100, scrollLeft: 0,
      style: { setProperty(name, value) { this[name] = value; } },
      getBoundingClientRect() { return { left: 0 }; },
      setAttribute(name, value) { this[name] = value; },
      classList: { add() {}, remove() {}, toggle() {} },
      querySelectorAll: () => [], addEventListener() {}, showModal() { this.open = true; }, close() { this.open = false; }
    });
    return elements.get(id);
  };
  document.querySelector = element;
  const scrolls = [];
  setBrowserGlobals({
    window: { scrollY: 200, scrollTo(...args) { scrolls.push(args); }, addEventListener() {} },
    document,
    localStorage: { getItem: key => storage[key] ?? null, setItem(key, value) { storage[key] = value; } },
    location: { pathname: '/', search: '', hash: options.hash || '' }, history: { pushState() {} },
    setTimeout: () => 0, clearTimeout: () => {}, requestAnimationFrame: callback => callback(),
    getComputedStyle: () => ({ gap: '8px', getPropertyValue: () => '' })
  });
  const config = { ...configuration, devPreview: false };
  assert.ok(Number.isFinite(Date.parse(config.deadline)), 'configured deadline must be valid');
  const data = { ...records.data };
  const yearData = { ...data[config.year], status: 'open', final: null };
  data[config.year] = yearData;
  let tags = records.tags;
  if (options.fixtures) {
    const base = JSON.parse(JSON.stringify(yearData.events[0]));
    const year = config.year;
    yearData.events = [
      { ...base, code: '1', title: '事件「一」 & <原標題>', summary: '摘要 & <內容>', full: '回顧第一段\n回顧第二段',
        image: config.logo, imageRatio: 'original', imageSource: ['來源 & <名稱>', ''],
        news: [
          { date: `${year}/01/02`, title: '最初新聞', media: '媒體', url: '', key: true },
          { date: `${year}/09/30`, title: '第二則 & <新聞>', media: '來源 & <媒體>', url: 'https://example.com/second', key: true },
          { date: `${year}/10/01`, title: '第三則新聞', media: '媒體', url: '', key: true }
        ] },
      { ...base, code: '2', title: '沒有圖片與詳細版的事件', summary: '以摘要作為回顧', full: '', image: '', imageSource: null,
        news: [{ date: `${year}/02/03`, title: '未指定重點時採第一則新聞', media: '媒體', url: '' }] }
    ];
    tags = [...new Set(yearData.events.flatMap(event => event.tags))];
  }
  if (options.published) {
    Object.assign(yearData, { status: 'closed', ...options.published });
  }
  const now = () => Date.parse(config.deadline) + (options.afterDeadline ? 1 : -60000);
  const app = createSite({ config, data, tags, media: records.media, now });
  const test = {
    go: app.go, openDetail: app.openDetail, togglePick: app.togglePick,
    personaOf: app.catalog.personaOf, toggleTagList: app.review.toggleTagList, toggleFilter: app.review.toggleFilter,
    trayLayout: app.tray.layout, renderTray: app.tray.render, st: app.ballot.state
  };
  return { JRF_CONFIG: config, JRF_TAGS: tags, JRF_EVENT_TOPICS: topics, test, element, document, scrolls, events: yearData.events,
    start: app.start,
    click(selector, target = {}) {
      const event = { target: { closest: query => query === selector ? target : null } };
      clickListeners.forEach(listener => listener(event));
    },
    buttonsFor: code => timelineButtons.filter(button => button.dataset.pick === code) };
}

function assertDate(value) {
  assert.match(value, /^\d{4}\/\d{2}\/\d{2}$/);
  const [year, month, day] = value.split('/').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  assert.deepEqual([date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()], [year, month, day]);
}

test('active-year events have valid unique codes, used tags, local images and news dates', () => {
  const { events, JRF_TAGS, JRF_EVENT_TOPICS } = setup();
  assert.ok(events.length > 0);
  assert.deepEqual(Array.from(events, event => event.code), Array.from({ length: events.length }, (_, i) => String(i + 1)));
  const used = [...new Set(events.flatMap(event => event.tags))].sort();
  assert.deepEqual([...JRF_TAGS].sort(), used);
  const covered = JRF_EVENT_TOPICS.groups.flatMap(group => group.tags);
  assert.equal(new Set(covered).size, covered.length, 'each tag belongs to one persona group');
  assert.deepEqual([...covered].sort(), used);
  for (const event of events) {
    assert.ok(event.title.trim() && event.summary.trim());
    assert.ok(event.tags.length > 0);
    assert.equal(new Set(event.tags).size, event.tags.length);
    if (event.image) {
      const image = fs.readFileSync(path.join(root, event.image));
      assert.equal(image.readUInt32BE(16), event.imageWidth, `${event.image} width`);
      assert.equal(image.readUInt32BE(20), event.imageHeight, `${event.image} height`);
    }
    if (event.imageThumbnail) assert.ok(fs.existsSync(path.join(root, event.imageThumbnail)), `${event.imageThumbnail} thumbnail`);
    assert.ok(event.news.length > 0);
    for (const news of event.news) {
      assertDate(news.date);
      assert.ok(news.title.trim() && news.media.trim());
      if (news.url) assert.ok(['https:', 'http:'].includes(new URL(news.url).protocol));
    }
  }
  const chronological = [...events].sort((a, b) => firstDate(a).localeCompare(firstDate(b)) || Number(a.code) - Number(b.code));
  assert.deepEqual(chronological.map(event => event.code), Array.from(events, event => event.code));
});

test('ballot versions isolate old votes and preserve this round’s duplicate-vote protection', () => {
  const baseline = setup({}, { fixtures: true });
  const [first, second] = baseline.events;
  assert.ok(second, 'selection tests require at least two events');
  const { year, ballotVersion } = baseline.JRF_CONFIG;
  const previousVote = JSON.stringify({ picks: [first.code], sent: true, at: 1 });
  const legacyKey = `jrf-review-${year}`, oldVersionKey = `${legacyKey}-launch-1`;
  const storage = { [legacyKey]: previousVote, [oldVersionKey]: previousVote };
  const fresh = setup(storage, { fixtures: true, cookie: `${oldVersionKey}-sent=1` });
  assert.equal(fresh.test.st.sent, false);
  assert.equal(fresh.test.st.picks.length, 0);
  fresh.test.togglePick(second.code);
  const key = `${legacyKey}-${ballotVersion || 'launch-1'}`;
  assert.deepEqual(JSON.parse(storage[key]).picks, [second.code]);
  assert.equal(storage[legacyKey], previousVote);
  assert.equal(storage[oldVersionKey], previousVote);
  const cookieOnly = setup({}, { fixtures: true, cookie: `${key}-sent=1` });
  assert.equal(cookieOnly.test.st.sent, true);
  storage[key] = previousVote;
  const sent = setup(storage, { fixtures: true });
  sent.test.togglePick(second.code);
  assert.deepEqual(Array.from(sent.test.st.picks), [first.code]);
});

test('selection is blocked after the configured deadline', () => {
  const { test: app, events } = setup({}, { afterDeadline: true });
  app.togglePick(events[0].code);
  assert.equal(app.st.picks.length, 0);
});

test('each tag filters all matching events and the complete timeline follows primary dates', () => {
  const { test: app, element, JRF_TAGS, events } = setup();
  for (const tag of JRF_TAGS) {
    app.go('review', { tag });
    const codes = articles(element('#timeline').innerHTML).map(codeOf);
    assert.deepEqual([...new Set(codes)].sort(), Array.from(events.filter(event => event.tags.includes(tag)), event => event.code).sort(), tag);
  }
  app.go('review');
  const html = element('#timeline').innerHTML;
  const codes = articles(html).map(codeOf);
  assert.deepEqual([...new Set(codes)], Array.from(events, event => event.code));
  const dates = [...html.matchAll(/<(?:span|time[^>]*)>(\d{4})年(\d+)月(\d+)日<\/(?:span|time)>/g)]
    .map(match => `${match[1]}/${match[2].padStart(2, '0')}/${match[3].padStart(2, '0')}`);
  const expected = events.flatMap(event => primaryNews(event).map(news => news.date)).sort();
  assert.deepEqual(dates, Array.from(expected));
});

test('selection updates all occurrences in place without rebuilding cards, filters or losing focus', () => {
  const { test: app, element, document, buttonsFor } = setup({}, { fixtures: true });
  app.go('review');
  const cards = articles(element('#timeline').innerHTML);
  assert.deepEqual(cards.map(codeOf), ['1', '2', '1', '1']);
  const buttons = buttonsFor('1'), other = buttonsFor('2')[0];
  const timelineWrites = element('#timeline').writes, filterWrites = element('#filters').writes;
  buttons[1].focus();
  app.togglePick('1');
  assert.deepEqual(Array.from(app.st.picks), ['1']);
  for (const button of buttons) {
    assert.equal(button.attributes['aria-pressed'], 'true');
    assert.ok(button.attributes['aria-label'].startsWith('取消圈選：'));
    assert.equal(button.querySelector('.pick-label').textContent, '已圈');
    assert.ok(button.closest('.ev').classList.contains('picked'));
  }
  assert.equal(document.activeElement, buttons[1]);
  assert.equal(element('#timeline').writes, timelineWrites);
  assert.equal(element('#filters').writes, filterWrites);
  assert.equal(buttonsFor('1')[1], buttons[1]);
  assert.equal(other.attributes['aria-pressed'], 'false');
  app.togglePick('1');
  assert.equal(app.st.picks.length, 0);
  for (const button of buttons) {
    assert.equal(button.attributes['aria-pressed'], 'false');
    assert.equal(button.querySelector('.pick-label').textContent, '圈選');
    assert.ok(!button.closest('.ev').classList.contains('picked'));
  }
  assert.equal(document.activeElement, buttons[1]);
  assert.equal(element('#timeline').writes, timelineWrites);
  assert.equal(element('#filters').writes, filterWrites);
});

test('details render current titles, full paragraphs and primary-news emphasis without the old badge', () => {
  const { test: app, element, events } = setup();
  for (const event of events) {
    app.openDetail(event.code);
    const html = element('#dlgInner').innerHTML;
    if (event.image) {
      assert.ok(html.includes(`width="${event.imageWidth}" height="${event.imageHeight}"`));
      assert.ok(html.includes(`aspect-ratio:auto ${event.imageWidth}/${event.imageHeight}`));
      assert.ok(html.includes('loading="eager"'));
    }
    assert.ok(html.includes(escape(event.title)));
    for (const paragraph of (event.full || event.summary).split(/\n+/).filter(text => text.trim())) {
      const text = paragraph.trim();
      assert.ok(html.includes(event.fullHeadings?.includes(text)
        ? `<h4 class="event-subheading">${escape(text)}</h4>`
        : `<p>${escape(text)}</p>`));
    }
    assert.match(html, /<h3 class="d-sec">相關事件時間軸<\/h3>/);
    assert.ok(!html.includes('keytag'));
    const dates = [...new Set(event.news.map(n => n.date.replaceAll('/', '-')))].sort();
    assert.deepEqual([...html.matchAll(/<time class="when" datetime="([^"]+)"/g)].map(m => m[1]), dates);
    assert.equal((html.match(/<li class="tl-day/g) || []).length, dates.length);
    assert.equal((html.match(/<span class="h">/g) || []).length, event.news.length);
    assert.equal((html.match(/<li class="key">/g) || []).length, event.news.filter(news => news.key).length);
    assert.equal((html.match(/class="tag /g) || []).length, event.tags.length);
  }
});

test('timeline thumbnails keep CSS sizing while detail images reserve their dimensions', () => {
  const { test: app, element, events } = setup();
  app.go('review');
  const images = [...element('#timeline').innerHTML.matchAll(/<img\b[^>]*>/g)];
  assert.ok(images.length > 0);
  for (const [image] of images) {
    assert.doesNotMatch(image, /\s(?:width|height|style)=/);
    assert.match(image, /loading="lazy"/);
  }
  const event = events.find(event => event.image);
  app.openDetail(event.code);
  assert.ok(element('#dlgInner').innerHTML.includes(`width="${event.imageWidth}" height="${event.imageHeight}"`));
});

test('numbered vote buttons share ballot state and emit one change per toggle', () => {
  const { start, click, test: app, element, document } = setup({}, { hash: '#review' });
  const changes = [];
  document.dispatchEvent = event => changes.push([event.type, event.detail]);
  start();
  app.openDetail('1');
  assert.match(element('#dlgInner').innerHTML, /class="vote-btn vote-btn--lg"\s+data-event-id="01" data-pick="1" aria-pressed="false"/);
  click('[data-pick]', { dataset: { pick: '1' } });
  assert.equal(window.VoteBtn.isSelected('01'), true);
  app.openDetail('1');
  assert.match(element('#dlgInner').innerHTML, /data-pick="1" aria-pressed="true"/);
  assert.match(element('#dlgInner').innerHTML, /class="vote-btn__label--on">點此取消/);
  window.VoteBtn.set('01', true);
  window.VoteBtn.set('01', false);
  assert.deepEqual(app.st.picks, []);
  assert.deepEqual(changes, [true, false].map(selected => ['vote:change', { id: '01', selected }]));
});

test('desktop submit opens the voting form without leaving the gallery', () => {
  const { start, click, test: app, element } = setup({}, { hash: '#review' });
  app.togglePick('1');
  start();
  click('[data-exhibit-submit]');
  const html = element('#dlgInner').innerHTML;
  assert.match(html, /<h2>送出投票<\/h2>/);
  assert.match(html, /id="voterEmail"/);
  assert.match(html, /id="doSend" disabled>送出投票/);
  assert.doesNotMatch(html, /id="folderLeave"/);
  assert.equal(app.st.sent, false);
});

test('the folder button opens a saved pick with its exhibition thumbnail', () => {
  const { start, click, test: app, element, events } = setup({}, { hash: '#review' });
  const event = events.find(event => /^images\/\d+\/\d+\.png$/.test(event.image));
  app.togglePick(event.code);
  start();
  click('[data-exhibit-submit]');

  const thumbnailPath = event.image.replace(/(\d+)(\.png)$/, 'thumbs/$1.jpg');
  const folder = element('#dlgInner').innerHTML;
  assert.equal(element('#dlg').open, true);
  assert.ok(folder.includes(`src="${thumbnailPath}"`));
  assert.ok(folder.includes(`data-folder-remove="${event.code}"`));
});

test('saved picks use an event-specific thumbnail when supplied', () => {
  const { start, click, test: app, element, events } = setup({}, { hash: '#review' });
  const event = events.find(event => event.imageThumbnail);
  app.togglePick(event.code);
  start();
  click('[data-exhibit-submit]');

  assert.ok(element('#dlgInner').innerHTML.includes(`src="${event.imageThumbnail}"`));
});

test('dialog image credits wait for image decoding and ignore replaced images', async () => {
  let resolveDecode;
  const classes = new Set();
  const img = { isConnected: true, naturalWidth: 640,
    decode: () => new Promise(resolve => { resolveDecode = resolve; }),
    closest: () => ({ classList: { add: name => classes.add(name) } }) };
  const { test: app } = setup({}, { dialogImages: [img] });
  app.openDetail('1');
  assert.equal(classes.has('image-ready'), false);
  resolveDecode();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(classes.has('image-ready'), true);
  classes.clear();
  app.openDetail('2');
  img.isConnected = false;
  resolveDecode();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(classes.has('image-ready'), false);
});

test('missing news URLs, image credits, images and full reviews use supported fallbacks', () => {
  const { test: app, element, events } = setup({}, { fixtures: true });
  app.openDetail('1');
  let html = element('#dlgInner').innerHTML;
  assert.ok(html.includes(escape(events[0].title)));
  assert.ok(!html.includes('<原標題>'));
  assert.ok(html.includes(`<span class="source-tag">圖片來源：${escape(events[0].imageSource[0])}</span>`));
  assert.equal((html.match(/class="nolink"/g) || []).length, 2);
  assert.ok(!html.includes('href=""') && !html.includes('google.com/search'));
  app.openDetail('2');
  html = element('#dlgInner').innerHTML;
  assert.ok(!html.includes('class="d-pic"'));
  assert.ok(html.includes('<p>以摘要作為回顧</p>'));
});

test('review tray accepts every pick and enables submission only for one through seven', () => {
  const { test: app, element, events } = setup();
  element('#traySlots').clientWidth = 208;
  app.go('review');
  const normal = app.trayLayout();
  assert.equal(normal.columns, 4);
  assert.equal(normal.size, 42);
  assert.equal(element('#submitBtn').disabled, true);
  app.togglePick(events[0].code);
  assert.equal(element('#submitBtn').disabled, false);
  for (const event of events.slice(1, 7)) app.togglePick(event.code);
  assert.equal(element('#submitBtn').disabled, false);
  app.togglePick(events[7].code);
  assert.equal(element('#submitBtn').disabled, true);
  for (const event of events.slice(8)) app.togglePick(event.code);
  const compact = app.trayLayout();
  assert.equal(compact.size, 32);
  assert.equal(compact.columns, 5);
  assert.equal(compact.scrollable, true);
  assert.equal(app.st.picks.length, events.length);
  assert.equal((element('#traySlots').innerHTML.match(/data-unpick=/g) || []).length, events.length);
  assert.ok(element('#trayText').innerHTML.includes(`請取消 <span class="tray-number">${events.length - 7}</span> 件再送出`));
  element('#traySlots').clientWidth = 100;
  app.renderTray();
  assert.equal(app.st.picks.length, events.length);
  assert.equal(app.trayLayout().columns, 2);
  assert.equal(app.trayLayout().size, 32);
  for (const event of events.slice(7)) app.togglePick(event.code);
  assert.equal(app.st.picks.length, 7);
  assert.equal(element('#submitBtn').disabled, false);
});

test('updated topic membership gives filters and event tags matching color families', () => {
  const { JRF_EVENT_TOPICS: topics, test: app, element } = setup();
  const expected = {
    '羈押與防逃': '重大事件與刑事政策',
    '偵查不公開': '重大事件與刑事政策',
    '冤案救援': '重大事件與刑事政策',
    '新興科技': '司法制度與資源',
    '審判獨立': '憲政與民主'
  };
  assert.ok(topics.groups.every(group => group.tags.length > 0));
  app.go('review');
  for (const [tag, topic] of Object.entries(expected)) {
    const index = topics.groupOf(tag);
    assert.equal(topics.groups[index].topic, topic);
    app.toggleFilter(tag);
    assert.ok(element('#filters').innerHTML.includes(`class="chip t-tone-${index}" aria-pressed="true" data-f="${tag}"`));
    assert.ok(element('#timeline').innerHTML.includes(`class="tag tag-filter t-tone-${index}" data-f="${tag}" aria-pressed="true"`));
  }
});

test('one pick and pairs without a unique shared-tag group get the focused persona', () => {
  const { test: app, events } = setup();
  assert.equal(app.personaOf([]), null);
  for (const event of events) assert.equal(app.personaOf([event.code]).name, '重點關注者');
  for (const picks of [['3'], ['1', '3'], ['5', '26'], ['6', '17']]) {
    const persona = app.personaOf(picks);
    assert.equal(persona.name, '重點關注者');
    assert.equal(persona.text, '你選擇關注最有感的司法事件，期待重要的問題被看見與回應。');
    const total = persona.topics.reduce((sum, topic) => sum + topic.score, 0);
    assert.ok(Math.abs(total - picks.length) < 1e-9);
  }
});

test('two picks with shared tags for one group get that persona regardless of pick order', () => {
  const { test: app } = setup();
  for (const picks of [['1', '5'], ['1', '21'], ['5', '1']]) {
    const persona = app.personaOf(picks);
    assert.equal(persona.name, '憲政觀察者');
    assert.equal(persona.text, '你關心憲法法庭、司法獨立、權力分立與民主制度如何運作。');
    assert.deepEqual(persona.topics, [{ topic: '憲政與民主', score: 2 }]);
  }
});

test('with three or more picks, personas weight events equally and resolve ties independently of pick order', () => {
  const { JRF_EVENT_TOPICS: topics } = setup();
  const [first, second] = topics.groups.filter(group => group.tags.length);
  const persona = topics.personaOf;
  const multi = { tags: [first.tags[0], first.tags[0], second.tags[0]] };
  const firstOnly = { tags: [first.tags[0]] };
  const secondOnly = { tags: [second.tags[0]] };
  const tie = [multi, firstOnly, secondOnly];
  assert.equal(persona(tie).name, '多元關注者');
  assert.equal(persona([...tie].reverse()).name, '多元關注者');
  assert.deepEqual(persona(tie).topics.map(topic => topic.score), [1.5, 1.5]);
  const choices = [multi, secondOnly, secondOnly];
  assert.equal(persona(choices).name, second.name);
  assert.equal(persona([...choices].reverse()).name, second.name);
});

test('topic filters sort by event count, counting repeated timeline appearances only once', () => {
  const { test: app, element, JRF_TAGS, events } = setup();
  const counts = tag => events.filter(event => event.tags.includes(tag)).length;
  const expected = [...JRF_TAGS].sort((a, b) => counts(b) - counts(a));
  const filterTags = () => [...element('#filters').innerHTML.matchAll(/data-f="([^"]+)"/g)].map(match => match[1]);
  app.go('review');
  assert.deepEqual(filterTags(), ['全部', ...expected]);
  app.toggleTagList('filters');
  app.toggleFilter(expected.at(-1));
  assert.deepEqual(filterTags(), ['全部', ...expected]);
  for (const tag of expected) {
    assert.ok(element('#filters').innerHTML.includes(`data-f="${tag}">${tag}<span class="n">${counts(tag)}</span>`));
  }
});

test('tag lists start collapsed and keep the selected tag visible after collapse', () => {
  const { test: app, element, JRF_TAGS } = setup();
  app.go('review');
  assert.match(element('#main').innerHTML, /class="filters tag-options"/);
  assert.match(element('#main').innerHTML, /aria-controls="filters" aria-expanded="false"/);
  app.toggleTagList('filters');
  assert.equal(element('[data-toggle-tags="filters"]')['aria-expanded'], 'true');
  app.go('review', { tag: JRF_TAGS.at(-1) });
  assert.match(element('#main').innerHTML, /class="filters tag-options expanded"/);
  app.toggleTagList('filters');
  assert.equal(element('[data-toggle-tags="filters"]')['aria-expanded'], 'false');
  const visible = [...element('#filters').innerHTML.matchAll(/data-f="([^"]+)"/g)].slice(0, 5).map(match => match[1]);
  assert.ok(visible.includes(JRF_TAGS.at(-1)));
});

test('results page uses the annual voting results label in its heading and browser title', () => {
  const { test: app, element, document, JRF_CONFIG } = setup();
  app.go('result');
  assert.ok(element('#main').innerHTML.includes(`${JRF_CONFIG.year} 年度票選結果`));
  assert.match(document.title, /^年度票選結果｜/);
});

test('published results reuse the same public order in the comparison and the complete ranking', () => {
  const published = { final: { voters: 30, votes: { 1: 10, 2: 20 } }, jrfTop: ['1', '2'] };
  const { test: app, events, element } = setup({}, { fixtures: true, published });
  app.go('result');

  const html = element('#main').innerHTML;
  const [first, second] = events.map(event => escape(event.title));
  const publicOrder = html.split('class="cmp-col public"')[1].split('</ol>')[0];
  const staffOrder = html.split('class="cmp-col jrf"')[1].split('</ol>')[0];
  const ranking = html.split('class="rank"')[1];
  assert.ok(publicOrder.indexOf(second) < publicOrder.indexOf(first));
  assert.ok(staffOrder.indexOf(first) < staffOrder.indexOf(second));
  assert.deepEqual([...ranking.matchAll(/data-open="(\d+)"/g)].map(match => match[1]), ['2', '1']);
});

test('event tags toggle the same filter as the toolbar without changing selected events', () => {
  const { test: app, element, JRF_TAGS, events } = setup();
  const tag = JRF_TAGS.find(value => events.some(event => !event.tags.includes(value)));
  assert.ok(tag, 'use a tag that filters a subset of the current events');
  app.go('review');
  app.togglePick(events[0].code);
  assert.ok(element('#timeline').innerHTML.includes(`data-f="${escape(tag)}" aria-pressed="false"`));
  app.toggleFilter(tag);
  const selected = element('#timeline').innerHTML;
  const expected = events.filter(event => event.tags.includes(tag)).map(event => event.code);
  assert.deepEqual([...new Set(articles(selected).map(codeOf))].sort(), Array.from(expected).sort());
  assert.ok(selected.includes(`data-f="${escape(tag)}" aria-pressed="true" aria-label="取消篩選：${escape(tag)}"`));
  assert.ok(element('#filters').innerHTML.includes(`aria-pressed="true" data-f="${tag}"`));
  app.toggleFilter(tag);
  assert.deepEqual([...new Set(articles(element('#timeline').innerHTML).map(codeOf))], Array.from(events, event => event.code));
  assert.ok(element('#timeline').innerHTML.includes(`data-f="${escape(tag)}" aria-pressed="false"`));
  assert.deepEqual(Array.from(app.st.picks), [events[0].code]);
});

test('card tag filtering keeps event 5 below the sticky header when enabling and clearing a filter', () => {
  const { test: app, element, scrolls, events } = setup();
  const event = events.find(event => event.code === '5');
  app.go('review');
  element('.topbar').getBoundingClientRect = () => ({ bottom: 96 });
  const selector = '#timeline [data-event-code="5"]';
  element(selector).getBoundingClientRect = () => ({ top: 500 });
  scrolls.length = 0;
  for (const expectedCount of [events.filter(item => item.tags.includes(event.tags[0])).length, events.length]) {
    app.toggleFilter(event.tags[0], '5');
    assert.equal(new Set(articles(element('#timeline').innerHTML).map(codeOf)).size, expectedCount);
    assert.ok(element('#timeline').innerHTML.includes('data-event-code="5"'));
    assert.equal(scrolls.at(-1)[0].top, 200 + 500 - 96 - 16);
    assert.equal(scrolls.at(-1)[0].behavior, 'instant');
  }
  assert.equal(scrolls.length, 2);
  app.toggleFilter(event.tags[0]);
  assert.equal(scrolls.length, 2, 'toolbar filtering does not anchor to an event');
});

test('topic news and month browsing share cards without a separate review button', () => {
  const { events, JRF_CONFIG, JRF_TAGS } = setup();
  const html = exhibitMarkup({
    events, tags: JRF_TAGS, year: JRF_CONFIG.year, announce: '公布日', pickRange: '1～7',
    esc: escape, firstKey: firstKeyOf, monthLabel: date => monthLabelOf(date, JRF_CONFIG.year),
    stamp: () => '<svg class="stamp-svg"></svg>', tagsHTML: () => '', tagClass: () => '', tagsOf: event => event.tags
  });
  assert.equal((html.match(/data-exhibit-submit/g) || []).length, 1);
  assert.ok(!html.includes('exhibit-topic-news-item'));
  assert.ok(!html.includes('exhibit-topic-news-summary'));
  assert.match(html, /<div class="exhibit-topic-cards" data-nosnippet>/);
  const sphere = html.slice(html.indexOf('id="exhibit-sphere"'), html.indexOf('id="exhibit-months"'));
  assert.deepEqual([...sphere.matchAll(/<img src="([^"]+)".*?loading="eager" decoding="async"/g)].map(match => match[1]),
    events.map(event => event.image));
  const months = html.slice(html.indexOf('id="exhibit-months"'), html.indexOf('id="exhibit-topics"'));
  assert.deepEqual([...months.matchAll(/class="vote-btn__circle">(\d+)/g)].map(match => match[1]),
    events.map((_, i) => String(i + 1).padStart(2, '0')));
  assert.ok(!months.includes('class="event-number"'));
  assert.equal((months.match(/class="exhibit-month-title" data-open=/g) || []).length, events.length);
  assert.ok(!html.includes('exhibit-month-review'));
  const totalPicks = JRF_TAGS.reduce((n, tag) => n + events.filter(event => event.tags.includes(tag)).length, 0);
  assert.equal((html.match(/data-pick="/g) || []).length, events.length + totalPicks);
  const markers = [...html.matchAll(/data-topic-section="([^"]+)"/g)];
  assert.equal(markers.length, JRF_TAGS.length);
  markers.forEach((marker, index) => {
    const tag = JRF_TAGS[index];
    const end = index + 1 < markers.length ? markers[index + 1].index : html.indexOf('class="exhibit-folder"');
    const section = html.slice(marker.index, end);
    const matching = events.filter(event => event.tags.includes(tag));
    assert.equal((section.match(/class="exhibit-month-item"/g) || []).length, matching.length, tag);
    assert.equal((section.match(/exhibit-month-photo-open/g) || []).length, matching.filter(event => event.image).length, tag);
    assert.deepEqual(
      [...section.matchAll(/data-pick="(\d+)"/g)].map(match => match[1]).sort((a, b) => a - b),
      matching.map(event => event.code).sort((a, b) => a - b), tag);
    assert.deepEqual(
      [...section.matchAll(/<h3>([^<]+)<\/h3>/g)].map(match => match[1]),
      [...new Set(matching.map(event => monthLabelOf(firstKeyOf(event), JRF_CONFIG.year)))], tag);
    for (const event of matching) {
      assert.ok(section.includes(`data-open="${event.code}"`), tag);
      assert.ok(!section.includes(escape(event.summary)), tag);
    }
  });
});

test('repeat cards show the current news headline and open their event without a separate review button or image credit', () => {
  const { test: app, element, events } = setup({}, { fixtures: true });
  app.go('review');
  const cards = articles(element('#timeline').innerHTML);
  assert.match(cards[0], /class="pic ratio-original"/);
  assert.match(cards[0], /<\/button><p class="pic-source"><span class="source-tag"/);
  const repeats = cards.filter(card => card.includes('class="ev repeat '));
  assert.equal(repeats.length, 2);
  for (const [index, card] of repeats.entries()) {
    const news = events[0].news[index + 1];
    assert.ok(card.includes(`<button class="repeat-news" data-open="1">${escape(news.title)}</button>`));
    assert.match(card, /<h3><time class="repeat-date"/);
    assert.ok(card.indexOf('class="repeat-date"') < card.indexOf('class="news-source"'));
    assert.ok(card.indexOf(`>${escape(news.media)}</span>`) < card.indexOf('class="repeat-news"'));
    assert.ok(card.includes(`<button class="repeat-review" data-open="1"><b>回看事件 1｜</b><span class="repeat-event-title">${escape(events[0].title)}</span>`));
    assert.ok(!/class="ev-code"|看完整回顧 →|class="btn btn-dark btn-small"|pic-source/.test(card));
    assert.match(card, /class="pic ratio-3-2"/);
  }
});

test('image height accounts for source/padding, updates on resize and keeps repeated pictures cropped', () => {
  let bodyHeight = 240, onResize, repeated = false;
  const img = { style: {}, clientWidth: 200, naturalWidth: 200, naturalHeight: 400, complete: true };
  const body = { getBoundingClientRect: () => ({ height: bodyHeight }) };
  const credit = { getBoundingClientRect: () => ({ height: 34 }) };
  const frame = { querySelector: selector => selector === 'img.pic' ? img : credit };
  const card = { classList: { contains: name => repeated && name === 'repeat' },
    querySelector: selector => selector === '.ev-body' ? body : selector === '.ev-image' ? frame : selector === '.pic-source' ? credit : img };
  setBrowserGlobals({
    document: { querySelectorAll: () => [card] },
    ResizeObserver: class { constructor(callback) { onResize = callback; } observe() {} disconnect() {} },
    getComputedStyle: node => node === frame ? { paddingTop: '20px', paddingBottom: '20px' }
      : node === credit ? { marginTop: '6px', marginBottom: '0px' } : { aspectRatio: 'auto' }
  });
  createTimelineImages().fit();
  assert.equal(img.style.maxHeight, '160px');
  assert.equal(img.style.objectFit, 'contain');
  bodyHeight = 280;
  onResize();
  assert.equal(img.style.maxHeight, '200px');
  img.naturalHeight = 100;
  onResize();
  assert.equal(img.style.objectFit, '');
  repeated = true;
  img.naturalHeight = 400;
  onResize();
  assert.equal(img.style.objectFit, 'cover');
});
