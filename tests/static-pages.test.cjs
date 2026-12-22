const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('static pages, sitemap and llms.txt are in sync with the data', () => {
  execFileSync(process.execPath, [path.join(root, 'scripts/build-static.mjs'), '--check'], { stdio: 'pipe' });
});

test('every sitemap URL has a page with its own canonical, title and description', () => {
  const urls = [...read('sitemap.xml').matchAll(/<loc>https:\/\/vote\.jrf\.org\.tw(\/[^<]*)<\/loc>/g)].map(m => m[1]);
  assert.ok(urls.length > 30);
  const titles = new Set();
  for (const url of urls) {
    const html = read(url === '/' ? 'index.html' : url.slice(1) + 'index.html');
    assert.ok(html.includes(`<link rel="canonical" href="https://vote.jrf.org.tw${url}">`), url);
    const title = html.match(/<title>([^<]+)<\/title>/)[1];
    assert.ok(!titles.has(title), `duplicate title ${title}`);
    titles.add(title);
    assert.match(html, /<meta name="description" content="[^"]{20,}">/, url);
  }
});

test('the presumption-of-innocence notice appears on the annual list, not individual events', async () => {
  const { data } = await import('../data/events.js');
  assert.match(read('events/2026/index.html'), /被告依法推定無罪/);
  for (const event of data[2026].events) {
    const html = read(`events/2026/${event.code.padStart(2, '0')}/index.html`);
    assert.doesNotMatch(html, /被告依法推定無罪/, event.code);
    assert.ok(html.includes(event.title.replace(/&/g, '&amp;')), event.code);
  }
  for (const file of ['polls/index.html', 'ccu-survey/index.html', 'about/index.html']) {
    assert.doesNotMatch(read(file), /data-go=/, file);
  }
});

test('no tracking parameters are left in outbound links', () => {
  for (const file of ['data/events.js', 'events/2026/index.html']) assert.doesNotMatch(read(file), /utm_source=/, file);
});

test('legacy event URLs serve the full page without an intermediate redirect', async () => {
  const { data } = await import('../data/events.js');
  const sitemap = read('sitemap.xml');
  const index = read('events/2026/index.html');
  const checkLegacyPage = (from, to) => {
    const legacy = read(from + 'index.html');
    assert.doesNotMatch(legacy, /http-equiv="refresh"/i);
    assert.ok(legacy.includes(`history.replaceState(history.state, "", "/${to}" + location.search + location.hash)`));
    assert.equal(legacy.split('<body')[1], read(to + 'index.html').split('<body')[1]);
    assert.ok(sitemap.includes(`<loc>https://vote.jrf.org.tw/${to}</loc>`));
    assert.ok(!sitemap.includes(`<loc>https://vote.jrf.org.tw/${from}</loc>`));
  };
  checkLegacyPage('2026/', 'events/2026/');
  for (const event of data[2026].events) {
    const code = event.code.padStart(2, '0');
    checkLegacyPage(`2026/events/${code}/`, `events/2026/${code}/`);
    assert.ok(index.includes(`href="/events/2026/${code}/"><span class="static-event-no">${code}</span>`));
  }
});

test('event archive links each available year to its full list, newest first', async () => {
  const { data } = await import('../data/events.js');
  const archive = read('events/index.html');
  const years = Object.keys(data).filter(year => data[year].events?.length).sort((a, b) => b - a);
  assert.deepEqual([...archive.matchAll(/<h2><a href="\/events\/(\d{4})\/"/g)].map(m => m[1]), years);
  for (const year of years) {
    assert.ok(archive.includes(`href="/events/${year}/">查看全部 ${data[year].events.length} 件事件`));
    assert.ok(read(`events/${year}/index.html`).includes('<a href="/events/">歷年司法大事</a>'));
  }
});
