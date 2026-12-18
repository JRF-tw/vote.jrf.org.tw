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
    try { return !!JSON.parse(localStorage.getItem(round))?.sent; }
    catch { return false; }
  }
  let stored;
  try {
    stored = JSON.parse(localStorage.getItem(round));
  } catch {
    // 圖章仍可在停用儲存空間的瀏覽器中使用。
  }
  const selection = stored || { picks: [], sent: false, at: 0 };
  selection.picks = [...new Set((selection.picks || []).filter(code => Object.hasOwn(byCode, code)))];

  selection.sent ||= alreadySent();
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

export function createSubmission({ config, ballot, byCode, eventNumbers, onBack, onSent }) {
  eventNumbers ??= new Map(Object.keys(byCode).sort((a, b) => Number(a) - Number(b)).map((code, index) => [code, index + 1]));
  const YEAR = config.year;
  const { state: selection } = ballot;
  const form = config.googleForm || {};
  const formIsReady = () => Boolean(form.action && form.picksEntry && form.emailEntry);
  function confirmList() {
    if (!ballot.editable || !ballot.hasValidPickCount) return;
    openDialog(`
      <h2>這是你心中的 ${YEAR} 司法大事</h2>
      <ul class="mylist">${[...selection.picks].sort((a, b) => eventNumbers.get(a) - eventNumbers.get(b)).map(c => `<li><span class="event-number" aria-label="第 ${eventNumbers.get(c)} 號事件">${String(eventNumbers.get(c)).padStart(2, "0")}</span><span>${esc(byCode[c].title)}<small>${dateOf(byCode[c])}</small></span></li>`).join("")}</ul>
      <div class="vote-email">
        <label for="voterEmail">E-mail</label>
        <p class="vote-error" id="emailError" role="alert"></p>
        <div class="vote-email-entry">
          <input id="voterEmail" type="email" inputmode="email" autocomplete="email" required
            placeholder="請填寫您的 E-mail" aria-describedby="emailHint emailError">
        </div>
        <p id="emailHint">您的 E-mail 僅用於核對是否重複投票，以及於票選結果公布時寄送通知，不會作為其他用途。若重複提交，將以首次投票結果為準，不會重新計票。</p>
      </div>
      <p class="draft-note">每人限投一次，送出後無法修改。票選結果將於 ${config.announce} 公布。</p>
      <p class="vote-error" id="voteError" role="alert"></p>
      <div class="dlg-actions">
        <button class="btn btn-primary" id="doSend" disabled>送出我的結果</button>
        <button class="btn btn-ghost" id="dlgBack">再確認一次</button>
      </div>`);
    $("#dlgBack").onclick = onBack;
    const input = $("#voterEmail"), sendButton = $("#doSend");
    sendButton.onclick = sendList;
    input.oninput = () => {
      input.removeAttribute("aria-invalid");
      $("#emailError").textContent = "";
      sendButton.disabled = !formIsReady() || ballot.sending || !input.value.trim();
    };
    if (!formIsReady()) {
      $("#voteError").textContent = "投票服務尚未開放，請稍後再試。";
    }
  }

  async function sendList() {
    if (!ballot.editable || !ballot.hasValidPickCount || !formIsReady()) return;
    const input = $("#voterEmail");
    if (!input) return;
    const email = input.value.trim();
    if (input.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      $("#emailError").textContent = email
        ? "請填寫正確的 E-mail 格式，例如 name@example.com。"
        : "請填寫您的 E-mail。";
      input.setAttribute("aria-invalid", "true");
      input.focus({ preventScroll: true });
      input.closest(".vote-email").scrollIntoView({ block: "center", behavior: "instant" });
      return;
    }
    const btn = $("#doSend"), back = $("#dlgBack"), error = $("#voteError");
    ballot.sending = input.disabled = btn.disabled = back.disabled = true;
    error.textContent = "";
    btn.textContent = "送出中…";
    async function submit() {
      if (ballot.alreadySent()) return "此瀏覽器已投過票，請重新整理頁面。";
      if (ballot.hasEnded()) return "圈選已截止，謝謝你的關注。";
      if (!$("#dlg").open || !btn.isConnected) return "送出已取消。";
      const body = new URLSearchParams();
      selection.picks.forEach(code => body.append(form.picksEntry, code.padStart(form.picksValueWidth ?? 0, "0")));
      body.append(form.emailEntry, email);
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
      message = "無法確認收件，請檢查網路後再試一次。";
    } finally {
      ballot.sending = input.disabled = back.disabled = false;
      btn.disabled = !formIsReady() || !input.value.trim();
      btn.textContent = "送出我的結果";
    }
    if (message) {
      if ($("#dlg").open && btn.isConnected) {
        error.textContent = message;
      }
      return;
    }
    input.value = "";
    if (btn.isConnected) $("#dlg").close();
    onSent();
    toast("謝謝你一起回顧這一年！");
  }
  return { confirmList, sendList };
}
