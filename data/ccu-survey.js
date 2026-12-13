/* 僅收錄使用者指定之107–114年度公開研究結果；年度為研究所屬年度。
   112年度固定採2024年1月、1,804人版本。每列來源見 reports 及 supplementarySources。
   原始百分比不四捨五入。死刑拆分取各年度原始研究頁；2023取下列補充新聞，
   其拆分僅公布一位小數（62.7、23.1），合計仍保留來源公布85.83，不反推拆分精度。 */
export const surveyData = {
  rows: [
    {year:2018, rocYear:107, neighborhoodSafety:91.3, policeSatisfaction:77.5, judgeFairness:21.9, antiDrugSatisfaction:48.6, antiFraudSatisfaction:51.0, completelyOpposeAbolition:53.0, conditionallyOpposeAbolition:26.6, opposeDeathPenaltyAbolition:79.6},
    {year:2019, rocYear:108, neighborhoodSafety:88.0, policeSatisfaction:89.0, judgeFairness:36.4, antiDrugSatisfaction:66.3, antiFraudSatisfaction:72.4, completelyOpposeAbolition:46.3, conditionallyOpposeAbolition:31.1, opposeDeathPenaltyAbolition:77.4},
    {year:2020, rocYear:109, neighborhoodSafety:87.9, policeSatisfaction:85.4, judgeFairness:26.7, antiDrugSatisfaction:63.4, antiFraudSatisfaction:66.7, completelyOpposeAbolition:45.1, conditionallyOpposeAbolition:31.7, opposeDeathPenaltyAbolition:76.8},
    {year:2021, rocYear:110, neighborhoodSafety:88.0, policeSatisfaction:82.5, judgeFairness:33.1, antiDrugSatisfaction:63.2, antiFraudSatisfaction:62.0, completelyOpposeAbolition:43.6, conditionallyOpposeAbolition:32.7, opposeDeathPenaltyAbolition:76.3},
    {year:2022, rocYear:111, neighborhoodSafety:83.1, policeSatisfaction:73.1, judgeFairness:32.8, antiDrugSatisfaction:55.3, antiFraudSatisfaction:46.7, completelyOpposeAbolition:62.1, conditionallyOpposeAbolition:25.7, opposeDeathPenaltyAbolition:87.8},
    {year:2023, rocYear:112, neighborhoodSafety:88.8, policeSatisfaction:82.86, judgeFairness:33.24, antiDrugSatisfaction:50.58, antiFraudSatisfaction:37.62, completelyOpposeAbolition:62.7, conditionallyOpposeAbolition:23.1, opposeDeathPenaltyAbolition:85.83},
    {year:2024, rocYear:113, neighborhoodSafety:93.7, policeSatisfaction:88.86, judgeFairness:45.8, antiDrugSatisfaction:62.53, antiFraudSatisfaction:45.66, completelyOpposeAbolition:66.01, conditionallyOpposeAbolition:21.96, opposeDeathPenaltyAbolition:87.97},
    {year:2025, rocYear:114, neighborhoodSafety:92.1, policeSatisfaction:85.95, judgeFairness:32.95, antiDrugSatisfaction:55.43, antiFraudSatisfaction:41.31, completelyOpposeAbolition:66.91, conditionallyOpposeAbolition:17.76, opposeDeathPenaltyAbolition:84.67}
  ],
  reports: [
    {year:2018, dates:'2019/01/23–01/25', sample:1802, id:131, index:3},
    {year:2019, dates:'2020/01/30–01/31、02/05–02/06', sample:1832, id:132, index:1},
    {year:2020, dates:'2021/01/11–01/12', sample:1835, id:215, index:1},
    {year:2021, dates:'2022/01/25–01/27', sample:1824, id:432, index:1},
    {year:2022, dates:'2023/01/13–01/16', sample:1806, id:1116, index:1, lang:'en'},
    {year:2023, dates:'2024/01/07–01/12', sample:1804, id:1995, index:2, differentVersion:true},
    {year:2024, dates:'2025/01/19–01/20', sample:1892, id:2457, index:2},
    {year:2025, dates:'2026/01/13–01/14', sample:1802, id:2458, index:1}
  ],
  seriesUrl:'https://deptcrc.ccu.edu.tw/index.php?option=module&lang=cht&task=showlist&id=118&index=1',
  supplementarySources: [
    ['中正大學112年度調查新聞（死刑態度拆分比例）','https://www.ccu.edu.tw/p/406-1000-53397,r981.php?Lang=zh-tw'],
  ]
};
