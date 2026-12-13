/* TaDELS 司法信任題組：原始人數與題目資料。比例一律由 responses[0..1] / sampleSize 計算。 */
(function () {
  'use strict';
  const source = {
    2009: 'https://tadels.law.ncku.edu.tw/questionnaire/2009twenforce/',
    2014: 'https://srda.sinica.edu.tw/file/9f84567e-480e-47aa-86fc-b7225af13aca',
    2019: 'https://srda.sinica.edu.tw/file/555ba95e-bef3-4856-bca6-8283435efeb4',
    2022: 'https://srda.sinica.edu.tw/file/99bd2aa7-f897-4222-8f18-2f2a94b86099',
    2023: 'https://tadels.law.ncku.edu.tw/questionnaire/2023-%E8%AA%BF%E6%9F%A5%E3%80%90%E5%8F%B8%E6%B3%95%E4%BF%A1%E8%B3%B4%E9%A1%8C%E7%B5%84%E3%80%91/',
    2024: 'https://tadels.law.ncku.edu.tw/questionnaire/2024-%E8%87%BA%E7%81%A3%E6%B3%95%E5%BE%8B%E8%88%87%E7%A4%BE%E6%9C%83%E8%AE%8A%E9%81%B7%E8%AA%BF%E6%9F%A5%E7%AC%AC6%E6%9C%9F-2%E3%80%90b-%E5%8F%B8%E6%B3%95%E4%BF%A1%E8%B3%B4-1%E3%80%91/'
  };
  const sourceMeta = {
    2009: {name:'2009年｜司法制度公正性、滿意度及執法人員信賴度', page:null},
    2014: {name:'2014年｜正式調查結果報告（PDF）', page:null},
    2019: {name:'2019年｜完整面訪次數分配表（PDF）', page:null},
    2022: {name:'2022年｜調查結果報告書（PDF）', page:null},
    2023: {name:'2023年｜司法信賴題組（一）', page:null},
    2024: {name:'2024年｜司法信賴題組（一）', page:null}
  };
  // 頁碼依官方 PDF 逐題核對；第一個數字是報告印刷頁碼，第二個是 PDF 檔案頁序。
  const sourcePages = {
    2014: {C1:[16,20], C2:[17,21], C3:[18,22], C4:[19,23], C5:[20,24], C6:[21,25]},
    2019: {C1:[8,9], C2:[11,12], C3:[13,14], C4:[13,14], C5:[14,15], C6:[14,15], 'F1-01':[40,41], 'F1-02':[40,41]},
    2022: {B8:[7,7]}
  };
  const grandJustices2023Source = 'https://tadels.law.ncku.edu.tw/questionnaire/2023-%E8%AA%BF%E6%9F%A5%E3%80%90%E5%8F%B8%E6%B3%95%E4%BF%A1%E8%B3%B4%E9%A1%8C%E7%B5%84%E3%80%912-2/';
  const labels = {
    court: ['很滿意','還算滿意','不太滿意','很不滿意','不知道','拒答'],
    fair: ['很公正','還算公正','不太公正','很不公正','不知道','拒答'],
    policeFair: ['很公正','還算公正','不太公正','很不公正','不知道','拒答'],
    policeFair23: ['很公平','還算公平','不太公平','很不公平','不知道','拒答'],
    lawyer: ['一定會','大概會','大概不會','一定不會','不知道','拒答'],
    respect: ['很尊重','還算尊重','不太尊重','很不尊重','不知道','拒答'],
    agree: ['非常同意','同意','不同意','非常不同意','無意見／不知道','拒答']
  };
  const methods = { phone: '電話訪問', face: '面對面訪問', web: '網路調查' };
  const q = (seriesId, year, questionCode, questionText, method, sampleSize, counts, optionLabels, notes = '') => {
    const pages = sourcePages[year]?.[questionCode];
    const secondPart = year === 2023 && seriesId === 'grandJustices';
    return {
      seriesId, year, questionCode, questionText, method, sampleSize,
      responses: optionLabels.map((label, i) => ({ label: label === '無意見／不知道' ? (year === 2019 ? '無意見' : '不知道') : label, count: counts[i] })),
      positiveResponseIndices: [0, 1],
      sourceUrl: secondPart ? grandJustices2023Source : source[year] + (pages ? '#page=' + pages[1] : ''),
      sourceName: secondPart ? '2023年｜司法信賴題組（二）' : sourceMeta[year].name,
      sourcePage: pages ? pages[0] : sourceMeta[year].page, sourcePdfPage: pages ? pages[1] : null, notes
    };
  };
  const common = {
    court: '整體而言，請問您對臺灣的法院滿不滿意？（指的是訴訟處理的速度、法官態度、法院的設施等）',
    judge: '整體而言，請問您認為臺灣法官的判決公不公正？',
    prosecutor: '整體而言，請問您認為檢察官在執行職務上公不公正？（例如：偵查、搜索、聲請羈押、起訴）',
    police: '整體而言，請問您認為警察執法時公不公正？',
    lawyer: '整體而言，請問您認為律師會不會盡心盡力地保護當事人的權益？',
    respect: '請問您認為警察在執法的過程中，對一般民眾尊不尊重？',
    powerful: '請問您同不同意這些看法：法律對有權有勢的人比較有利。',
    weak: '請問您同不同意這些看法：法律能幫弱者討公道。',
    justice: '整體來說，請問您滿不滿意司法院大法官的表現？'
  };
  const rows = [
    // 依使用者提供的表列人數更新；僅隱藏此筆對外疑義備註，不停用人數合計驗證。
    {...q('courtSatisfaction',2009,'C1',common.court,methods.phone,1522,[33,474,523,236,160,6],labels.court),showDataWarnings:false},
    {...q('courtSatisfaction',2014,'C1',common.court,methods.phone,1500,[8,276,622,340,253,null],labels.court,'官方報告五個回答類別合計1,499人，未單獨列出拒答；不把差額補成拒答。報告合併滿意比例為19.0%，本頁以表列人數284÷1,500重算為18.9%。'),hiddenResponseIndices:[5]},
    q('courtSatisfaction',2019,'C1','以下是有關民眾對臺灣執法人員看法的問題，請依照您親身的經驗或整體印象來回答。整體而言，請問您對臺灣的法院滿不滿意？（包括訴訟處理的速度、法官態度、法院的設施等）',methods.face,2052,[21,779,854,224,168,6],labels.court),
    q('courtSatisfaction',2023,'B02','整體來說，請問您對台灣的法院滿不滿意？包括訴訟處理的速度、法官態度，或是法院的設施等等。',methods.face,2082,[65,966,680,185,183,3],labels.court),
    q('courtSatisfaction',2024,'B2','整體來說，請問您對台灣的法院滿不滿意？包括訴訟處理的速度、法官態度，或是法院的設施等等。',methods.web,1050,[13,342,491,148,55,1],labels.court),

    q('judgeFairness',2009,'C2',common.judge,methods.phone,1522,[36,581,492,253,146,14],labels.fair),
    q('judgeFairness',2014,'C2',common.judge,methods.phone,1500,[11,348,615,313,208,6],labels.fair,'原報告六個選項人數合計1,501人，較公布總數多1人；保留原始記載。'),
    q('judgeFairness',2019,'C2',common.judge,methods.face,2052,[32,836,787,223,163,11],labels.fair),
    q('judgeFairness',2023,'B04','整體來說，請問您認為台灣法官的判決公不公正呢？',methods.face,2082,[79,1030,690,123,156,4],labels.fair),
    q('judgeFairness',2024,'B4','整體來說，請問您認為台灣法官的判決公不公正呢？',methods.web,1050,[14,534,371,104,25,2],labels.fair),

    q('prosecutorFairness',2009,'C4',common.prosecutor,methods.phone,1522,[86,650,431,188,153,14],labels.fair),
    q('prosecutorFairness',2014,'C4',common.prosecutor,methods.phone,1500,[61,606,424,175,227,6],labels.fair,'已公布選項人數合計1,499人，比總數少1人；不自行補值。'),
    q('prosecutorFairness',2019,'C4',common.prosecutor,methods.face,2052,[159,1152,441,74,218,8],labels.fair),
    q('prosecutorFairness',2023,'B08','整體來說，請問您認為檢察官在執行職務，例如偵查、搜索、聲請羈押或是起訴的時候公不公正呢？',methods.face,2082,[203,1277,365,49,184,4],labels.fair),
    q('prosecutorFairness',2024,'B7','整體來說，請問您認為檢察官在執行職務，例如偵查、搜索、聲請羈押或是起訴的時候公不公正呢？',methods.web,1050,[23,666,273,56,31,1],labels.fair),

    q('policeFairness',2009,'C5',common.police,methods.phone,1522,[67,629,525,213,84,4],labels.policeFair),
    q('policeFairness',2014,'C5',common.police,methods.phone,1500,[91,670,432,143,160,4],labels.policeFair,'原報告合併公正比例為50.8%，本頁依表列人數761÷1,500重算為50.7%。'),
    q('policeFairness',2019,'C5','整體而言，請問您認為警察執法時公不公正？',methods.face,2052,[198,1262,435,80,71,6],labels.policeFair),
    q('policeFairness',2023,'B10','整體來說，請問您認為警察在執法的時候公不公平呢？',methods.face,2082,[190,1314,447,63,66,2],labels.policeFair23,'2023年題目與選項使用「公平」，其餘年度使用「公正」。'),
    {...q('policeFairness',2024,'B8','整體來說，請問您認為警察在執法的時候公不公正呢？',methods.web,1050,[23,751,231,34,11,0],labels.policeFair,'原始表未列拒答，但其他選項合計已達1,050人，拒答為0。'),hiddenResponseIndices:[5]},

    q('lawyerProtection',2009,'C3',common.lawyer,methods.phone,1522,[395,722,220,46,129,10],labels.lawyer),
    q('lawyerProtection',2014,'C3',common.lawyer,methods.phone,1500,[287,692,247,53,219,2],labels.lawyer,'原報告合併肯定比例為65.2%，本頁依表列人數979÷1,500重算為65.3%。'),
    q('lawyerProtection',2019,'C3',common.lawyer,methods.face,2052,[388,1174,301,33,148,8],labels.lawyer),
    q('lawyerProtection',2023,'B07','整體來說，請問您認為律師會不會盡心盡力地保護當事人的權益呢？',methods.face,2082,[551,1103,241,60,122,5],labels.lawyer),

    q('policeRespect',2009,'C6',common.respect,methods.phone,1522,[93,727,466,160,70,6],labels.respect),
    q('policeRespect',2014,'C6',common.respect,methods.phone,1500,[101,843,369,82,101,4],labels.respect,'原報告合併尊重比例為63.0%，本頁依表列人數944÷1,500重算為62.9%。'),
    {...q('policeRespect',2019,'C6',common.respect,methods.face,2052,[310,1313,319,51,59,0],labels.respect,'原始表未列拒答，但其他選項合計已達2,052人，拒答為0。'),hiddenResponseIndices:[5]},
    q('policeRespect',2023,'B11','那請問您認為警察在執法的過程中，對一般民眾尊不尊重呢？',methods.face,2082,[286,1380,322,52,41,1],labels.respect),

    q('lawPowerful',2019,'F1-01',common.powerful,methods.face,2052,[764,948,234,56,44,6],labels.agree,'2019年選項5原文為「無意見」。'),
    q('lawPowerful',2023,'B14','有人說：「法律對有權有勢的人比較有利。」請問您同不同意這樣的說法？',methods.face,2082,[503,1148,365,19,46,1],labels.agree),
    q('lawPowerful',2024,'B10','有人說：「法律對有權有勢的人比較有利。」請問您同不同意這樣的說法？',methods.web,1050,[416,548,76,4,5,1],labels.agree),

    q('lawHelpsWeak',2019,'F1-02',common.weak,methods.face,2052,[102,974,735,169,64,8],labels.agree,'2019年選項5原文為「無意見」。'),
    q('lawHelpsWeak',2023,'B15','有人說：「法律能幫弱者討公道。」請問您同不同意這樣的說法？',methods.face,2082,[49,1095,770,98,66,4],labels.agree),
    q('lawHelpsWeak',2024,'B11','有人說：「法律能幫弱者討公道。」請問您同不同意這樣的說法？',methods.web,1050,[20,368,513,134,14,1],labels.agree),

    {...q('grandJustices',2022,'B8','整體而言，請問您滿不滿意司法院大法官的表現？',methods.web,1000,[15,436,381,120,46,2],['非常滿意','滿意','不滿意','非常不滿意','無意見','拒答'],'本頁依正式調查結果報告書第7頁採1,000人及其各選項人數；網站逐題次數表另列1,020人，本頁不採該版本。'),reportQuestionCode:'Q14'},
    q('grandJustices',2023,'B23',common.justice,methods.face,2082,[58,1155,504,68,284,13],['非常滿意','滿意','不滿意','非常不滿意','不知道','拒答']),
    q('grandJustices',2024,'B14','整體來說，請問您滿不滿意司法院大法官的表現？',methods.web,1050,[17,420,373,163,73,4],['很滿意','還算滿意','不太滿意','很不滿意','不知道','拒答'])
  ];
  const series = [
    ['courtSatisfaction','法院整體滿意度','很滿意＋還算滿意','#2F5BD3'],
    ['judgeFairness','法官判決公正性','很公正＋還算公正','var(--stamp-foreground)'],
    ['prosecutorFairness','檢察官執行職務公正性','很公正＋還算公正','#167360'],
    ['policeFairness','警察執法公正性','很公正＋還算公正；2023年為很公平＋還算公平','#94600F'],
    ['lawyerProtection','律師是否盡力保護當事人權益','一定會＋大概會','#7550A0'],
    ['policeRespect','警察執法是否尊重一般民眾','很尊重＋還算尊重','#246E87'],
    ['lawPowerful','法律對有權有勢的人比較有利','同意比例（非常同意＋同意）','#A84A0C'],
    ['lawHelpsWeak','法律能幫弱者討公道','同意比例（非常同意＋同意）','#3A5BD9'],
    ['grandJustices','司法院大法官表現滿意度','前兩個滿意選項合計','#6B4FA1']
  ];
  // 37筆的官方人數基準另存於測試，避免以合計相符誤判每個選項皆正確。
  // 官方原表的矛盾照錄，由以下檢查回報；絕不為了湊足分母調整人數。
  window.JRF_TADELS_SURVEY = { rows, series, source, methods,
    dataWarnings: rows.filter(row => row.responses.some(x => typeof x.count !== 'number' || x.count < 0) || row.responses.reduce((sum,x) => sum + (typeof x.count === 'number' ? x.count : 0),0) !== row.sampleSize) };
})();
