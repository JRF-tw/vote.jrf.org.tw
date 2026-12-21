/* =========================================================
   年度司法大事紀｜圈選送出服務
   網站 → 這個 Worker（來源、截止時間、頻率、圈選內容、Turnstile 人機驗證）→ Google 表單
   Google 表單網址只存在 Worker 的密鑰裡，不會出現在網站前端。
   不記錄 IP 或任何個人資料；IP 只用於頻率限制與 Turnstile 驗證。
   ========================================================= */
const json = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});

export function validPicks(picks, env) {
  const min = Number(env.MIN_PICKS || 1), max = Number(env.MAX_PICKS || 7), count = Number(env.EVENT_COUNT || 0);
  return Array.isArray(picks) && picks.length >= min && picks.length <= max &&
    new Set(picks).size === picks.length &&
    picks.every(c => typeof c === "string" && /^\d{2}$/.test(c) && +c >= 1 && +c <= count);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname !== "/api/submit") return json(404, { ok: false, error: "not_found" });
    if (req.method !== "POST") return json(405, { ok: false, error: "method" });

    const hosts = String(env.ALLOWED_HOSTS || "").split(",").map(s => s.trim()).filter(Boolean);
    let originHost = "";
    try { originHost = new URL(req.headers.get("Origin") || "").hostname; } catch { /* 沒有 Origin */ }
    if (!hosts.includes(originHost)) return json(403, { ok: false, error: "origin" });
    if (env.DEADLINE && Date.now() > new Date(env.DEADLINE).getTime()) return json(403, { ok: false, error: "closed" });

    const ip = req.headers.get("CF-Connecting-IP") || "";
    if (env.SUBMIT_LIMIT) {
      const { success } = await env.SUBMIT_LIMIT.limit({ key: ip || "unknown" });
      if (!success) return json(429, { ok: false, error: "rate_limited" });
    }

    if (!(req.headers.get("Content-Type") || "").includes("application/json")) return json(415, { ok: false, error: "content_type" });
    const raw = await req.text();
    if (raw.length > 8192) return json(413, { ok: false, error: "too_large" });
    let body;
    try { body = JSON.parse(raw); } catch { return json(400, { ok: false, error: "bad_request" }); }
    if (!validPicks(body?.picks, env)) return json(400, { ok: false, error: "bad_picks" });

    // 人機驗證：向 Cloudflare 確認 token，且 token 是在我們的網站上取得的
    const fd = new FormData();
    fd.append("secret", env.TURNSTILE_SECRET || "");
    fd.append("response", String(body.token || "").slice(0, 2048));
    if (ip) fd.append("remoteip", ip);
    let verdict = {};
    try {
      verdict = await (await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: fd })).json();
    } catch { return json(502, { ok: false, error: "captcha_unavailable" }); }
    if (!verdict.success || !hosts.includes(verdict.hostname)) return json(403, { ok: false, error: "captcha" });

    // 寫入 Google 表單
    const form = new URLSearchParams();
    body.picks.forEach(code => form.append(env.PICKS_ENTRY, code));
    let res;
    try { res = await fetch(env.FORM_ACTION, { method: "POST", body: form, redirect: "manual" }); } catch { return json(502, { ok: false, error: "form" }); }
    // 只有 2xx 算寫入成功。Google 表單需要登入或已停止收件時會回 302 轉址，票並沒有寫進去。
    if (res.status < 200 || res.status >= 300) return json(502, { ok: false, error: "form" });
    return json(200, { ok: true });
  }
};
