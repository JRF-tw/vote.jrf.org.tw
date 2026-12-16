/* TaDELS 與司法院共用圖卡、資料分布及互動；保留各年度原始人數與疑義。 */
import { surveyData } from "../data/tadels-survey.js";
import * as surveyCharts from "./survey-charts.js";

const title = "臺灣法律與社會變遷調查";
const subtitle = "臺灣法實證研究資料庫｜2009–2024年";

export function createPage(charts = surveyCharts) {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fileIcon = format => `<svg class="tadels-file-icon" data-format="${esc(format)}" viewBox="0 0 24 28" width="24" height="28" aria-hidden="true" focusable="false"><path d="M4 1h10l6 6v19H4zM14 1v7h6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><text x="12" y="20" text-anchor="middle" fill="currentColor" font-size="7" font-weight="700">${esc(format)}</text></svg>`;
  const reportLink = (year,url,format,label = '調查結果報告書') => `<a href="${esc(url)}" target="_blank" rel="noopener" aria-label="${year}年${esc(label)}（${esc(format)}檔案，另開分頁）" title="${esc(format)}檔案"><span>${esc(label)}</span>${fileIcon(format)}<span class="tadels-link-arrow" aria-hidden="true">↗</span></a>`;
  const percentage = row => {
    const counts = row.positiveResponseIndices.map(i => row.responses[i].count);
    return counts.every(n => typeof n === 'number') && row.sampleSize > 0
      ? counts.reduce((sum,n) => sum + n,0) / row.sampleSize * 100 : null;
  };
  const chartRows = id => surveyData.rows.filter(row => row.seriesId === id).sort((a,b) => a.year - b.year)
    .map(row => ({...row,value:percentage(row) === null ? null : Number(percentage(row).toFixed(1))}));
  function valueLabel(row) {
    if (['courtSatisfaction','grandJustices'].includes(row.seriesId)) return '滿意';
    if (['judgeFairness','prosecutorFairness','policeFairness'].includes(row.seriesId)) return row.responses[0].label.includes('公平') ? '公平' : '公正';
    if (row.seriesId === 'lawyerProtection') return '肯定';
    if (row.seriesId === 'policeRespect') return '尊重';
    return '同意';
  }
  const titleOf = row => row.seriesId === 'courtSatisfaction'
    ? row.questionText.split('？')[0] + '？' : row.questionText;
  const shortMethod = row => row.method === '面對面訪問' ? '面訪' : row.method === '電話訪問' ? '電訪' : '網路調查';
  function card(series) {
    const [id,title,,color] = series;
    const rows = chartRows(id), valid = rows.filter(row => row.value !== null);
    const latest = valid[valid.length - 1], previous = valid[valid.length - 2];
    return charts.card(rows,'value',esc(title),color,{
      min:0,max:100,ticks:[0,25,50,75,100],interactive:true,
      className:'tadels-card',seriesId:id,questionText:esc(titleOf(latest)),
      descriptionId:'tadels-' + id + '-values',
      valueLabel:valueLabel(latest),
      comparisonLabel:`較前次調查（${previous.year}年）`,
      comparisonDelta:percentage(latest) - percentage(previous),
      comparisonUnit:' 個百分點',comparisonVerb:true,
      tooltipText:row => `${row.year}年｜${row.method}｜${row.value.toFixed(1)}%`
    });
  }
  const studies = [
    [2009,'第1期：生活中的法律調查（一）','survey01','https://tadels.law.ncku.edu.tw/wp-content/uploads/2009-survey1-report.doc','DOC'],
    [2014,'第4期（1）：生活中的法律調查（二）','survey06','https://srda.sinica.edu.tw/file/9f84567e-480e-47aa-86fc-b7225af13aca','PDF'],
    [2019,'第5期（2）：臺灣法文化與社會變遷調查','survey11','https://srda.sinica.edu.tw/file/f5795105-a462-430b-b0c6-fc66f0e20ced','PDF'],
    [2022,'第6期（1）：法治與疫情調查','survey12','https://srda.sinica.edu.tw/file/99bd2aa7-f897-4222-8f18-2f2a94b86099','PDF'],
    [2023,'第6期（2）：司法、社會與科技態度調查','survey13','https://drive.google.com/file/d/1epodFbD1kT2_y7e1x4aPE8xD8MYZPz-i/view','PDF','次數分配表'],
    [2024,'第6期（2）：民眾參與和法律意向調查','survey14','https://srda.sinica.edu.tw/file/d6bb2e12-85bf-4f5f-a05f-32181f7d63f0','PDF']
  ];
  const chartGroups = [
    ['對法院的滿意度',['courtSatisfaction','grandJustices']],
    ['執法人員的公正性',['judgeFairness','prosecutorFairness','policeFairness']],
    ['對律師、警察的滿意度',['lawyerProtection','policeRespect']],
    ['法意識',['lawPowerful','lawHelpsWeak']]
  ];
  function sources() {
    // 各年度保留研究主頁與指定的結果檔案；逐題數據的原始出處仍保存在資料檔，
    // 不把舊次數表／問卷的頁碼誤套到新報告，也不因此更換圖表人數。
    return studies.map(([year,title,slug,url,format,label]) =>
      `<li class="tadels-source-year"><h3>${year}年</h3><div class="tadels-source-study"><a href="https://tadels.law.ncku.edu.tw/survey/${slug}/" target="_blank" rel="noopener"><span>${esc(title)}</span><span class="tadels-link-arrow" aria-hidden="true">↗</span></a></div><ul class="tadels-source-resources" role="list"><li>${reportLink(year,url,format,label)}</li></ul></li>`
    ).join('');
  }
  function render() {
    return `<div class="wrap page-head"><a href="#polls" data-go="polls">← 司法民調觀測站</a>
      <h1 class="page-title ccu-title">${title}</h1><p class="page-sub">${subtitle}</p></div>
      <section class="ccu-section"><div class="wrap"><div class="card">
      <h2>關於這項調查</h2>
      <p>「臺灣法律與社會變遷調查」是臺灣法實證研究資料庫推動的長期調查研究，透過不同期次的民意調查，了解民眾對法律制度、司法機關、法律專業人員及法律公平性的認知與評價，觀察法律與社會互動的變化。各年度主題與調查方式不同，並非逐年辦理相同問卷。</p>
      <h2>調查方法</h2>
      <p>本調查最近一次由國立政治大學選舉研究中心 Pollcracy Lab 線上調查實驗室於2024年4月30日至5月2日執行，使用 LimeSurvey 網路調查系統，完成1,050份20歲以上成人的有效樣本。樣本來自該中心歷次電話訪問後同意參與網路調查的受訪者資料庫，並非單純開放自願填答，各年度該題全體受詢問者，不限是否曾有法院或法律服務經驗。</p>
      <p class="meta">2019年與2024年訪問方式轉換，受訪對象及抽樣來源亦有差異，年度變化不宜全部解讀為民眾態度改變。</p>
      <details class="tadels-method-history"><summary>歷年調查方法差異</summary>
      <div class="tadels-methods"><table class="ccu-table" aria-label="歷年調查方法差異"><thead><tr><th scope="col">年度</th><th scope="col">方式</th><th scope="col">對象</th><th scope="col">樣本數</th><th scope="col">備註</th></tr></thead><tbody>
      <tr><th scope="row">2009</th><td>電訪</td><td>18歲以上</td><td>1,522</td><td></td></tr>
      <tr><th scope="row">2014</th><td>電訪</td><td>18歲以上</td><td>1,500</td><td></td></tr>
      <tr><th scope="row">2019</th><td>面訪</td><td>18歲以上</td><td>2,052</td><td></td></tr>
      <tr><th scope="row">2022</th><td>網路調查</td><td>成年民眾</td><td>1,000</td><td></td></tr>
      <tr><th scope="row">2023</th><td>面訪</td><td>18歲以上</td><td>2,082</td><td>正式樣本，不含101份預試樣本</td></tr>
      <tr><th scope="row">2024</th><td>網路調查</td><td>20歲以上</td><td>1,050</td><td>採歷次電訪後同意參與網調的名單</td></tr>
      </tbody></table></div></details>
      <h2>調查內容</h2>
      <p>2024年原始問卷分為法律基本問項、司法信賴、能源、原住民、科技與隱私、社群媒體訊息及一般基本問項等7部分。本頁節錄2009–2024年間可跨年度觀察的9項問題，未涵蓋原問卷全部題目。</p>
      <h2 id="tadels-sources">資料來源</h2>
      <ul class="tadels-source-list" role="list">${sources()}</ul>
      </div></div></section>
      ${chartGroups.map(([title,ids]) => `<section class="ccu-section"><div class="wrap"><h2 class="sec-title">${esc(title)}</h2>
      <div class="poll-grid tadels-grid">${ids.map(id => card(surveyData.series.find(series => series[0] === id))).join('')}</div></div></section>`).join('')}`;
  }
  function notesFor(id, selectedRow) {
    const labels = selectedRow.positiveResponseIndices.map(i => selectedRow.responses[i].label);
    const notes = [`${valueLabel(selectedRow)}為「${labels[0]}」及「${labels[1]}」人數合計占該題全體受詢問者的比例。分母含不知道、無意見與拒答，不含未受詢問的跳題樣本；以原始人數計算至小數一位。`];
    if (id === 'courtSatisfaction') notes.unshift('本題問題後，有以下說明文字：「包括訴訟處理的速度、法官態度，或是法院的設施等等。」');
    return notes;
  }
  function bind(root) {
    root.querySelectorAll('.tadels-card').forEach(card => {
      charts.bindDistribution(card, (panel, point, explaining) => {
        const row = surveyData.rows.find(r => r.seriesId === card.dataset.series && String(r.year) === point.dataset.year);
        if (!row) return;
        const header = `<div class="survey-detail-header"><button type="button" class="survey-source-button" data-survey-explain aria-pressed="${explaining}">${explaining ? '備註' : '詳細資料'}</button>${explaining ? '' : '<span class="survey-distribution-meta">' + row.year + '年｜調查樣本：' + row.sampleSize.toLocaleString() + ' 人｜' + esc(shortMethod(row)) + (row.questionCode ? '｜題號 ' + esc(row.questionCode) : '') + '</span>'}</div>`;
        if (explaining) {
          const notes = notesFor(row.seriesId,row), multiple = notes.length > 1, tag = multiple ? 'ol' : 'ul';
          panel.innerHTML = header + '<' + tag + ' class="survey-distribution-note survey-note-list' + (multiple ? '' : ' survey-note-single') + '">' + notes.map(note => '<li>' + esc(note) + '</li>').join('') + '</' + tag + '>';
        } else {
          const visibleResponses = row.responses.filter((response,index) => !row.hiddenResponseIndices?.includes(index));
          panel.innerHTML = header + charts.distribution(visibleResponses.map(response => ({
            label:response.label,count:response.count,
            percentage:typeof response.count === 'number' ? response.count / row.sampleSize * 100 : null
          })));
        }
      });
    });
  }
  function preview() {
    const series = surveyData.series.find(series => series[0] === 'courtSatisfaction');
    const rows = chartRows(series[0]), latest = rows[rows.length - 1], previous = rows[rows.length - 2];
    return charts.card(rows,'value',esc(series[1]),series[3],{
      min:0,max:100,ticks:[0,25,50,75,100],className:'ccu-preview',
      questionText:esc(titleOf(latest)),valueLabel:valueLabel(latest),descriptionId:'tadels-preview-values',
      comparisonLabel:'較前次調查',comparisonDelta:percentage(latest) - percentage(previous),
      comparisonUnit:' 個百分點',comparisonVerb:true
    });
  }
  return {title,subtitle,render,bind,preview};
}

export const page = createPage();
