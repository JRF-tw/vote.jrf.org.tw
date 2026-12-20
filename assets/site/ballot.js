import { $, esc, toast } from "./ui.js";
import { openDialog } from "./dialog.js";
import { dateOf } from "./event-dates.js";

export function createBallot(config, yearData, byCode, now = () => Date.now()) {
  const YEAR = config.year;
  const deadline = new Date(config.deadline).getTime();
  const hasEnded = () => yearData.status === "closed" || now() > deadline;
  const closed = hasEnded();
  const round = `jrf-review-${YEAR}-${config.ballotVersion || "launch-1"}`;
  const cookieName = encodeURIComponent(round) + "-sent";
  function alreadySent() {
    try {
      if (document.cookie?.split("; ").includes(cookieName + "=1")) return true;
    } catch { /* Cookies may be disabled. */ }
    try { return JSON.parse(localStorage.getItem(round))?.sent === true; }
    catch { return false; }
  }
  let stored;
  try {
    stored = JSON.parse(localStorage.getItem(round));
  } catch {
    // 圖章仍可在停用儲存空間的瀏覽器中使用。
  }
  // 儲存的資料可能被擴充套件或舊版程式改壞：格式不對就當作沒有紀錄，避免整站無法載入。
  const valid = stored && typeof stored === "object" && !Array.isArray(stored);
  const selection = { picks: [], sent: false, at: 0, ...(valid ? stored : {}) };
  selection.picks = Array.isArray(selection.picks)
    ? [...new Set(selection.picks.filter(code => typeof code === "string" && Object.hasOwn(byCode, code)))]
    : [];
  selection.sent = selection.sent === true || alreadySent();
  function save() {
    try {
      localStorage.setItem(round, JSON.stringify(selection));
    } catch {
      // 本次瀏覽仍使用記憶體中的圈選狀態。
    }
  }

  return {
    round, alreadySent, state: selection, closed, deadline, hasEnded, minPicks: config.minPicks, maxPicks: config.maxPicks,
    get hasValidPickCount() {
      return selection.picks.length >= config.minPicks && selection.picks.length <= config.maxPicks;
    },
    sending: false,
    get editable() { return !selection.sent && !closed && !this.sending; },
    toggle(code) {
      if (alreadySent()) return;
      if (selection.picks.includes(code)) selection.picks = selection.picks.filter(p => p !== code);
      else selection.picks.push(code);
      save();
    },
    markSent() {
      selection.sent = true;
      selection.at = now();
      try {
        document.cookie = cookieName + "=1; Path=/; Secure; SameSite=Lax; Expires=" + new Date(deadline).toUTCString();
      } catch { /* Keep the local record. */ }
      save();
    }
  };
}

/* Cloudflare Turnstile：打開確認視窗時才載入，瀏覽網站本身不會連到 Cloudflare 驗證服務 */
let turnstileReady;
function loadTurnstile() {
  if (globalThis.turnstile) return Promise.resolve(globalThis.turnstile);
  turnstileReady ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => globalThis.turnstile ? resolve(globalThis.turnstile) : reject(new Error("turnstile"));
    script.onerror = () => { turnstileReady = null; reject(new Error("turnstile")); };
    document.head.appendChild(script);
  });
  return turnstileReady;
}

const workerErrors = {
  closed: "圈選已截止，謝謝你的關注。",
  rate_limited: "這個網路送出的次數太多，請稍等一分鐘再試。",
  captcha: "人機驗證沒有通過，請再按一次送出。",
  captcha_unavailable: "驗證服務暫時無法使用，請稍後再試。",
  bad_picks: "圈選內容有誤，請重新整理頁面後再試。"
};

export function createSubmission({ config, ballot, byCode, eventNumbers, onBack, onSent }) {
  eventNumbers ??= new Map(Object.keys(byCode).sort((a, b) => Number(a) - Number(b)).map((code, index) => [code, index + 1]));
  const YEAR = config.year;
  const { state: selection } = ballot;
  const form = config.googleForm || {};
  // 設定了送出服務（Cloudflare Worker）與 Turnstile site key 就走送出服務；否則維持直接送 Google 表單
  const service = config.submit?.endpoint && config.submit?.turnstileSiteKey ? config.submit : null;
  const ready = () => service ? true : !!(form.action && form.picksEntry);
  let widget = null, token = "";
  function mountCaptcha() {
    token = "";
    widget = null;
    const box = $("#voteCaptcha"), btn = $("#doSend");
    if (!box) return;
    btn.disabled = true;
    loadTurnstile().then(ts => {
      if (!box.isConnected) return;
      widget = ts.render(box, {
        sitekey: service.turnstileSiteKey,
        appearance: "interaction-only",
        language: "zh-tw",
        action: "submit",
        callback: t => { token = t; if (!ballot.sending) btn.disabled = false; },
        "expired-callback": () => { token = ""; btn.disabled = true; },
        "error-callback": () => { token = ""; btn.disabled = true; $("#voteError").textContent = "人機驗證載入失敗，請重新整理頁面後再試。"; }
      });
    }).catch(() => {
      if (box.isConnected) $("#voteError").textContent = "人機驗證載入失敗，請檢查網路或關閉阻擋程式後重新整理。";
    });
  }
  function resetCaptcha() {
    token = "";
    if (widget !== null) try { globalThis.turnstile?.reset(widget); } catch { /* 視窗已關閉 */ }
  }
  function confirmList() {
    if (!ballot.editable || !ballot.hasValidPickCount) return;
    openDialog(`
      <h2>這是你心中的 ${YEAR} 司法大事</h2>
      <ul class="mylist">${[...selection.picks].sort((a, b) => eventNumbers.get(a) - eventNumbers.get(b)).map(c => `<li><span class="event-number" aria-label="第 ${eventNumbers.get(c)} 號事件">${String(eventNumbers.get(c)).padStart(2, "0")}</span><span>${esc(byCode[c].title)}<small>${dateOf(byCode[c])}</small></span></li>`).join("")}</ul>
      <p class="draft-note">每人限投一次，送出後無法修改。票選結果將於 ${config.announce} 公布。</p>
      <p class="vote-error" id="voteError" role="alert"></p>${service ? `
      <div class="vote-captcha" id="voteCaptcha"></div>` : ""}
      <div class="dlg-actions">
        <button class="btn btn-primary" id="doSend">送出我的結果</button>
        <button class="btn btn-ghost" id="dlgBack">再確認一次</button>
      </div>`);
    $("#dlgBack").onclick = onBack;
    $("#doSend").onclick = sendList;
    if (!ready()) {
      $("#doSend").disabled = true;
      $("#voteError").textContent = "投票服務尚未開放，請稍後再試。";
      return;
    }
    if (service) mountCaptcha();
  }

  async function sendList() {
    if (!ballot.editable || !ballot.hasValidPickCount || !ready()) return;
    if (service && !token) return;
    const btn = $("#doSend"), back = $("#dlgBack"), error = $("#voteError");
    ballot.sending = btn.disabled = back.disabled = true;
    error.textContent = "";
    btn.textContent = "送出中…";
    async function submit() {
      if (ballot.alreadySent()) return "此瀏覽器已投過票，請重新整理頁面。";
      if (ballot.hasEnded()) return "圈選已截止，謝謝你的關注。";
      if (!$("#dlg").open || !btn.isConnected) return "送出已取消。";
      if (service) {
        const picks = selection.picks.map(code => code.padStart(form.picksValueWidth ?? 2, "0"));
        const used = token;
        token = "";
        const res = await fetch(service.endpoint, {
          method: "POST",
          credentials: "omit",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ picks, token: used })
        });
        let result = {};
        try { result = await res.json(); } catch { /* 非 JSON 回應 */ }
        if (!res.ok || !result.ok) {
          resetCaptcha();
          return workerErrors[result.error] || "無法確認收件，請稍後再試一次。";
        }
        ballot.markSent();
        return;
      }
      const body = new URLSearchParams();
      selection.picks.forEach(code => body.append(form.picksEntry, code.padStart(form.picksValueWidth ?? 0, "0")));
      // 跨來源回應無法確認實際入表，請由管理者核對回覆。
      await fetch(form.action, { method: "POST", mode: "no-cors", credentials: "omit", body });
      ballot.markSent();
    }
    let message;
    try {
      message = navigator.locks
        ? await navigator.locks.request(ballot.round, submit)
        : await submit();
    } catch {
      if (service) resetCaptcha();
      message = "無法確認收件，請檢查網路後再試一次。";
    } finally {
      ballot.sending = back.disabled = false;
      btn.disabled = !!service && !token;
      btn.textContent = "送出我的結果";
    }
    if (message) {
      if ($("#dlg").open && btn.isConnected) {
        error.textContent = message;
      }
      return;
    }
    if (btn.isConnected) $("#dlg").close();
    onSent();
    toast("謝謝你一起回顧這一年！");
  }
  return { confirmList, sendList };
}
