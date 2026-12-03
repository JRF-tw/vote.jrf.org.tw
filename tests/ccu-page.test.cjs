const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

function setup() {
  const context = {window:{}};
  context.window = context;
  vm.createContext(context);
  for (const file of ['data/ccu-survey.js','assets/survey-charts.js','assets/ccu-survey.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
  }
  return {context,data:context.JRF_CCU_SURVEY,html:context.JRF_CCU_PAGE.render()};
}
const hash = text => crypto.createHash('sha256').update(text).digest('hex');

test('CCU introduction follows the judicial survey’s four headings, with sources before charts', () => {
  const {html} = setup();
  const intro = html.split('</section>')[0];
  assert.deepEqual([...intro.matchAll(/<h2(?: id="[^"]+")?>(.*?)<\/h2>/g)].map(match => match[1]),[
    '關於這項調查','調查方法','調查內容','資料來源'
  ]);
  assert.ok(html.indexOf('id="ccu-sources"') < html.indexOf('<article'));
  assert.equal((html.match(/id="ccu-sources"/g)||[]).length,1);
  assert.ok(intro.includes('6項調查結果'));
  assert.doesNotMatch(html,/data-ccu-jump|資料來源 ↓/);
});

test('collapsed method history uses the existing eight annual dates and sample sizes', () => {
  const {html,data} = setup();
  const history = html.match(/<details class="ccu-method-history">[\s\S]*?<\/details>/)[0];
  assert.doesNotMatch(history,/<details[^>]*\bopen\b/);
  assert.ok(history.includes('class="ccu-table-scroll ccu-methods"'));
  assert.equal((history.match(/<th scope="row">/g)||[]).length,8);
  const formattedDates = [
    '2019年1月23日至1月25日',
    '2020年1月30日至1月31日、2月5日至2月6日',
    '2021年1月11日至1月12日',
    '2022年1月25日至1月27日',
    '2023年1月13日至1月16日',
    '2024年1月7日至1月12日',
    '2025年1月19日至1月20日',
    '2026年1月13日至1月14日'
  ];
  for (const [index, report] of data.reports.entries()) {
    assert.ok(history.includes(`<th scope="row">${report.year-1911}年度（${report.year}）</th><td>${formattedDates[index]}</td><td>電話訪問</td><td>${report.sample.toLocaleString('zh-TW')}人</td>`));
  }
  assert.ok(html.includes('2025年調查，訪問日期為2026年1月13日至1月14日，有效樣本為1,802人'));
  assert.doesNotMatch(html,/\b\d{2,4}\/\d{2}/);
  const css = fs.readFileSync(path.join(__dirname,'..','assets/style.css'),'utf8');
  assert.match(css,/\.ccu-table-scroll\{[^}]*overflow-x:auto/);
  assert.match(css,/\.ccu-methods \.ccu-table\{min-width:600px\}/);
});

test('official sources and the 112-year version distinction remain in the introduction', () => {
  const {html,data} = setup();
  const intro = html.split('</section>')[0];
  const sourceLinks = [...intro.matchAll(/href="(https:[^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(sourceLinks,[data.seriesUrl,...data.supplementarySources.map(source => source[1])]);
  assert.ok(intro.includes('id="ccu-112"'));
  assert.ok(intro.includes('2023年12月訪問3,001人的另一版本，並非本頁採用的資料'));
  assert.ok(intro.includes('2024年1月7日至12日訪問、有效樣本1,804人'));
});

test('six CCU cards preserve data and add the requested direction labels and compact preview', () => {
  const {context,data,html} = setup();
  // 原始資料仍與版面調整前相同。
  assert.equal(hash(JSON.stringify(data)),'f2d15cc709f633f3e9fc8e26df7a3133d747d8d773eddf48b5b2a4f4487cdd94');
  const cards = html.match(/<article\b[\s\S]*?<\/article>/g);
  assert.equal(cards.length,6);
  assert.deepEqual(cards.map(card => card.match(/class="survey-value-label">(.*?)<\/span>/)[1]),
    ['肯定','滿意','肯定','滿意','滿意','不贊成']);
  assert.ok(cards[5].includes('<h2>對於死刑的態度</h2>'));
  const preview = context.JRF_CCU_PAGE.preview();
  assert.match(preview, /<h2>法官公平公正審理刑事案件的正面評價<\/h2>/);
  assert.match(preview, /class="survey-value-label">肯定<\/span>/);
  assert.doesNotMatch(preview, /survey-point|survey-tooltip|survey-source-button/);
  assert.doesNotMatch(cards.join(''),/survey-distribution|survey-pie|data-survey-explain/);
  assert.doesNotThrow(() => context.JRF_CCU_PAGE.bind({querySelectorAll:() => []}));
});
