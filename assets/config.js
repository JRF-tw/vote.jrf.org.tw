/* =========================================================
   網站設定：上線前只需要改這個檔案
   ========================================================= */
export const config = {
  year: 2026,                              // 目前回顧的年度（對應 data/events.js 裡的年度）
  ballotVersion: "launch-1",               // 投票輪次；本次啟用新紀錄，不沿用測試紀錄。一般推送請勿更動。
  minPicks: 1,                             // 送出時至少幾件
  maxPicks: 7,                             // 送出時最多幾件
  deadline: "2026-12-31T23:59:59+08:00",   // 圈選截止時間（過了就不能再送出）
  announce: "2027 年 1 月",                 // 年度票選結果公布時間（顯示用文字）
  pollsUpdated: "2026/11/07",               // 司法民調目錄的資料整理日期
  siteUrl: "https://vote.jrf.org.tw/",     // 正式網址（分享圖卡會印出）
  logo: "images/JRF-Logo.png",             // 頁首左側網站 LOGO
  devPreview: false,                       // true＝設計預覽模式（顯示圖片預留文字、示意連結），正式上線請保持 false

  // 送出服務（Cloudflare Worker，見 worker/README.md）。兩個值都填上才會啟用，
  // 啟用後網站改經 Worker 做人機驗證與頻率限制，不再直接送 Google 表單。
  submit: {
    endpoint: "",          // 例："/api/submit"
    turnstileSiteKey: ""   // Cloudflare Turnstile 的 Site key（公開值）
  },

  // Google 表單只接收圈選事件。啟用送出服務後，這裡的 action 與 picksEntry 請清空，
  // 新表單的網址只存在 Worker 的密鑰裡。

  googleForm: {
    action: "https://docs.google.com/forms/d/e/1FAIpQLSeVv0Y7YC5aEJspfj3qvzWYJ5Fek9Gy0tY9iY7eAhucEhg9Ig/formResponse",  // 表單接收網址
    picksEntry: "entry.1333646016", // 「圈選事件」題的代號
    picksValueWidth: 2 // 表單選項為 01 至 28，送出時補足兩位數
  }
};
