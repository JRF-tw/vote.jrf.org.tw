# 2026年度司法大事紀

[民間司法改革基金會](https://www.jrf.org.tw/) 整理台灣年度司法事件，提供新聞回顧、年度票選及歷年司法民調。2026 年收錄 30 件事件、20 個主題，讀者可用新聞球、月份或主題瀏覽，選出 1～7 件事件送出。

[網站首頁](https://vote.jrf.org.tw/) · [直接票選](https://vote.jrf.org.tw/#vote) · [歷年司法大事](https://vote.jrf.org.tw/events/) · [司法民調觀測站](https://vote.jrf.org.tw/polls/)

## 本機預覽與測試

網站使用原生 JavaScript 模組、HTML 和 CSS，無須安裝前端套件。以下指令從專案根目錄執行，測試及靜態頁產生器使用 Node.js（部署環境為 Node.js 24）。

```sh
python3 -m http.server 4173
```

開啟 [本機首頁](http://localhost:4173/) 或 [本機投票區](http://localhost:4173/#vote)。也可執行 VS Code 的「預覽網站」工作。不要直接以檔案方式開啟 HTML，否則瀏覽器可能無法載入模組。

**本機預覽也會使用正式表單設定。** 測試送出流程時，使用測試表單或模擬網路請求，避免寫入正式選票。自動化測試不會送出真實選票。

```sh
node scripts/build-static.mjs          # 依目前資料重新產生靜態頁與索引
node scripts/build-static.mjs --check  # 只檢查是否同步，不寫入檔案
npm test                               # 執行全部測試，包含靜態頁同步檢查
```

## 網站架構

首頁是互動版，使用網址中的 `#` 切換畫面。事件、民調與關於頁另外產生完整 HTML，讓讀者可以直接分享網址，也讓搜尋引擎不執行 JavaScript 就能讀到內容。

| 網址 | 內容 |
| --- | --- |
| `/`、`/#vote` | 首頁開場、直接進入新聞球投票區 |
| `/#result` | 個人圈選結果或年度票選結果 |
| `/events/` | 歷年司法大事總覽，依年份由新到舊排列 |
| `/events/2026/` | 年度文字版事件列表 |
| `/events/2026/29/` | 個別事件範例，末段為兩位數事件編號 |
| `/polls/` | 司法民調觀測站 |
| `/polls/ccu/` | 中正大學臺灣民眾對司法與犯罪防制滿意度調查 |
| `/polls/judicial-yuan/` | 司法院一般民眾對司法認知調查 |
| `/polls/tadels/` | 臺灣法律與社會變遷調查 |
| `/about/` | 活動緣起、票選規則、隱私與聯絡資訊 |

### 要修改哪裡？

| 維護項目 | 來源 |
| --- | --- |
| 首頁、預載圖片、社群分享資訊、無 JavaScript 時的導覽 | [index.html](./index.html) |
| 年度、網站名稱、截止日、公布時間、票數限制、Google 表單 | [assets/config.js](./assets/config.js) |
| 啟動、網址切換、頁首與頁尾 | [app.js](./assets/app.js)、[navigation.js](./assets/site/navigation.js)、[shell.js](./assets/site/shell.js) |
| 首頁展區、開場轉場、新聞球 | [exhibition.js](./assets/exhibition.js)、[exhibition-journey.js](./assets/exhibition-journey.js)、[photo-sphere.js](./assets/photo-sphere.js) |
| 事件資料、新聞來源、年度結果、主題分類 | [data/events.js](./data/events.js)、[event-topics.js](./assets/event-topics.js) |
| 事件排序與編號、彈窗、共用新聞時間軸 | [event-catalog.js](./assets/site/event-catalog.js)、[event-detail.js](./assets/site/event-detail.js)、[event-markup.js](./assets/site/event-markup.js) |
| 圈選、送出投票、結果與分享圖卡 | [ballot.js](./assets/site/ballot.js)、[folder.js](./assets/site/folder.js)、[results.js](./assets/site/results.js)、[result-card.js](./assets/site/result-card.js) |
| 民調目錄、關於及捐款內容 | [reading.js](./assets/site/reading.js) |
| 全站、展區、轉場與靜態頁樣式 | [style.css](./assets/style.css)、[exhibition.css](./assets/exhibition.css)、[exhibition-journey.css](./assets/exhibition-journey.css)、[static-page.css](./assets/static-page.css) |
| 靜態頁共用版型、網址、搜尋索引 | [scripts/build-static.mjs](./scripts/build-static.mjs) |

**不要逐頁修改產生的 HTML。** [events/](./events/)、[polls/](./polls/)、[about/](./about/)、[sitemap.xml](./sitemap.xml) 與 [llms.txt](./llms.txt) 都由產生器輸出。修改來源後重新產生，將來源、圖片和產出一起提交。根目錄的首頁不由產生器覆寫。

## 新增或更新事件

1. 在 [data/events.js](./data/events.js) 的對應年度編輯事件。保留字串格式的 `code`、原稿編號 `wordCode`、標題、主題、摘要、回顧及新聞資料。摘要與回顧以換行分段。
2. 新聞逐筆填入 `date`（YYYY/MM/DD）、`title`、`media` 及原始 HTTPS 網址 `url`。Word 表格的超連結可能藏在媒體名稱內，匯入後請逐筆核對。以 `key: true` 標記主要新聞；事件以最早主要新聞日期排序，未標記時採第一筆。確認顯示編號、事件代碼和表單選項一致，避免既有選票對錯事件。
3. 原圖放在 [images/2026/](./images/2026/)，例如 `29.png`。填入 `image`、實際像素尺寸 `imageWidth`、`imageHeight` 及 `imageSource: ["來源名稱", "網址"]`。來源無網址時留空，不推測補寫。預設比例為 3:2，也可用 `imageRatio: "original"` 保留原比例。清單縮圖預設取用 `images/2026/thumbs/NN.jpg`；沒有專用縮圖時，用 `imageThumbnail` 指向現有圖片。
4. 新增主題時，在 [event-topics.js](./assets/event-topics.js) 將標籤歸入一個關注類型，核對篩選件數、顏色與結果圖卡。更新首頁文字版事件總數及 Google 表單選項。
5. 重新產生靜態頁並執行測試。預覽新聞球、月份、主題、事件彈窗、文字版、票選清單和分享圖卡，確認圖片與新聞連結正常。

換年度時，在事件資料保留舊年度，新增年度資料並切換設定的 `year`。歷年總覽會列出有事件的年度。另核對首頁開場、網站名稱、年份文字、圖片路徑、表單、截止及公布時間，不要只改年份設定。

## 投票、隱私與結果公布

在「送出投票」視窗中可核對或移除事件，按「送出投票」後，網站把圈選預先填進 Google 表單並在新分頁開啟。民眾登入 Google 帳號，在表單按「提交」才算完成，再回到網站按「我已經送出了」。表單收集已驗證的 E-mail，每個 Google 帳號限投一次，由 Google 擋下重複投票與程式灌票。依網站隱私說明，E-mail 僅用於核對重複投票和寄送結果通知，不公開，結果公布後刪除。

- **表單對應**：`googleForm.viewUrl` 指向表單的 `/viewform`；`picksEntry` 對應核取方塊題（2026 年需包含 `01`～`30`），網站預先填入時把事件代碼補為兩位數。
- **表單設定**：「設定 → 回覆」的「收集電子郵件地址」選「已驗證」，開啟「限制每人只能回覆 1 次」。表單不要另加 E-mail 簡答題或其他必填題，否則民眾登入後還得再手動填寫。
- **件數限制**：目前送出範圍為 1～7 件。調整時核對 `minPicks`、`maxPicks`、`googleForm.maxSelections` 及表單回覆驗證。
- **重複投票**：瀏覽器以年度和 `ballotVersion` 區分投票輪次，用 localStorage 和 Cookie 記錄狀態，不能跨裝置辨識同一人。一般更新不要更換版本；更換版本也不會清除 Google 表單既有回覆。
- **收件確認**：網站看不到民眾有沒有在表單按「提交」，「已送出」是依民眾按「我已經送出了」記錄的。票數以表單回覆為準。
- **App 內建瀏覽器**：Facebook、Instagram、LINE 等 App 內建的瀏覽器常無法登入 Google。LINE 會加上 `openExternalBrowser=1` 改用手機預設瀏覽器開啟，其他 App 會在視窗中提示。
- **截止與公布**：超過 `deadline` 或年度資料的 `status` 為 `"closed"` 時停止收票。截止不會自動結算。核對結果後填入 `final.voters`、`final.votes` 和 `jrfTop`，並將 `status` 設為 `"closed"`。確認年度排名、司改會評選及個人清單顯示正確。`announce` 僅控制公告文字。

## 更新司法民調

各調查的原始數據與頁面程式分開維護。目錄及互動版入口在 [reading.js](./assets/site/reading.js)，共用圖表在 [survey-charts.js](./assets/survey-charts.js)，靜態頁由 [static-survey.js](./assets/static-survey.js) 接上互動功能。對外網址使用 `/polls/…/`，內部識別碼仍保留 `-survey`。

| 調查 | 資料與頁面 | 核對重點 |
| --- | --- | --- |
| 中正大學 | [資料](./data/ccu-survey.js)／[頁面](./assets/ccu-survey.js) | 112 年度採 2024 年 1 月訪問 1,804 人的版本，不混用 3,001 人版本。按報告所屬年度標示，新增前核對六項原始數值、研究版本與出處。 |
| 司法院 | [資料](./data/judicial-yuan-survey.js)／[頁面](./assets/judicial-yuan-survey.js) | 採報告加權後正、負向合計，不用 100 減正向推算負向。第一組僅 109～114 年；`punish` 在 110 年前、`independent` 在 109、111、113 年前依問法斷線。`null` 不畫點、不跨缺值連線。 |
| 臺灣法律與社會變遷調查 | [資料](./data/tadels-survey.js)／[頁面](./assets/tadels-survey.js) | 按各題實際調查年份核對題號、訪問方式、樣本數、回答分布及原始報告。 |

更新後同步檢查 `pollsUpdated`、民調目錄的指標數與年份、首頁文字版連結、產生器中的調查期間及來源。重新產生靜態頁並測試桌機與手機圖表。

## 部署

在 GitHub 的 **Settings → Pages → Build and deployment** 選擇 **GitHub Actions**。推送至 `main` 或手動執行 [Deploy site](./.github/workflows/pages.yml) 後，工作流程先執行測試及靜態頁同步檢查，再組裝並部署網站。流程不會替未提交的靜態頁補做更新。

部署只包含首頁、[CNAME](./CNAME)、[robots.txt](./robots.txt)、網站地圖、AI 索引，以及 `assets/`、`data/`、`images/`、`events/`、`polls/`、`about/`。新增頂層公開目錄時須同步更新部署清單。原稿、測試和維護文件不會上傳至 Pages。

變更網域或分享圖片時，核對 `siteUrl`、CNAME、首頁 canonical、社群標籤、[預設分享圖](./images/og-image.jpg) 與 robots.txt。部署後確認正式網址、事件詳情及三份民調能直接開啟。

## Cloudflare 安全標頭

GitHub Pages 無法直接自訂 HTTP 回應標頭。網站流量經 Cloudflare 代理時，可在 `jrf.org.tw` 的 **Rules → Transform Rules → Modify Response Header** 新增規則，僅套用於 `http.host eq "vote.jrf.org.tw"`。以下是建議設定，不代表線上已啟用。

| 回應標頭 | 值 |
| --- | --- |
| `Strict-Transport-Security` | `max-age=31536000` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=()` |
| `X-Frame-Options` | `DENY` |
| `Content-Security-Policy-Report-Only` | 以下整行策略 |

```text
default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

- **先確認 HTTPS 正常再啟用 HSTS**。上述設定會讓瀏覽器在一年內只以 HTTPS 連線至此主機。
- **先觀察再強制執行**。建議先用 Report-Only 觀察一週，在瀏覽器開發者工具檢查違規訊息。此範例沒有設定集中回報端點。確認正常後，將標頭改為 `Content-Security-Policy`，可在強制策略末尾加上 `; upgrade-insecure-requests`。
- 投票是開新分頁到 Google 表單，網站本身不連 Google 表單，所以 `connect-src` 只需要 `'self'`。
- 首頁有行內模組，Cloudflare 的 Bot Fight Mode／JavaScript Detections 也可能插入行內程式。收緊 `script-src` 前，先處理行內程式並測試，不要僅因停用 Cloudflare 功能就移除 `'unsafe-inline'`。
- 修改前後都要檢查新聞球、事件彈窗、各民調圖表、字型、分享圖卡，以及「送出投票」開啟的 Google 表單是否勾好正確的事件。

## 內容與聯絡

事件依公開新聞、判決及官方資料整理，不是法律意見。尚未判決確定的案件，被告依法推定無罪；列入大事紀不代表司改會認定任何人有罪。年度票選為參與者自願圈選的統計，不是抽樣民調。

事件圖片版權屬原權利人。如需更正內容、反映圖片使用問題或查詢及刪除個人資料，請透過[司改會官網](https://www.jrf.org.tw/)聯絡。一般網站問題也可在本儲存庫開 issue，請勿公開個人資料或投票紀錄。
