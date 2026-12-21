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

test('event pages carry the presumption-of-innocence notice and no hash-only internal links', async () => {
  const { data } = await import('../data/events.js');
  for (const event of data[2026].events) {
    const html = read(`2026/events/${event.code.padStart(2, '0')}/index.html`);
    assert.match(html, /被告依法推定無罪/, event.code);
    assert.ok(html.includes(event.title.replace(/&/g, '&amp;')), event.code);
  }
  for (const file of ['polls/index.html', 'ccu-survey/index.html', 'about/index.html']) {
    assert.doesNotMatch(read(file), /data-go=/, file);
  }
});

test('no tracking parameters are left in outbound links', () => {
  for (const file of ['data/events.js', '2026/index.html']) assert.doesNotMatch(read(file), /utm_source=/, file);
});
