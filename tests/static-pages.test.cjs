const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const structuredData = html => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map(match => JSON.parse(match[1]));

test('static pages, sitemap and llms.txt are in sync with the data', () => {
  execFileSync(process.execPath, [path.join(root, 'scripts/build-static.mjs'), '--check'], { stdio: 'pipe' });
});

test('homepage event count and annual list match the active year', async () => {
  const { config: { year } } = await import('../assets/config.js');
  const { data } = await import('../data/events.js');
  const count = data[year].events.length;
  assert.ok(read('index.html').includes(`href="/events/${year}/">${year} 年度司法大事：${count} 件事件`));
  const list = read(`events/${year}/index.html`);
  assert.equal((list.match(/class="static-event-no"/g) || []).length, count);
  assert.equal(structuredData(list).find(item => item['@type'] === 'ItemList').numberOfItems, count);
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
    assert.match(html, /<meta name="robots" content="max-image-preview:large">/, url);
    assert.match(html, /<meta name="twitter:title" content="[^"]+">/, url);
    assert.match(html, /<meta name="twitter:description" content="[^"]+">/, url);
  }
});

test('homepage and event pages have connected structured data and specific social images', async () => {
  const homepageSchemas = structuredData(read('index.html'));
  assert.ok(homepageSchemas.some(schema => schema['@type'] === 'WebSite' && schema['@id'] === 'https://vote.jrf.org.tw/#website'));

  const { data } = await import('../data/events.js');
  for (const event of data[2026].events) {
    const code = String(event.code).padStart(2, '0');
    const url = `https://vote.jrf.org.tw/events/2026/${code}/`;
    const html = read(`events/2026/${code}/index.html`);
    const schemas = structuredData(html);
    const webpage = schemas.find(schema => schema['@type'] === 'WebPage');
    const article = schemas.find(schema => schema['@type'] === 'Article');

    assert.equal(webpage?.url, url, code);
    assert.equal(article?.mainEntityOfPage?.['@id'], `${url}#webpage`, code);
    assert.equal(article?.image, `https://vote.jrf.org.tw/${event.image}`, code);
    assert.ok(html.includes(`<meta property="og:image" content="https://vote.jrf.org.tw/${event.image}">`), code);
    assert.match(html, /<meta property="og:type" content="article">/, code);
  }
  assert.doesNotMatch(read('sitemap.xml'), /<lastmod>/);
});

test('the presumption-of-innocence notice appears on the annual list, not individual events', async () => {
  const { data } = await import('../data/events.js');
  assert.match(read('events/2026/index.html'), /被告依法推定無罪/);
  for (const event of data[2026].events) {
    const html = read(`events/2026/${event.code.padStart(2, '0')}/index.html`);
    assert.doesNotMatch(html, /被告依法推定無罪/, event.code);
    assert.ok(html.includes(event.title.replace(/&/g, '&amp;')), event.code);
  }
  for (const file of ['polls/index.html', 'polls/ccu/index.html', 'polls/judicial-yuan/index.html', 'polls/tadels/index.html', 'about/index.html']) {
    assert.doesNotMatch(read(file), /data-go=/, file);
  }
});

test('no tracking parameters are left in outbound links', () => {
  for (const file of ['data/events.js', 'events/2026/index.html']) assert.doesNotMatch(read(file), /utm_source=/, file);
});

test('legacy year routes are removed while canonical event routes remain', async () => {
  const { data } = await import('../data/events.js');
  const sitemap = read('sitemap.xml');
  const index = read('events/2026/index.html');
  assert.equal(fs.existsSync(path.join(root, '2026')), false);
  assert.ok(sitemap.includes('<loc>https://vote.jrf.org.tw/events/2026/</loc>'));
  for (const event of data[2026].events) {
    const code = event.code.padStart(2, '0');
    assert.equal(fs.existsSync(path.join(root, '2026', 'events', code)), false);
    assert.ok(sitemap.includes(`<loc>https://vote.jrf.org.tw/events/2026/${code}/</loc>`));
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

test('survey pages share the polls directory while retaining their interactive chart IDs', () => {
  for (const slug of ['ccu', 'judicial-yuan', 'tadels']) {
    const url = `/polls/${slug}/`;
    const html = read(`polls/${slug}/index.html`);
    for (const file of ['index.html', 'polls/index.html']) {
      assert.ok(read(file).includes(`href="${url}"`), file + url);
    }
    assert.ok(html.includes(`data-survey="${slug}-survey"`));
    assert.equal(structuredData(html).find(item => item['@type'] === 'Dataset').url, 'https://vote.jrf.org.tw' + url);
    for (const file of ['sitemap.xml', 'llms.txt']) {
      assert.ok(read(file).includes(url));
      assert.ok(!read(file).includes(`/${slug}-survey/`));
    }
  }
});
