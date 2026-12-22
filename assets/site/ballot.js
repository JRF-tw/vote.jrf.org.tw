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

/* 送出：網站把圈選預先填進 Google 表單，民眾在 Google 表單頁登入後自己按「提交」。
   表單設定「收集已驗證的電子郵件」與「每人限填一次」，由 Google 依帳號擋下重複送出與程式灌票。 */
export function formLink(form, picks, userAgent = "") {
  if (!form?.viewUrl || !form?.picksEntry) return "";
  const url = new URL(form.viewUrl);
  url.searchParams.set("usp", "pp_url");
  picks.forEach(code => url.searchParams.append(form.picksEntry, String(code).padStart(form.picksValueWidth ?? 2, "0")));
  // LINE 內建瀏覽器多半無法登入 Google：加上這個參數，LINE 會改用手機的預設瀏覽器開啟
  if (/\bLine\//.test(userAgent)) url.searchParams.set("openExternalBrowser", "1");
  return url.href;
}

// Facebook、Instagram、LINE 等 App 內建的瀏覽器，Google 常會拒絕登入
const inAppBrowser = ua => /\bLine\/|FBAN|FBAV|FB_IAB|Instagram|Threads|MicroMessenger/i.test(ua);

export function createSubmission({ config, ballot, byCode, eventNumbers, onBack, onSent }) {
  eventNumbers ??= new Map(Object.keys(byCode).sort((a, b) => Number(a) - Number(b)).map((code, index) => [code, index + 1]));
  const YEAR = config.year;
  const { state: selection } = ballot;
  const ua = globalThis.navigator?.userAgent || "";
  const ordered = () => [...selection.picks].sort((a, b) => eventNumbers.get(a) - eventNumbers.get(b));
  const inAppNote = inAppBrowser(ua)
    ? `<p class="draft-note">你正在 App 內建的瀏覽器裡瀏覽，可能無法登入 Google。如果表單要求登入時出現錯誤，請用 Safari 或 Chrome 開啟本網站再送出。</p>`
    : "";

  function confirmList() {
    if (!ballot.editable || !ballot.hasValidPickCount) return;
    // 頁面開著跨過截止時間時，ballot.closed 不會自動更新，這裡再確認一次
    if (ballot.hasEnded()) return toast("圈選已截止，謝謝你的關注。");
    const link = formLink(config.googleForm, ordered(), ua);
    openDialog(`
      <h2>這是你心中的 ${YEAR} 司法大事</h2>
      <ul class="mylist">${ordered().map(c => `<li><span class="event-number" aria-label="第 ${eventNumbers.get(c)} 號事件">${String(eventNumbers.get(c)).padStart(2, "0")}</span><span>${esc(byCode[c].title)}<small>${dateOf(byCode[c])}</small></span></li>`).join("")}</ul>
      <p class="draft-note">按下按鈕會在新分頁開啟 Google 表單，已經幫你勾好這些事件。登入 Google 帳號後，按表單最下方的「提交」才算完成。每個 Google 帳號限投一次，送出後無法修改。票選結果將於 ${config.announce} 公布。</p>
      <p class="draft-note">表單會記錄你登入的 Google 帳號 Email，只用於核對是否重複投票，以及在結果公布時寄送通知，不會作為其他用途。</p>${inAppNote}
      <p class="vote-error" id="voteError" role="alert"></p>
      <div class="dlg-actions">
        ${link
          ? `<a class="btn btn-primary" id="doSend" href="${esc(link)}" target="_blank" rel="noopener">前往 Google 表單送出</a>`
          : `<button class="btn btn-primary" id="doSend" disabled>前往 Google 表單送出</button>`}
        <button class="btn btn-ghost" id="dlgBack">再確認一次</button>
      </div>`);
    $("#dlgBack").onclick = onBack;
    if (!link) {
      $("#voteError").textContent = "投票服務尚未開放，請稍後再試。";
      return;
    }
    // 連結照常在新分頁開啟；這個視窗換成「送出了嗎？」的確認
    $("#doSend").onclick = event => {
      if (ballot.hasEnded()) { event?.preventDefault(); $("#voteError").textContent = "圈選已截止，謝謝你的關注。"; return; }
      setTimeout(() => askDone(link), 0);
    };
  }

  function askDone(link) {
    if (!$("#dlg").open) return;
    openDialog(`
      <h2>在 Google 表單送出了嗎？</h2>
      <p>表單已在新分頁開啟。登入 Google 帳號、確認勾選的事件後，按表單最下方的「提交」才算完成。</p>
      <p class="draft-note">沒看到新分頁，可能是被瀏覽器擋下了，請按「重新開啟表單」。表單如果顯示你已經回覆過，代表這個 Google 帳號已經投過票。</p>${inAppNote}
      <div class="dlg-actions">
        <button class="btn btn-primary" id="doneSend">我已經送出了</button>
        <a class="btn btn-ghost" id="reopen" href="${esc(link)}" target="_blank" rel="noopener">重新開啟表單</a>
      </div>`);
    $("#doneSend").onclick = markDone;
  }

  // 網站看不到 Google 表單的結果，只依民眾的回答記住「已送出」，用來顯示結果頁
  function markDone() {
    if (!ballot.editable || !ballot.hasValidPickCount) return;
    ballot.markSent();
    $("#dlg").close();
    onSent();
    toast("謝謝你一起回顧這一年！");
  }
  return { confirmList, markDone };
}
