# Cloudflare 安全標頭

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
default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
```

- `script-src 'unsafe-inline'` 是因為 Cloudflare 的 Bot Fight Mode／JavaScript Detections 會在頁面插入 inline script。若在 Cloudflare 關掉這項功能，可以拿掉 `'unsafe-inline'`。
- 送出是開新分頁到 Google 表單，網站本身不連 Google 表單，所以 `connect-src` 只需要 `'self'`。
- 改 CSP 前後都要實際走一次：首頁新聞球、事件詳情、各民調頁、「前往 Google 表單送出」能開啟已勾好的表單、分享圖卡。
- `Strict-Transport-Security` 一旦設了，瀏覽器在一年內都只會用 HTTPS 連這個網域，確定 HTTPS 正常再加。
