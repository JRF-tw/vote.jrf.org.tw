const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const surveys = [
  ['judicial-yuan-survey','JRF_JUDICIAL_PAGE','一般民眾對司法認知調查','司法院｜2016–2025年'],
  ['tadels-survey','JRF_TADELS_PAGE','臺灣法律與社會變遷調查','臺灣法實證研究資料庫｜2009–2024年'],
  ['ccu-survey','JRF_CCU_PAGE','臺灣民眾對司法與犯罪防制滿意度調查','國立中正大學犯罪研究中心及犯罪防治學系｜2018–2025年']
];

function setup() {
  const context = {window:{}};
  context.window = context;
  vm.createContext(context);
  const files = ['assets/survey-charts.js',...surveys.flatMap(([name]) => ['data/' + name + '.js','assets/' + name + '.js'])];
  for (const file of files) vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
  return context;
}

test('all three survey pages use exactly the requested title and organization/year subtitle', () => {
  const context = setup();
  for (const [route,page,title,subtitle] of surveys) {
    const html = context[page].render();
    assert.equal(html.match(/<h1 class="page-title ccu-title">(.*?)<\/h1>/)[1],title,route);
    assert.equal(html.match(/<p class="page-sub">(.*?)<\/p>/)[1],subtitle,route);
    assert.equal((html.match(/<h1\b/g)||[]).length,1);
  }
});

test('directory cards and browser tab titles use the same survey names', () => {
  const app = fs.readFileSync(path.join(__dirname,'..','assets/app.js'),'utf8');
  for (const [route,,title,subtitle] of surveys) {
    const card = app.match(new RegExp('<a class="poll-directory-card" href="#' + route + '"[\\s\\S]*?</a>'))[0];
    assert.equal(card.match(/<h3>(.*?)<\/h3>/)[1],title,route);
    assert.equal(card.match(/<span class="poll-directory-meta">(.*?)<\/span>/)[1],subtitle,route);
    assert.ok(card.indexOf('<h3>') < card.indexOf('class="poll-directory-meta"'));
    assert.ok(app.includes('PAGE === "' + route + '" ? "' + title + '"'));
  }
});

test('directory previews show the requested indicator without detail controls or hover points', () => {
  const context = setup();
  const expected = [
    ['JRF_JUDICIAL_PAGE','整體來說，您信任「法官」嗎？','59.8','信任'],
    ['JRF_TADELS_PAGE','整體來說，請問您對台灣的法院滿不滿意？','33.8','滿意'],
    ['JRF_CCU_PAGE','法官公平公正審理刑事案件的正面評價',String(context.JRF_CCU_SURVEY.rows.at(-1).judgeFairness),'肯定']
  ];
  const app = fs.readFileSync(path.join(__dirname,'..','assets/app.js'),'utf8');
  for (const [page,title,percentage,label] of expected) {
    const preview = context[page].preview();
    assert.ok(app.includes('${window.' + page + '.preview()}'));
    assert.ok(preview.includes('<h2>' + title + '</h2>'));
    assert.ok(preview.includes(percentage + '<span>%</span>'));
    assert.ok(preview.includes('class="survey-value-label">' + label + '</span>'));
    assert.doesNotMatch(preview,/survey-point|survey-tooltip|survey-source-button|survey-note-list|<button/);
  }
  assert.ok(app.includes('["polls", "司法民調觀測站"]'));
});
