const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function element(tagName) {
  return {
    tagName, children: [], dataset: {},
    setAttribute(name, value) { this[name] = value; },
    append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children = children; }
  };
}

function setup() {
  const context = {document: {createElement: element}};
  context.window = context;
  vm.createContext(context);
  for (const file of ['data/judicial-yuan-survey.js', 'assets/survey-charts.js', 'assets/judicial-yuan-survey.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context, {filename: file});
  }
  const data = context.JRF_JUDICIAL_SURVEY;
  const original = JSON.stringify(data);
  const cards = new Map();
  const renderCard = context.JRF_SURVEY_CHARTS.card;
  context.JRF_SURVEY_CHARTS.card = (rows, key, title, color, options) => {
    cards.set(key, {rows, options});
    return renderCard(rows, key, title, color, options);
  };
  const html = context.JRF_JUDICIAL_PAGE.render();
  const detailRenderers = new Map();
  context.JRF_SURVEY_CHARTS.bindDistribution = (card, render) => detailRenderers.set(card.dataset.metric, render);
  context.JRF_JUDICIAL_PAGE.bind({
    querySelectorAll: selector => selector === '[data-judicial-jump]' ? []
      : [...cards.keys()].map(metric => ({dataset: {metric}}))
  });
  function detail(id, year, explaining = false) {
    const key = 'judicial-' + id;
    const {rows, options} = cards.get(key);
    const row = rows.find(row => row.year === year);
    const panel = element('div');
    detailRenderers.get(key)(panel, {dataset: {year: String(year), tooltip: options.tooltipText(row)}}, explaining);
    return panel;
  }
  return {context, data, original, cards, html, detail};
}

test('all 12 judicial charts display Gregorian years without mutating survey data', () => {
  const {context, data, original, cards, html} = setup();
  assert.equal(cards.size, 12);
  assert.equal((html.match(/class="survey-point"/g) || []).length, 108);
  assert.equal((html.match(/class="ccu-safety-year">2025 年/g) || []).length, 12);
  assert.doesNotMatch(html, /民國|\b\d{3}(?:–\d{3})?年|data-year="\d{3}"/);
  assert.ok(html.includes('三項題目均自2020年開始調查，因此僅比較2020–2025年'));
  for (const metric of data.metrics) {
    const {rows, options} = cards.get('judicial-' + metric.id);
    assert.equal(rows.length, metric.rows.length);
    rows.forEach((row, index) => {
      const originalRow = metric.rows[index];
      assert.equal(row.year, originalRow.year + 1911);
      assert.equal(row.positive, originalRow.positive);
      assert.equal(row.negative, originalRow.negative);
      assert.equal(row.sampleSize, originalRow.sampleSize);
      assert.equal(row.rawResponses, originalRow.rawResponses);
      assert.equal(row.breakBefore, originalRow.breakBefore);
      const tooltip = options.tooltipText(row).split('\n');
      assert.equal(tooltip[0], row.year + '年');
      assert.equal(tooltip[1], '本題樣本數：' + originalRow.sampleSize.toLocaleString('zh-TW'));
      assert.equal(tooltip.length, 8);
    });
  }
  const preview = context.JRF_JUDICIAL_PAGE.preview();
  assert.match(preview, /data-year="2016"/);
  assert.match(preview, /data-year="2025"/);
  assert.match(preview, /aria-label="2016 至 2025 年/);
  assert.doesNotMatch(preview, /民國|data-year="\d{3}"/);
  assert.doesNotMatch(preview, /survey-point|survey-tooltip|survey-source-button/);
  assert.equal(JSON.stringify(data), original);
});

test('detail years remain aligned with samples, distributions and the 2025 questionnaire codes', () => {
  const {data, detail} = setup();
  for (const metric of data.metrics) {
    for (const row of metric.rows) {
      const year = row.year + 1911;
      const panel = detail(metric.id, year);
      const heading = panel.children[0];
      assert.equal(heading.children[0].textContent, '詳細資料');
      const meta = heading.children[1].textContent;
      assert.equal(meta, `${year}年｜調查樣本：${row.sampleSize.toLocaleString('zh-TW')} 人｜電訪`
        + (year === 2025 ? '｜題號 ' + metric.questionCode : ''));
      const chart = panel.children[1].innerHTML;
      for (const percentage of Object.values(row.rawResponses)) {
        assert.ok(chart.includes(percentage.toFixed(1) + '%'));
      }
    }
  }
});

test('notes use Gregorian years while preserving wording and all existing breaks', () => {
  const {data, original, cards, detail} = setup();
  const expectedNotes = {
    punish: '2020年原題為「治亂世用重典」，與2021年起問句不同；2020年以獨立資料點呈現，不與後續年度連線。',
    silence: '2020–2022年問「被指控犯罪的人可以不回答對自己不利的問題」；2023年改為「被指控犯罪的人，對自己不利的問題可以選擇不用回答」；2024–2025年改為本圖標題所示問法。',
    independent: '2016–2019年提及「不受其他因素的干擾」；2020–2021年未附此限定；2022–2023年為「不受任何干涉」；2024–2025年加入憲法及不受政治、行政等外部干涉的前導說明（兩年度用語仍略有不同）。依問法分為四段同色折線。',
    hearing_time: '2016年原題使用「陳述或辯護」，2017年起使用「陳述或答辯」；核心評價相近，保留連續折線。'
  };
  for (const metric of data.metrics) {
    const panel = detail(metric.id, 2025, true);
    assert.equal(panel.children[0].children.length, 1);
    assert.equal(panel.children[0].children[0].textContent, '備註');
    const notes = panel.children[1];
    assert.equal(notes.tagName, metric.note || metric.questionPreface ? 'ol' : 'ul');
    assert.doesNotMatch(notes.children.map(note => note.textContent).join(''), /\b\d{3}(?:–\d{3})?年/);
    if (metric.questionPreface) assert.equal(notes.children[0].textContent, metric.questionPreface);
    if (metric.note) assert.equal(notes.children.at(-1).textContent, expectedNotes[metric.id]);
  }
  assert.deepEqual(Array.from(cards.get('judicial-punish').rows.filter(row => row.breakBefore), row => row.year), [2021]);
  assert.deepEqual(Array.from(cards.get('judicial-independent').rows.filter(row => row.breakBefore), row => row.year), [2020, 2022, 2024]);
  assert.equal(JSON.stringify(data), original);
});
