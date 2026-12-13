/* 沿用網站SVG圖表，不另引入套件。原始數值及年度來源獨立存於資料檔。 */
(function () {
  'use strict';
  const metrics = [
    ['neighborhoodSafety','住家附近治安狀況良好','民眾對自身居住社區及住家附近治安狀況的正面觀感。','#3A5BD9'],
    ['policeSatisfaction','警察維護治安工作滿意度','民眾對警察維護社會治安工作表現的滿意程度。','#167360'],
    ['judgeFairness','法官公平公正審理刑事案件的正面評價','民眾對法院法官能否公平公正審理與判決刑事案件的主觀評價。不等同於司法院調查中的「法官信任度」。','var(--stamp-foreground)'],
    ['antiDrugSatisfaction','政府強力緝毒滿意度','民眾對政府強力查緝毒品犯罪相關作為的正面評價。','#7550A0'],
    ['antiFraudSatisfaction','政府防制詐騙滿意度','民眾對政府防制詐騙犯罪措施與努力的滿意程度。','#94600F'],
    ['opposeDeathPenaltyAbolition','對於死刑的態度','包括「完全不贊成廢除死刑」及「基本上不贊成廢除死刑，但如有配套措施願意考慮」。不代表全體反對者皆無條件支持死刑。','#246E87']
  ];
  const percent = value => Number.isInteger(value) ? value.toFixed(1) : String(value);
  const link = (label, url) => `<a href="${url}" target="_blank" rel="noopener">${label} ↗</a>`;
  const formatDates = dates => dates
    .replace(/(\d{4})\/(\d{2})\/(\d{2})/g, (_, year, month, day) => `${year}年${Number(month)}月${Number(day)}日`)
    .replace(/(\d{2})\/(\d{2})/g, (_, month, day) => `${Number(month)}月${Number(day)}日`)
    .replace(/–/g, '至');
  const chartSettings = {
    neighborhoodSafety: {title:'認為住家附近治安狀況良好的比例', valueLabel:'肯定', color:'#2F5BD3', min:80, max:96, ticks:[80,85,90,95]},
    policeSatisfaction: {valueLabel:'滿意', min:70, max:95, ticks:[70,75,80,85,90,95]},
    judgeFairness: {valueLabel:'肯定', min:20, max:50, ticks:[20,30,40,50]},
    antiDrugSatisfaction: {valueLabel:'滿意', min:40, max:70, ticks:[40,50,60,70]},
    antiFraudSatisfaction: {valueLabel:'滿意', min:30, max:80, ticks:[30,40,50,60,70,80]},
    opposeDeathPenaltyAbolition: {valueLabel:'不贊成', min:0, max:100, ticks:[0,25,50,75,100]}
  };
  const trendChart = (rows,key,title,color) => window.JRF_SURVEY_CHARTS.chart(rows,key,title,color,chartSettings[key]);
  const trendCard = (rows,key,title,color) => window.JRF_SURVEY_CHARTS.card(rows,key,title,color,chartSettings[key]);
  function render() {
    const D = window.JRF_CCU_SURVEY, rows = D.rows, latest = rows[rows.length-1];
    const latestReport = D.reports.find(report => report.year === latest.year);
    return `<div class="wrap page-head"><a href="#polls" data-go="polls">← 司法民調觀測站</a>
      <h1 class="page-title ccu-title">臺灣民眾對司法與犯罪防制滿意度調查</h1><p class="page-sub">國立中正大學犯罪研究中心及犯罪防治學系｜2018–2025年</p></div>
      <section class="ccu-section"><div class="wrap"><div class="card">
      <h2>關於這項調查</h2><p>這個調查透過定期民意調查，了解臺灣民眾對居住環境治安、警察維護治安、法院刑事審判公正性及政府犯罪防制措施的主觀評價，觀察民意變化，作為公共政策研究及社會討論的參考。</p>
      <h2>調查方法</h2>
      <p>本頁年度依研究報告所屬年度標示。研究通常在該年度結束後、次年1月至2月進行電話訪問，調查有效樣本約1,800至1,900人，並於次年2月左右召開記者會發布結果。本頁最新收錄的${latest.year}年調查，訪問日期為${formatDates(latestReport.dates)}，有效樣本為${latestReport.sample.toLocaleString('zh-TW')}人。</p>
      <details class="ccu-method-history"><summary>歷年調查日期與樣本數</summary>
      <div class="ccu-table-scroll ccu-methods"><table class="ccu-table" aria-label="歷年調查日期與樣本數"><thead><tr><th scope="col">調查年度</th><th scope="col">訪問日期</th><th scope="col">調查方式</th><th scope="col">有效樣本數</th></tr></thead><tbody>
      ${D.reports.map(report => `<tr><th scope="row">${report.year-1911}年度（${report.year}）</th><td>${formatDates(report.dates)}</td><td>電話訪問</td><td>${report.sample.toLocaleString('zh-TW')}人</td></tr>`).join('')}
      </tbody></table></div></details>
      <h2>調查內容</h2>
      <p>本頁節錄2018–2025年的6項調查結果，包括住家附近治安、警察維護治安、法官刑事審判公正性、政府緝毒、政府防制詐騙及死刑存廢態度。完整調查內容請參考下方資料來源所列的原始研究結果。</p>
      <h2 id="ccu-sources">資料來源</h2>
      <p>${link('國立中正大學犯罪研究中心：研究系列官方列表',D.seriesUrl)}</p>
      <div class="ccu-notice" id="ccu-112">
      <p>112年度調查單位研究網頁所刊為2023年12月訪問3,001人的另一版本，並非本頁採用的資料。本頁使用的資料為2024年1月7日至12日訪問、有效樣本1,804人的結果，連結如下：</p>
            <ul class="ccu-source-list">${D.supplementarySources.map(([label,url]) => `<li>${link(label,url)}</li>`).join('')}</ul></div>
      </div></div></section>
      <section class="ccu-section"><div class="wrap"><h2 class="sec-title">歷年調查結果</h2>
      <div class="poll-grid">${metrics.map(([key,title,,color]) => trendCard(rows,key,title,color)).join('')}</div></div></section>`;
  }
  function bind(root) {
    root.querySelectorAll('[data-ccu-jump]').forEach(a => a.addEventListener('click', ev => {
      ev.preventDefault();
      const target = root.querySelector('#' + a.dataset.ccuJump);
      target.setAttribute('tabindex','-1'); target.focus({preventScroll:true}); target.scrollIntoView({block:'start'});
    }));
  }
  function preview() {
    const [key,title,,color] = metrics.find(([key]) => key === 'judgeFairness');
    return window.JRF_SURVEY_CHARTS.card(window.JRF_CCU_SURVEY.rows,key,title,color,{
      ...chartSettings[key],className:'ccu-preview',descriptionId:'ccu-preview-values'
    });
  }
  window.JRF_CCU_PAGE = {render,bind,preview};
})();
