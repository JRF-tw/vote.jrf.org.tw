# 圈選送出服務（Cloudflare Worker）與上線設定

網站目前由瀏覽器直接把圈選送到 Google 表單，表單網址公開在前端程式裡，任何人都能用腳本大量送票。這份文件說明如何改成：

```
網站 → vote.jrf.org.tw/api/submit（Cloudflare Worker）→ 新的 Google 表單
         ├ 檢查來源網域與截止時間
         ├ 同一 IP 每分鐘最多 5 次（可調）
         ├ 檢查圈選內容（1～7 件、不重複、01～28）
         └ Cloudflare Turnstile 人機驗證
```

這套做法擋的是**腳本灌票**。真人換瀏覽器或開無痕視窗重投仍然擋不住，要做到一人一票得收手機號碼或要求登入，與網站免登入的設計相衝突。

## 一、建立 Turnstile

1. Cloudflare 後台 → Turnstile → Add widget。
2. Hostname 填 `vote.jrf.org.tw`。
3. Widget mode 選 **Managed**。
4. 記下兩個值：**Site key** 是公開值，放進網站；**Secret key** 是密鑰，只放進 Worker。

## 二、換一份新的 Google 表單（必要）

舊表單的網址與題目代號已經公開在 git 歷史和線上網站，加了 Worker 也能被繞過直接灌票。

1. 複製現有表單，得到新表單。題目維持核取方塊，選項 01～28。
2. 在新表單用「取得預先填入的連結」找出 `entry.數字`，送出網址是 `https://docs.google.com/forms/d/e/新表單ID/formResponse`。
3. **新表單的網址不要放進網站任何檔案，也不要 commit。**
4. 新表單的設定要關掉「需要登入」「每人限填一次」「收集電子郵件」，回應改由 Worker 代送，這些設定會讓 Google 拒收。
5. 舊表單何時關閉見第四節第 4 步。舊表單開著的期間仍然可以被直接灌票，所以切換後進到舊表單的回應要另外檢查。

## 三、部署 Worker

先登入 Cloudflare（會開瀏覽器授權，帳號要能管理 jrf.org.tw 這個 zone）：

```sh
cd worker
npx wrangler login
```

### 先用測試環境確認能寫進表單

測試環境部署在 `jrf-vote-submit-test.<帳號>.workers.dev`，不掛在正式網域，網站不會用到它。

```sh
npx wrangler deploy --env test
npx wrangler secret put TURNSTILE_SECRET --env test   # 貼上 Turnstile 測試用「永遠通過」secret key：1x0000000000000000000000000000000AA
npx wrangler secret put FORM_ACTION --env test        # 貼上新表單的 …/formResponse 網址
npx wrangler secret put PICKS_ENTRY --env test        # 貼上 entry.數字
```

用 curl 送一票，應回 `{"ok":true}`，新表單也要真的多一筆回應：

```sh
curl -s -X POST https://jrf-vote-submit-test.<帳號>.workers.dev/api/submit \
  -H 'Origin: https://example.com' -H 'Content-Type: application/json' \
  -d '{"picks":["01","02"],"token":"test"}'
```

回 `{"ok":false,"error":"form"}` 代表 Google 沒收下：檢查新表單是否開了「需要登入」「限填一次」「收集電子郵件」，以及 `entry.數字` 是否正確。

確認後刪掉測試環境，並到新表單刪除測試回應：

```sh
npx wrangler delete --env test
```

### 部署正式環境

```sh
npx wrangler secret put TURNSTILE_SECRET --env=""   # 貼上正式 Turnstile Secret key
npx wrangler secret put FORM_ACTION --env=""        # 貼上新表單的 …/formResponse 網址
npx wrangler secret put PICKS_ENTRY --env=""        # 貼上 entry.數字
npx wrangler deploy --env=""   # --env="" 指最上層的正式設定
```

- `wrangler.toml` 的 `routes` 把 `vote.jrf.org.tw/api/*` 交給 Worker，需要 jrf.org.tw 這個 zone 在同一個 Cloudflare 帳號。
- 事件數、圈選上限、截止時間在 `wrangler.toml` 的 `[vars]`，要和 `assets/config.js` 一致。
- 頻率限制在 `[[ratelimits]]`。學校、公司、手機網路常有很多人共用 IP，不要設得太嚴。
- Worker 只把 Google 回 2xx 當成寫入成功；回轉址（需要登入、已停止收件）或錯誤時，網站會告訴使用者送出失敗，不會顯示「已送出」。

部署後先用 curl 確認擋得住：

```sh
# 應回 403 origin
curl -s -X POST https://vote.jrf.org.tw/api/submit -H 'Content-Type: application/json' -d '{"picks":["01"]}'
# 應回 403 captcha
curl -s -X POST https://vote.jrf.org.tw/api/submit -H 'Origin: https://vote.jrf.org.tw' -H 'Content-Type: application/json' -d '{"picks":["01"],"token":"x"}'
```

## 四、切換網站

**順序很重要，弄錯會掉票。** 已經開著的分頁和瀏覽器快取（約 10 分鐘）裡的舊程式，會繼續用看不到回應的方式直接送舊表單；舊表單一關，這些票會靜默消失，使用者還會看到「已送出」。

1. 在 `assets/config.js` 填上：

   ```js
   submit: {
     endpoint: "/api/submit",
     turnstileSiteKey: "（正式的 Turnstile Site key）"
   },
   googleForm: {
     action: "",          // 清空，前端不再公開表單網址
     picksEntry: "",
     picksValueWidth: 2   // 保留，送出前補足兩位數
   }
   ```

2. 「關於」頁的隱私說明會在 `submit.endpoint` 有值時自動加上 Cloudflare 人機驗證那一條。改完 config 要執行 `node scripts/build-static.mjs` 更新靜態版「關於」頁，否則部署前的同步檢查會失敗。
3. 上線後實際投一票，確認**新表單**收到。
4. **舊表單繼續開著至少一天**（或乾脆開到截止），接住還在用舊程式的分頁。切換時間點之後進到舊表單的回應另外標記，公布前檢查是否有灌票痕跡，再與新表單合併計算。

## 五、GitHub Pages 改用 GitHub Actions 部署

`.github/workflows/pages.yml` 只上傳網站需要的檔案。目前用分支直接部署時，`.frontend-slides/`、`.taste-skill/`、`scrollcraft/`、`docs/`、`tests/`、`.vscode/`、`README.md` 等開發檔案都能從正式網址讀到。

1. GitHub 儲存庫 → Settings → Pages → Build and deployment → Source 改選 **GitHub Actions**。
2. 切換來源不會自動重新部署：到 Actions 分頁手動執行一次「Deploy site」（Run workflow）。
3. 部署完成後確認開發檔案已不公開，下列網址都應回 404：

   ```sh
   for p in /.frontend-slides/slide-previews/index.html /.taste-skill/gate.json /docs/ideas/2026-judicial-exhibition-design.md /tests/vote-submission.test.cjs /.vscode/tasks.json /README.md; do curl -s -o /dev/null -w "%{http_code} $p\n" https://vote.jrf.org.tw$p; done
   ```

4. 之後每次推上 main，Actions 會先跑測試、確認靜態頁與資料同步，再部署。
5. 新增年度或靜態頁目錄時，要把目錄加進 workflow 的 `cp -r` 那一行。

改了 `data/` 或民調資料後，執行 `node scripts/build-static.mjs` 重新產生靜態頁（`npm test` 會檢查是否同步）。

## 六、Cloudflare 安全標頭

GitHub Pages 不能設 HTTP header，但網站前面有 Cloudflare，可以在 jrf.org.tw zone 的 **Rules → Transform Rules → Modify Response Header** 加一條規則，條件設為 `http.host eq "vote.jrf.org.tw"`：

| Header | 值 |
| --- | --- |
| `Strict-Transport-Security` | `max-age=31536000` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=()` |
| `X-Frame-Options` | `DENY` |
| `Content-Security-Policy-Report-Only` | 見下方 |

CSP 先用 **Report-Only**（只回報、不阻擋）觀察一週，瀏覽器 console 沒有異常後再把名稱改成 `Content-Security-Policy`：

```
default-src 'self'; script-src 'self' https://challenges.cloudflare.com 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self' https://docs.google.com; frame-src https://challenges.cloudflare.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
```

- `script-src 'unsafe-inline'` 是因為 Cloudflare 的 Bot Fight Mode／JavaScript Detections 會在頁面插入 inline script。若在 Cloudflare 關掉這項功能，可以拿掉 `'unsafe-inline'`。
- `connect-src` 的 `https://docs.google.com` 在切換到 Worker、清空 `googleForm.action` 之後可以拿掉。
- 改 CSP 前後都要實際走一次：首頁新聞球、事件詳情、各民調頁、送出（Turnstile 要能出現）、分享圖卡。
- `Strict-Transport-Security` 一旦設了，瀏覽器在一年內都只會用 HTTPS 連這個網域，確定 HTTPS 正常再加。
