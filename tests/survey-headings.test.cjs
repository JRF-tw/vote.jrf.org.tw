const { before, test } = require('node:test');
const assert = require('node:assert/strict');

const { setBrowserGlobals } = require('./browser-globals.cjs');
let reading, createSite, config, records, ccuData;
before(async () => {
  [reading, { createSite }, { config }, records, { surveyData: ccuData }] = await Promise.all([
    import('../assets/site/reading.js'), import('../assets/site/navigation.js'),
    import('../assets/config.js'), import('../data/events.js'), import('../data/ccu-survey.js')
  ]);
});

const surveys = [
  ['judicial-yuan-survey','一般民眾對司法認知調查','司法院｜2016–2025年'],
  ['tadels-survey','臺灣法律與社會變遷調查','臺灣法實證研究資料庫｜2009–2024年'],
  ['ccu-survey','臺灣民眾對司法與犯罪防制滿意度調查','國立中正大學犯罪研究中心及犯罪防治學系｜2018–2025年']
];

test('all three survey pages use exactly the requested title and organization/year subtitle', () => {
  for (const [route,title,subtitle] of surveys) {
    const html = reading.surveys[route].page.render();
    assert.equal(html.match(/<h1 class="page-title ccu-title">(.*?)<\/h1>/)[1],title,route);
    assert.equal(html.match(/<p class="page-sub">(.*?)<\/p>/)[1],subtitle,route);
    assert.equal((html.match(/<h1\b/g)||[]).length,1);
  }
});

test('directory cards and browser tab titles use the same survey names', () => {
  const main = { querySelectorAll: () => [] };
  const tray = { classList: { add() {} } };
  const document = {
    body: { dataset: {} }, querySelectorAll: () => [],
    querySelector: selector => ({ '#main': main, '#dlg': {}, '#tray': tray })[selector]
  };
  setBrowserGlobals({
    document, window: { scrollTo() {} }, localStorage: { getItem: () => null },
    location: { hash: '' }
  });
  const { go } = createSite({ ...records, config });
  go('polls', {}, true);
  const directory = main.innerHTML;
  for (const [route,title,subtitle] of surveys) {
    const card = directory.match(new RegExp('<a class="poll-directory-card" href="#' + route + '"[\\s\\S]*?</a>'))[0];
    assert.equal(card.match(/<h3>(.*?)<\/h3>/)[1],title,route);
    assert.equal(card.match(/<span class="poll-directory-meta">(.*?)<\/span>/)[1],subtitle,route);
    assert.ok(card.indexOf('<h3>') < card.indexOf('class="poll-directory-meta"'));
    go(route, {}, true);
    assert.equal(document.title, title + '｜' + config.year + ' 年度司法大事紀｜民間司改會');
  }
});

test('directory previews show the requested indicator without detail controls or hover points', () => {
  const expected = [
    ['judicial-yuan-survey','整體來說，您信任「法官」嗎？','59.8','信任'],
    ['tadels-survey','整體來說，請問您對台灣的法院滿不滿意？','33.8','滿意'],
    ['ccu-survey','法官公平公正審理刑事案件的正面評價',String(ccuData.rows.at(-1).judgeFairness),'肯定']
  ];
  const directory = reading.pollsMarkup();
  for (const [page,title,percentage,label] of expected) {
    const preview = reading.surveys[page].page.preview();
    assert.ok(directory.includes(preview));
    assert.ok(preview.includes('<h2>' + title + '</h2>'));
    assert.ok(preview.includes(percentage + '<span>%</span>'));
    assert.ok(preview.includes('class="survey-value-label">' + label + '</span>'));
    assert.doesNotMatch(preview,/survey-point|survey-tooltip|survey-source-button|survey-note-list|<button/);
  }
  assert.match(directory, /<h1 class="page-title">司法民調觀測站<\/h1>/);
});
