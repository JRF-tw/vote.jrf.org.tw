# 年度司法大事紀

民間司法改革基金會（司改會）每年整理當年度台灣重要的司法事件，邀請大家一起回顧，並圈選出心中最重要的幾件。

網站：https://vote.jrf.org.tw/

## 網站內容

- **票選年度司法大事**：在 3D 新聞球探索司法事件，也可以依月份瀏覽。圈選時不限件數，選定 1～7 件即可送出。
- **年度票選結果**：圈選截止後，公布「大家心中的年度大事」與「司改會評選」的對照。
- **司法民調**：整理司法院、中正大學犯罪研究中心及臺灣法律與社會變遷調查的司法相關民調，附原始出處。中正大學調查專頁位於 `/#ccu-survey`，提供2018–2025年六項指標的互動圖表、年度數據及來源。

## 圈選資料怎麼處理

在資料夾選定 1～7 件後，開啟確認視窗，填寫 Email 即可送出，不需要登入或跳到 Google 表單。Email 必填，並檢查基本格式（例如 name@example.com），只用來核對是否重複投票及寄送結果通知，結果公布後刪除。每人限投一次。網站使用瀏覽器儲存空間與 Cookie 記住本輪投票狀態。

## 免責聲明

事件內容依公開的新聞報導、判決與官方資料整理，不是法律意見。尚未判決確定的案件，被告依法推定無罪；列入大事紀不代表司改會認定任何人有罪。年度票選結果是參與者自願圈選的統計，不是抽樣民調。事件圖片引用自各媒體報導，版權屬原媒體，網站上標有出處與原文連結；權利人如不同意使用，請與我們聯絡。

## 技術

網站使用原生 JavaScript 模組與靜態 HTML、CSS，可直接部署到 GitHub Pages。圈選資料與 Email 由 Google 表單接收，並存於司改會的試算表。

| 路徑 | 內容 |
| --- | --- |
| `index.html` | 網站入口 |
| `assets/app.js`、`assets/site/navigation.js` | 啟動網站、分頁導覽，並串接各功能 |
| `assets/site/event-catalog.js`、`review.js`、`event-detail.js` | 事件索引、時間軸及詳情 |
| `assets/site/ballot.js`、`folder.js`、`tray.js` | 圈選狀態、表單送出、資料夾及清單 |
| `assets/site/results.js`、`result-card.js` | 年度排名、個人圈選結果及分享圖卡 |
| `assets/exhibition.js`、`exhibition-journey.js`、`photo-sphere.js` | 首頁展區、開場轉場及新聞球 |
| `assets/site/reading.js` | 民調目錄、關於與捐款頁 |
| `assets/config.js` | 年度、投票及網站設定 |
| `data/events.js` | 各年度事件、相關新聞與結果 |
| `assets/event-topics.js` | 事件標籤色彩與圈選後的關注類型 |
| `data/ccu-survey.js` | 中正大學107–114年度六項調查數據、訪問資訊與來源 |
| `assets/ccu-survey.js` | 中正大學調查專頁與預覽 |
| `assets/survey-charts.js` | 調查共用圖卡、折線、標籤避讓與問法斷線 |
| `data/judicial-yuan-survey.js` | 司法院105–114年12項正、負向比率與問法斷點 |
| `assets/judicial-yuan-survey.js` | 司法院調查詳情（`/#judicial-yuan-survey`）、受訪資格說明與提示互動 |
| `data/tadels-survey.js`、`assets/tadels-survey.js` | 臺灣法律與社會變遷調查資料與專頁 |
| `images/` | 事件圖片與社群分享縮圖 |
| `tests/` | 事件與投票的自動檢查 |

本機預覽：在專案資料夾執行 `python3 -m http.server`，再打開 http://localhost:8000/。
也可以使用 VS Code 的「預覽網站」工作，連接埠為 4173。

## 圖片維護

- 2026 年事件圖片放在 `images/2026/`，檔名對應網站事件編號並補兩位數，例如 `01.png`。事件依最早主要新聞日期排序；`wordCode` 保留匯入時的 Word 原始編號。
- 圖片路徑填在 `data/events.js` 的 `image`；來源填在 `imageSource:["名稱","網址"]`。沒有來源網址時可留空，不自行補上推測的出處。
- 首次出現的事件預設顯示 3:2 圖片；直式原圖可設定 `imageRatio:"original"`，也支援 `2:3`、`4:5`、`5:4`、`9:16`。圖片與來源總高度不超過文字區；重複事件使用橫式裁切，省略來源標籤。
- 完整回顧彈窗保留圖片比例，最高 450px，來源標籤位於右下角。
- 目前事件圖片保留匯入時的原始 PNG。新增圖片建議使用適當壓縮的 JPG 或 WebP；更換格式時同步更新事件路徑與對應的縮圖。展區縮圖使用 `images/2026/thumbs/NN.jpg`，詳情沿用原圖。
- `images/JRF-Logo.png` 為網站標誌；`images/vote.svg` 為 SVG 網站圖示，`images/vote.png`（192×192）供 PNG 網站圖示與 Apple 觸控圖示共用。
- `images/og-image.jpg`（1600×900）為社群分享縮圖。

## 投票與部署維護

- 網站設定集中在 `assets/config.js`：年度、送出所需件數、截止日、公布時間、正式網址與 Google 表單欄位代號。
- Google 表單接收網址使用 `googleForm.action`；圈選題與 Email 題的代號分別設定在 `picksEntry`、`emailEntry`。圈選題使用核取方塊，選項須與事件 `code` 完全相同，目前為 `1` 至 `28`，不補零。表單設定須將圈選題設為必填，並設定最多選取 7 件。若先前設定為 5 件，須在新版上線前調整。
- 2026-12-14 檢查公開表單時，圈選題仍限制最多 5 件，選項只有 `01` 至 `22`。上線前須同步件數和選項，並確認回覆試算表能收到新版網站的資料。
- 表單不要求登入，不自動收集電子郵件；Email 由網站傳送至獨立簡答題。不要另加其他必填題目。
- 網站依「年度＋`ballotVersion`」記住瀏覽器是否已投票。一般推送維持版本不變；只有確定重新開放一輪投票才更換版本，Google 表單既有回覆不會隨之刪除。
- 背景請求完成不代表已確認寫入表單，實際收件須由管理者在回覆試算表確認。
- 司法民調各專頁使用對應資料檔；目錄的資料整理日期設定在 `assets/config.js` 的 `pollsUpdated`。
- Cloudflare 安全標頭的設定見 `docs/Cloudflare安全標頭.md`。
- GitHub Pages 改用 GitHub Actions 部署（`.github/workflows/pages.yml`），只上傳網站需要的檔案；設計稿、測試與文件不會公開。網域、分享圖片或網站圖示變動時，同步檢查 `index.html` 與 `robots.txt`。

## 搜尋引擎與文字版頁面

互動網站的內容由 JavaScript 產生，搜尋引擎與 AI 爬蟲不一定讀得到。`scripts/build-static.mjs` 用同一份資料產生有真實網址的靜態頁：`/2026/`（事件總覽）、`/2026/events/NN/`（各事件）、`/polls/` 與三份民調頁、`/about/`，同時更新 `sitemap.xml` 與 `llms.txt`。

改了 `data/`、民調資料或 `assets/site/reading.js` 的文字後，執行 `node scripts/build-static.mjs`；`npm test` 會檢查靜態頁是否與資料同步。

## 聯絡

內容有誤或想提供建議，歡迎透過 [司改會官網](https://www.jrf.org.tw/) 與我們聯絡，或在本儲存庫開 issue。

中正大學調查維護：112年度固定使用2024年1月訪問1,804人的版本，不混用3,001人版本；年度依報告所屬年度標示。新增年度前須確認六項原始數值、研究版本及來源，不自動延伸序列。

執行 `npm test` 或 `node --test tests/*.test.cjs` 可檢查網站功能，測試只使用 Node.js 內建模組。

司法院調查維護：使用報告公布的加權後正、負向合計，不以100減正向比例推算負向。第一組僅109–114年；`punish` 的110年前、`independent` 的109／111／113年前依問法斷線；`null` 不繪製資料點、不跨缺值連線。
