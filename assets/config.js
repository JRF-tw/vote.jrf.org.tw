/* =========================================================
   網站設定：上線前只需要改這個檔案
   ========================================================= */
export const config = {
  year: 2026,                              // 目前回顧的年度（對應 data/events.js 裡的年度）
  get siteName() { return `${this.year}年度司法大事紀`; },
  ballotVersion: "official-20261222",      // 正式投票輪次；一般更新請勿更動，以免重設已送出狀態。
  minPicks: 1,                             // 送出時至少幾件
  maxPicks: 7,                             // 送出時最多幾件
  deadline: "2027-01-08T23:59:59+08:00",   // 圈選截止時間（過了就不能再送出）
  announce: "2027 年 1 月 11 日",                 // 年度票選結果公布時間（顯示用文字）
  pollsUpdated: "2026/11/07",               // 司法民調目錄的資料整理日期
  siteUrl: "https://vote.jrf.org.tw/",     // 正式網址（分享圖卡會印出）
  logo: "images/JRF-Logo.png",             // 頁首左側網站 LOGO
  devPreview: false,                       // true＝設計預覽模式（顯示圖片預留文字、示意連結），正式上線請保持 false

  /* Google 表單：網站直接傳送圈選與 Email，不需登入或開啟表單頁。
     設定方式見 README.md 的「投票與部署維護」。 */
  googleForm: {
    action: "https://docs.google.com/forms/d/e/1FAIpQLSeVv0Y7YC5aEJspfj3qvzWYJ5Fek9Gy0tY9iY7eAhucEhg9Ig/formResponse",  // 表單接收網址
    maxSelections: 7, // 與 Google 表單圈選題的回覆驗證一致
    picksEntry: "entry.1333646016", // 「圈選事件」題的代號
    emailEntry: "entry.318762976"  // 第二題「E-mail」簡答題的代號
  }
};
