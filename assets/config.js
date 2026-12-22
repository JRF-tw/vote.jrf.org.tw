/* =========================================================
   網站設定：上線前只需要改這個檔案
   ========================================================= */
export const config = {
  year: 2026,                              // 目前回顧的年度（對應 data/events.js 裡的年度）
  get siteName() { return `${this.year}年度司法大事紀`; },
  ballotVersion: "official-20261222",      // 正式投票輪次；一般更新請勿更動，以免重設已送出狀態。
  minPicks: 1,                             // 送出時至少幾件
  maxPicks: 7,                             // 送出時最多幾件
  deadline: "2026-12-31T23:59:59+08:00",   // 圈選截止時間（過了就不能再送出）
  announce: "2027 年 1 月",                 // 年度票選結果公布時間（顯示用文字）
  pollsUpdated: "2026/11/07",               // 司法民調目錄的資料整理日期
  siteUrl: "https://vote.jrf.org.tw/",     // 正式網址（分享圖卡會印出）
  logo: "images/JRF-Logo.png",             // 頁首左側網站 LOGO
  devPreview: false,                       // true＝設計預覽模式（顯示圖片預留文字、示意連結），正式上線請保持 false

  /* Google 表單：網站把圈選預先填進表單，在新分頁開啟，民眾登入 Google 帳號後按「提交」。
     表單要開啟「收集電子郵件地址：已驗證」與「限制每人只能回覆 1 次」，由 Google 依帳號擋下重複送出與程式灌票。 */
  googleForm: {
    viewUrl: "https://docs.google.com/forms/d/e/1FAIpQLSeVv0Y7YC5aEJspfj3qvzWYJ5Fek9Gy0tY9iY7eAhucEhg9Ig/viewform",  // 表單網址（結尾是 /viewform）
    maxSelections: 7, // 與 Google 表單圈選題的回覆驗證一致
    picksEntry: "entry.1333646016" // 「圈選事件」題的代號
  }
};
