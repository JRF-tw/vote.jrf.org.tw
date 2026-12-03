const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// 人工逐題核對官方表列人數的獨立基準，不由網站資料產生：
// 2009：2009twenforce；2014：正式報告第16–21頁（PDF 20–25頁）；
// 2019：完整次數表第8、11、13、14、40頁（PDF頁序各加1）；
// 2022：正式調查結果報告書第7頁Q14／問卷B8（1,000人）；2023：司法信賴（一）、（二）；2024：司法信賴（一）。
// 欄位：題組、年度、題號、分母、六個選項人數、依人數重算的主要比例。
const officialRows = [
  ['courtSatisfaction',2009,'C1',1522,[33,474,523,236,160,6],'33.3'],
  ['courtSatisfaction',2014,'C1',1500,[8,276,622,340,253,null],'18.9'],
  ['courtSatisfaction',2019,'C1',2052,[21,779,854,224,168,6],'39.0'],
  ['courtSatisfaction',2023,'B02',2082,[65,966,680,185,183,3],'49.5'],
  ['courtSatisfaction',2024,'B2',1050,[13,342,491,148,55,1],'33.8'],
  ['judgeFairness',2009,'C2',1522,[36,581,492,253,146,14],'40.5'],
  ['judgeFairness',2014,'C2',1500,[11,348,615,313,208,6],'23.9'],
  ['judgeFairness',2019,'C2',2052,[32,836,787,223,163,11],'42.3'],
  ['judgeFairness',2023,'B04',2082,[79,1030,690,123,156,4],'53.3'],
  ['judgeFairness',2024,'B4',1050,[14,534,371,104,25,2],'52.2'],
  ['prosecutorFairness',2009,'C4',1522,[86,650,431,188,153,14],'48.4'],
  ['prosecutorFairness',2014,'C4',1500,[61,606,424,175,227,6],'44.5'],
  ['prosecutorFairness',2019,'C4',2052,[159,1152,441,74,218,8],'63.9'],
  ['prosecutorFairness',2023,'B08',2082,[203,1277,365,49,184,4],'71.1'],
  ['prosecutorFairness',2024,'B7',1050,[23,666,273,56,31,1],'65.6'],
  ['policeFairness',2009,'C5',1522,[67,629,525,213,84,4],'45.7'],
  ['policeFairness',2014,'C5',1500,[91,670,432,143,160,4],'50.7'],
  ['policeFairness',2019,'C5',2052,[198,1262,435,80,71,6],'71.2'],
  ['policeFairness',2023,'B10',2082,[190,1314,447,63,66,2],'72.2'],
  ['policeFairness',2024,'B8',1050,[23,751,231,34,11,0],'73.7'],
  ['lawyerProtection',2009,'C3',1522,[395,722,220,46,129,10],'73.4'],
  ['lawyerProtection',2014,'C3',1500,[287,692,247,53,219,2],'65.3'],
  ['lawyerProtection',2019,'C3',2052,[388,1174,301,33,148,8],'76.1'],
  ['lawyerProtection',2023,'B07',2082,[551,1103,241,60,122,5],'79.4'],
  ['policeRespect',2009,'C6',1522,[93,727,466,160,70,6],'53.9'],
  ['policeRespect',2014,'C6',1500,[101,843,369,82,101,4],'62.9'],
  ['policeRespect',2019,'C6',2052,[310,1313,319,51,59,0],'79.1'],
  ['policeRespect',2023,'B11',2082,[286,1380,322,52,41,1],'80.0'],
  ['lawPowerful',2019,'F1-01',2052,[764,948,234,56,44,6],'83.4'],
  ['lawPowerful',2023,'B14',2082,[503,1148,365,19,46,1],'79.3'],
  ['lawPowerful',2024,'B10',1050,[416,548,76,4,5,1],'91.8'],
  ['lawHelpsWeak',2019,'F1-02',2052,[102,974,735,169,64,8],'52.4'],
  ['lawHelpsWeak',2023,'B15',2082,[49,1095,770,98,66,4],'54.9'],
  ['lawHelpsWeak',2024,'B11',1050,[20,368,513,134,14,1],'37.0'],
  ['grandJustices',2022,'B8',1000,[15,436,381,120,46,2],'45.1'],
  ['grandJustices',2023,'B23',2082,[58,1155,504,68,284,13],'58.3'],
  ['grandJustices',2024,'B14',1050,[17,420,373,163,73,4],'41.6']
];

function setup() {
  const context = {window:{}};
  context.window = context;
  vm.createContext(context);
  for (const file of ['data/tadels-survey.js','assets/survey-charts.js','assets/tadels-survey.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
  }
  const data = context.JRF_TADELS_SURVEY;
  return {context,data,html:context.JRF_TADELS_PAGE.render()};
}
const articles = html => [...html.matchAll(/<article\b[\s\S]*?<\/article>/g)].map(match => match[0]);
const hiddenRefusalRows = new Set(['courtSatisfaction:2014','policeFairness:2024','policeRespect:2019']);

test('all 37 yearly records match the independently verified official counts and full-sample percentages', () => {
  const {data} = setup();
  assert.equal(data.rows.length,37);
  assert.equal(data.series.length,9);
  assert.equal(new Set(data.rows.map(row => row.seriesId + ':' + row.year)).size,37);
  for (const [id,year,code,n,counts,pct] of officialRows) {
    const row = data.rows.find(r => r.seriesId === id && r.year === year);
    assert.ok(row,id + ':' + year);
    assert.deepEqual(Array.from(row.responses,response => response.count),counts,id + ':' + year);
    assert.equal(row.questionCode,code);
    assert.equal(row.sampleSize,n);
    assert.deepEqual(Array.from(row.positiveResponseIndices),[0,1]);
    assert.equal(((row.responses[0].count + row.responses[1].count) / row.sampleSize * 100).toFixed(1),pct,id + ':' + year);
    assert.equal(row.method,year <= 2014 ? '電話訪問' : [2019,2023].includes(year) ? '面對面訪問' : '網路調查');
    assert.doesNotMatch(row.questionText,/而言／|可靠辨識/);
    assert.doesNotMatch(row.notes,/未能可靠辨識|提供資料/);
  }
});

test('2009 court details use all six supplied counts and hide only that row’s data warnings', () => {
  const {context,data} = setup();
  const row = data.rows.find(r => r.seriesId === 'courtSatisfaction' && r.year === 2009);
  assert.equal(row.sampleSize,1522);
  assert.equal(row.notes,'');
  assert.equal(((row.responses[0].count + row.responses[1].count) / row.sampleSize * 100).toFixed(1),'33.3');
  assert.ok(data.dataWarnings.includes(row),'presentation choice must not disable numerical validation');
  let render;
  context.JRF_SURVEY_CHARTS.bindDistribution = (card,callback) => {render = callback;};
  context.JRF_TADELS_PAGE.bind({querySelectorAll:() => [{dataset:{series:'courtSatisfaction'}}]});
  const panel = {}, point = {dataset:{year:'2009'}};
  render(panel,point,true);
  assert.doesNotMatch(panel.innerHTML,/2009年：|欄位黏連|236人及21\.4%/);
  assert.doesNotMatch(panel.innerHTML,/2014年：|歷年方法與資料備註/);
  render(panel,point,false);
  assert.doesNotMatch(panel.innerHTML,/既有輸入待核|未提供/);
  assert.equal((panel.innerHTML.match(/<th scope="row">/g)||[]).length,6);
  for (const pct of ['2.2%','31.1%','34.4%','15.5%','10.5%','0.4%']) assert.ok(panel.innerHTML.includes(pct));
  const renderer = context.JRF_SURVEY_CHARTS.card;
  context.JRF_SURVEY_CHARTS.card = (rows,key,title,color,options) => {
    if (options.seriesId === 'courtSatisfaction') {
      assert.equal(options.tooltipText(rows.find(r => r.year === 2009)),'2009年｜電話訪問｜33.3%');
      assert.equal(options.tooltipText(rows.find(r => r.year === 2024)),'2024年｜網路調查｜33.8%');
    }
    return renderer(rows,key,title,color,options);
  };
  context.JRF_TADELS_PAGE.render();
});

test('intro mirrors the four-heading structure with collapsed history and sources before charts', () => {
  const {html} = setup();
  const headings = ['<h2>關於這項調查</h2>','<h2>調查方法</h2>','<h2>調查內容</h2>','<h2 id="tadels-sources">資料來源</h2>'];
  const positions = headings.map(text => html.indexOf(text));
  positions.forEach((position,i) => assert.ok(position >= 0 && (!i || position > positions[i-1])));
  assert.ok(positions.at(-1) < html.indexOf('<article'));
  assert.match(html,/<details class="tadels-method-history">/);
  assert.doesNotMatch(html,/<details[^>]*\bopen\b/);
  assert.ok(!html.includes('官方未將本頁九題分成三個子類'));
  assert.ok(!html.includes('本頁採用年度的調查方法與樣本'));
  assert.ok(!html.includes('資料核對提醒'));
  assert.ok(!html.includes('律師權益保障與警察尊重題最後施測年度'));
  const history = html.match(/<details class="tadels-method-history">[\s\S]*?<\/details>/)[0];
  assert.ok(!history.includes('*'));
  for (const year of [2009,2014,2019,2022]) {
    const row = history.match(new RegExp('<tr><th scope="row">' + year + '</th>[\\s\\S]*?</tr>'))[0];
    assert.ok(row.endsWith('<td></td></tr>'));
  }
  assert.ok(html.indexOf('2019年與2024年訪問方式轉換') < html.indexOf(history));
  const audience = html.indexOf('各年度該題全體受詢問者');
  assert.ok(audience > positions[1] && audience < positions[2]);
  assert.equal((html.match(/id="tadels-sources"/g)||[]).length,1);
});

test('nine cards follow the four requested groups while preserving actual years and question titles', () => {
  const {html,data} = setup();
  const cards = articles(html);
  assert.equal(cards.length,9);
  assert.equal((html.match(/class="survey-point"/g)||[]).length,37);
  const groups = [
    ['對法院的滿意度',['courtSatisfaction','grandJustices']],
    ['執法人員的公正性',['judgeFairness','prosecutorFairness','policeFairness']],
    ['對律師、警察的滿意度',['lawyerProtection','policeRespect']],
    ['法意識',['lawPowerful','lawHelpsWeak']]
  ];
  assert.deepEqual([...html.matchAll(/<h2 class="sec-title">(.*?)<\/h2>/g)].map(match => match[1]),groups.map(group => group[0]));
  const expectedOrder = groups.flatMap(group => group[1]);
  groups.forEach(([title,ids]) => {
    const section = html.slice(html.indexOf('<h2 class="sec-title">' + title + '</h2>')).split('</section>')[0];
    assert.deepEqual([...section.matchAll(/<article\b[^>]*data-series="([^"]+)"/g)].map(match => match[1]),ids);
  });
  cards.forEach((card,i) => {
    const id = expectedOrder[i];
    assert.ok(card.includes('data-series="' + id + '"'));
    const heading = card.match(/<h2>(.*?)<\/h2>/)[1];
    assert.ok(!heading.includes('／'));
    const years = data.rows.filter(row => row.seriesId === id).map(row => row.year);
    const pointYears = [...card.matchAll(/class="survey-point"[^>]*data-year="(\d+)"/g)].map(match => Number(match[1]));
    assert.deepEqual(pointYears,Array.from(years));
    assert.ok(card.includes('較前次調查'));
    assert.ok(card.includes('個百分點'));
    assert.ok(!card.includes('較前一年度'));
    assert.ok(!card.includes('實際年度資料點'));
    assert.ok(!card.includes('目前比例意義'));
    assert.ok(!card.includes('<a '));
  });
  const byId = id => cards[expectedOrder.indexOf(id)];
  assert.ok(byId('lawyerProtection').includes('2023 年'));
  assert.ok(byId('policeRespect').includes('2023 年'));
  assert.ok(byId('lawPowerful').includes('survey-value-label">同意'));
  const descriptions = [...html.matchAll(/<desc id="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(descriptions).size,9);
});

test('percentage-point differences use unrounded counts rather than rounded labels', () => {
  const {context,data} = setup();
  const renderer = context.JRF_SURVEY_CHARTS.card;
  const options = [];
  context.JRF_SURVEY_CHARTS.card = (rows,key,title,color,settings) => {
    options.push({rows,settings});
    return renderer(rows,key,title,color,settings);
  };
  context.JRF_TADELS_PAGE.render();
  options.forEach(({rows,settings}) => {
    const [previous,latest] = rows.slice(-2);
    const pct = row => (row.responses[0].count + row.responses[1].count) / row.sampleSize * 100;
    assert.equal(settings.comparisonDelta,pct(latest) - pct(previous));
    assert.ok(settings.comparisonLabel.includes(String(previous.year)));
  });
});

test('default notes and hovered distributions use the shared interaction and preserve all answer details', () => {
  const {context,data} = setup();
  const renderers = new Map();
  context.JRF_SURVEY_CHARTS.bindDistribution = (card,render) => renderers.set(card.dataset.series,render);
  context.JRF_TADELS_PAGE.bind({querySelectorAll:() => data.series.map(series => ({dataset:{series:series[0]}}))});
  for (const row of data.rows) {
    const panel = {};
    const render = renderers.get(row.seriesId), point = {dataset:{year:String(row.year)}};
    render(panel,point,true);
    assert.ok(panel.innerHTML.includes('>備註</button>'));
    assert.ok(!panel.innerHTML.includes('survey-distribution-meta'));
    assert.ok(panel.innerHTML.includes('survey-note-list'));
    assert.ok(panel.innerHTML.includes('分母含不知道、無意見與拒答'));
    assert.doesNotMatch(panel.innerHTML,/<details|歷年方法與資料備註|訪問方式：|原表各選項/);
    const expectedNotes = row.seriesId === 'courtSatisfaction' ? 2 : 1;
    assert.equal((panel.innerHTML.match(/<li>/g)||[]).length,expectedNotes);
    assert.ok(panel.innerHTML.includes(expectedNotes === 1 ? '<ul ' : '<ol '));
    assert.ok(!panel.innerHTML.includes('<a '));
    assert.ok(!panel.innerHTML.includes('class="survey-pie"'));
    assert.doesNotMatch(panel.innerHTML,/本題是對負向敘述|不代表司法信任程度越高|2023年原問題為|其餘年度使用|2022、2023年合併|2024年公開問卷仍使用/);
    render(panel,point,false);
    assert.ok(panel.innerHTML.includes('>詳細資料</button>'));
    assert.ok(panel.innerHTML.includes('調查樣本：' + row.sampleSize.toLocaleString()));
    assert.ok(panel.innerHTML.includes('題號 ' + row.questionCode));
    assert.ok(panel.innerHTML.includes('class="survey-pie"'));
    const hideRefusal = hiddenRefusalRows.has(row.seriesId + ':' + row.year);
    assert.equal((panel.innerHTML.match(/<th scope="row">/g)||[]).length,hideRefusal ? 5 : 6);
    assert.equal(panel.innerHTML.includes('拒答</th>'),!hideRefusal);
    assert.match(panel.innerHTML, /<th scope="col">人數<\/th><th scope="col">百分比<\/th>/);
    assert.doesNotMatch(panel.innerHTML.match(/<table[\s\S]*?<\/table>/)[0], /｜/);
    assert.ok(!panel.innerHTML.includes('<a '));
    row.responses.forEach((response,index) => {
      if (hideRefusal && index === 5) return;
      if (typeof response.count === 'number') assert.ok(panel.innerHTML.includes((response.count / row.sampleSize * 100).toFixed(1) + '%'));
    });
    assert.doesNotMatch(panel.innerHTML,/請見備註|1,020|（報告Q14）/);
    if (row.year === 2022) assert.ok(panel.innerHTML.includes('網路調查'));
  }
});

test('only genuine published total discrepancies remain; corrections do not fabricate missing counts', () => {
  const {data,html} = setup();
  const row = (id,year) => data.rows.find(r => r.seriesId === id && r.year === year);
  assert.deepEqual(Array.from(data.dataWarnings,r => r.seriesId + ':' + r.year),[
    'courtSatisfaction:2009','courtSatisfaction:2014','judgeFairness:2014','prosecutorFairness:2014'
  ]);
  assert.equal(row('courtSatisfaction',2009).responses[3].count,236);
  assert.equal(row('courtSatisfaction',2014).responses[5].count,null);
  assert.equal(row('judgeFairness',2014).responses.reduce((sum,r) => sum + r.count,0),1501);
  assert.equal(row('prosecutorFairness',2014).responses.reduce((sum,r) => sum + r.count,0),1499);
  assert.equal(row('grandJustices',2022).sampleSize,1000);
  assert.match(row('grandJustices',2022).notes,/1,000.*1,020/);
  assert.doesNotMatch(html,/既有輸入待核/);
  assert.equal(data.rows.find(row => row.seriesId === 'lawPowerful' && row.year === 2019).responses[4].label,'無意見');
  assert.equal(data.rows.find(row => row.seriesId === 'lawPowerful' && row.year === 2024).responses[4].label,'不知道');
});

test('court note one is the requested post-question prompt without repeated annual question records', () => {
  const {context,data} = setup();
  const renderers = new Map();
  context.JRF_SURVEY_CHARTS.bindDistribution = (card,render) => renderers.set(card.dataset.series,render);
  context.JRF_TADELS_PAGE.bind({querySelectorAll:() => data.series.map(series => ({dataset:{series:series[0]}}))});
  const panel = {};
  for (const row of data.rows) {
    renderers.get(row.seriesId)(panel,{dataset:{year:String(row.year)}},true);
    assert.doesNotMatch(panel.innerHTML,/既有題目記錄|先前合併用語|尚待更正核對|本次未改寫/);
    if (row.seriesId === 'courtSatisfaction') {
      assert.equal(panel.innerHTML.match(/<li>(.*?)<\/li>/)[1],
        '本題問題後，有以下說明文字：「包括訴訟處理的速度、法官態度，或是法院的設施等等。」');
      assert.equal((panel.innerHTML.match(/包括訴訟處理的速度/g)||[]).length,1);
      assert.ok(panel.innerHTML.indexOf('本題問題後') < panel.innerHTML.indexOf('滿意為'));
      assert.doesNotMatch(panel.innerHTML,/<details/);
    }
  }
});

test('underlying source references retain exact PDF pages and the correct 2023 grand-justice source', () => {
  const {data} = setup();
  const pages = {
    2014: {C1:[16,20],C2:[17,21],C3:[18,22],C4:[19,23],C5:[20,24],C6:[21,25]},
    2019: {C1:[8,9],C2:[11,12],C3:[13,14],C4:[13,14],C5:[14,15],C6:[14,15],'F1-01':[40,41],'F1-02':[40,41]},
    2022: {B8:[7,7]}
  };
  for (const row of data.rows) {
    if (pages[row.year]) {
      const [printed,pdf] = pages[row.year][row.questionCode];
      assert.equal(row.sourcePage,printed);
      assert.equal(row.sourcePdfPage,pdf);
      assert.ok(row.sourceUrl.endsWith('#page=' + pdf));
    }
  }
  const justices = data.rows.find(row => row.seriesId === 'grandJustices' && row.year === 2023);
  assert.equal(justices.sourceName,'2023年｜司法信賴題組（二）');
  assert.ok(justices.sourceUrl.endsWith('2-2/'));
});

test('source cards restore every annual study page and link the requested 2023 frequency table', () => {
  const {html} = setup();
  const sources = html.slice(html.indexOf('<h2 id="tadels-sources">')).split('</section>')[0];
  const expected = [
    [2009,'survey01','https://tadels.law.ncku.edu.tw/wp-content/uploads/2009-survey1-report.doc','DOC','調查結果報告書'],
    [2014,'survey06','https://srda.sinica.edu.tw/file/9f84567e-480e-47aa-86fc-b7225af13aca','PDF','調查結果報告書'],
    [2019,'survey11','https://srda.sinica.edu.tw/file/f5795105-a462-430b-b0c6-fc66f0e20ced','PDF','調查結果報告書'],
    [2022,'survey12','https://srda.sinica.edu.tw/file/99bd2aa7-f897-4222-8f18-2f2a94b86099','PDF','調查結果報告書'],
    [2023,'survey13','https://drive.google.com/file/d/1epodFbD1kT2_y7e1x4aPE8xD8MYZPz-i/view','PDF','次數分配表'],
    [2024,'survey14','https://srda.sinica.edu.tw/file/d6bb2e12-85bf-4f5f-a05f-32181f7d63f0','PDF','調查結果報告書']
  ];
  assert.deepEqual([...sources.matchAll(/href="([^"]+)"/g)].map(match => match[1]),
    expected.flatMap(([,slug,url]) => ['https://tadels.law.ncku.edu.tw/survey/' + slug + '/',url]));
  const cards = sources.split('<li class="tadels-source-year">').slice(1);
  assert.equal(cards.length,6);
  cards.forEach((card,i) => {
    const [year,slug,url,format,label] = expected[i];
    assert.ok(card.includes('<h3>' + year + '年</h3>'));
    assert.equal((card.match(/<a /g)||[]).length,2);
    assert.ok(card.includes('<div class="tadels-source-study"><a href="https://tadels.law.ncku.edu.tw/survey/' + slug + '/" target="_blank" rel="noopener">'));
    assert.ok(card.includes('href="' + url + '" target="_blank" rel="noopener"'));
    assert.ok(card.includes('aria-label="' + year + '年' + label + '（' + format + '檔案，另開分頁）"'));
    assert.ok(card.includes('<span>' + label + '</span><svg class="tadels-file-icon"'));
    assert.ok(card.includes('data-format="' + format + '"'));
    assert.ok(card.includes('>' + format + '</text>'));
  });
  assert.equal((sources.match(/<span>調查結果報告書<\/span>/g)||[]).length,5);
  assert.equal((sources.match(/<span>次數分配表<\/span>/g)||[]).length,1);
  assert.doesNotMatch(sources,/7c149b48-0b03-472d-9e00-1ad92f2ab1cb|tadels-source-note|正式問卷|網路問卷|頁碼尚未核實|頁碼未標示/);
});

test('only the requested three refusal rows are hidden, without removing raw counts or changing denominators', () => {
  const {data} = setup();
  const hidden = data.rows.filter(row => row.hiddenResponseIndices?.length);
  assert.deepEqual(Array.from(hidden,row => row.seriesId + ':' + row.year),[...hiddenRefusalRows]);
  for (const row of hidden) {
    assert.equal(row.responses.length,6);
    assert.deepEqual(Array.from(row.hiddenResponseIndices),[5]);
    assert.equal(row.responses[5].label,'拒答');
  }
});

test('2022 grand-justice chart, details and method table consistently use the 1,000-person report', () => {
  const {context,data,html} = setup();
  const row = data.rows.find(r => r.seriesId === 'grandJustices' && r.year === 2022);
  assert.equal(row.sampleSize,1000);
  assert.equal(row.responses.reduce((sum,response) => sum + response.count,0),1000);
  assert.equal(row.sourceUrl,'https://srda.sinica.edu.tw/file/99bd2aa7-f897-4222-8f18-2f2a94b86099#page=7');
  assert.equal(row.sourceName,'2022年｜調查結果報告書（PDF）');
  assert.equal(row.reportQuestionCode,'Q14');
  assert.match(html,/<th scope="row">2022<\/th><td>網路調查<\/td><td>成年民眾<\/td><td>1,000<\/td>/);
  const renderer = context.JRF_SURVEY_CHARTS.card;
  context.JRF_SURVEY_CHARTS.card = (rows,key,title,color,settings) => {
    if (settings.seriesId === 'grandJustices') {
      const point = rows.find(r => r.year === 2022);
      assert.equal(point.value,45.1);
      assert.equal(settings.tooltipText(point),'2022年｜網路調查｜45.1%');
    }
    return renderer(rows,key,title,color,settings);
  };
  context.JRF_TADELS_PAGE.render();
});

test('DOC icon uses the theme-aware blue while PDF icons keep their existing color', () => {
  const css = fs.readFileSync(path.join(__dirname,'..','assets/style.css'),'utf8');
  assert.match(css,/\.tadels-file-icon\{[^}]*color:var\(--stamp\)/);
  assert.match(css,/\.tadels-file-icon\[data-format="DOC"\]\{color:var\(--jrf\)\}/);
});
