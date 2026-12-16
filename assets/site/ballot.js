import { $, esc, toast } from "./ui.js";
import { openDialog } from "./dialog.js";
import { dateOf } from "./event-dates.js";

export function createBallot(config, yearData, byCode, now = () => Date.now()) {
  const YEAR = config.year;
  const deadline = new Date(config.deadline).getTime();
  const hasEnded = () => yearData.status === "closed" || now() > deadline;
  const closed = hasEnded();
  const storageKey = `jrf-review-${YEAR}-${config.ballotVersion || "launch-1"}`;
  let stored;
  try {
    stored = JSON.parse(localStorage.getItem(storageKey));
  } catch {
    // 圖章仍可在停用儲存空間的瀏覽器中使用。
  }
  const selection = stored || { picks: [], sent: false, at: 0 };
  selection.picks = [...new Set((selection.picks || []).filter(code => Object.hasOwn(byCode, code)))];

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(selection));
    } catch {
      // 本次瀏覽仍使用記憶體中的圈選狀態。
    }
  }

  return {
    state: selection, closed, deadline, hasEnded, minPicks: config.minPicks, maxPicks: config.maxPicks,
    get hasValidPickCount() {
      return selection.picks.length >= config.minPicks && selection.picks.length <= config.maxPicks;
    },
    sending: false,
    get editable() { return !selection.sent && !closed && !this.sending; },
    toggle(code) {
      if (selection.picks.includes(code)) selection.picks = selection.picks.filter(p => p !== code);
      else selection.picks.push(code);
      save();
    },
    markSent() {
      selection.sent = true;
      selection.at = now();
      save();
    }
  };
}

function showEmailCaret(input) {
  const caret = input.nextElementSibling;
  if (!caret) return;
  const track = caret.firstElementChild;
  let frame, lastScroll;

  function update() {
    const start = input.selectionStart;
    const text = input.value.slice(0, start);
    const selected = start !== input.selectionEnd;
    const scroll = input.scrollLeft;
    if (caret.hidden !== selected) caret.hidden = selected;
    if (track.textContent !== text) track.textContent = text;
    if (scroll !== lastScroll) {
      track.style.translate = `${-scroll}px`;
      lastScroll = scroll;
    }
    if (document.activeElement === input && !input.disabled) frame = requestAnimationFrame(update);
  }

  input.addEventListener("focus", update);
  input.addEventListener("blur", () => {
    cancelAnimationFrame(frame);
    caret.hidden = true;
    track.textContent = "";
  });
}

export function createSubmission({ config, ballot, byCode, eventNumbers, onBack, onSent }) {
  eventNumbers ??= new Map(Object.keys(byCode).sort((a, b) => Number(a) - Number(b)).map((code, index) => [code, index + 1]));
  const YEAR = config.year;
  const { state: selection } = ballot;
  function confirmList() {
    if (selection.sent || ballot.sending || !ballot.hasValidPickCount) return;
    openDialog(`
      <h2>這是你心中的 ${YEAR} 司法大事</h2>
      <ul class="mylist">${[...selection.picks].sort((a, b) => eventNumbers.get(a) - eventNumbers.get(b)).map(c => `<li><span class="event-number" aria-label="第 ${eventNumbers.get(c)} 號事件">${String(eventNumbers.get(c)).padStart(2, "0")}</span><span>${esc(byCode[c].title)}<small>${dateOf(byCode[c])}</small></span></li>`).join("")}</ul>
      <label class="email-field" for="voterEmail">Email</label>
      <div class="email-entry" dir="ltr">
        <input class="email-input" id="voterEmail" type="text" inputmode="email" autocomplete="email" placeholder="請填寫您的 Email" aria-required="true" aria-describedby="emailHint emailError">
        <span class="email-caret" aria-hidden="true" hidden><span></span></span>
        <div class="toast email-format-toast" id="emailFormatToast" aria-hidden="true"></div>
      </div>
      <p class="email-hint" id="emailHint">您的 Email 僅用於核對是否重複投票，以及於票選結果公布時寄送通知，不會作為其他用途。若重複提交，將以首次投票結果為準，不會重新計票。</p>
      <p class="email-error" id="emailError" aria-live="polite"></p>
      <p class="draft-note">送出後無法修改。你的選擇會在 ${config.announce} 和司改會的評選一起公布。</p>
      <div class="dlg-actions">
        <button class="btn btn-primary" id="doSend" disabled>送出我的結果</button>
        <button class="btn btn-ghost" id="dlgBack">再確認一次</button>
      </div>`);
    $("#dlgBack").onclick = onBack;
    const input = $("#voterEmail");
    input.oninput = () => {
      $("#doSend").disabled = ballot.sending || !input.value.trim();
      input.removeAttribute?.("aria-invalid");
      if ($("#emailError")) $("#emailError").textContent = "";
      $("#emailFormatToast").classList.remove("show");
    };
    $("#doSend").onclick = sendList;
    showEmailCaret(input);
  }

  /* ---------- 送出：在網站內填寫 Email，直接傳送到 Google 表單 ---------- */
  const form = config.googleForm || {};
  async function sendList() {
    if (ballot.sending || selection.sent || !ballot.hasValidPickCount) return;
    const input = $("#voterEmail");
    const email = input.value.trim();
    if (!email) {
      $("#doSend").disabled = true;
      input.focus();
      return toast("請先填寫 Email");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      input.focus();
      input.setAttribute?.("aria-invalid", "true");
      const message = "請填寫正確的 Email 格式，例如 name@example.com";
      const error = $("#emailError");
      if (error) error.textContent = message;
      toast(message, $("#emailFormatToast"));
      input.scrollIntoView({ block: "center", behavior: "instant" });
      return;
    }
    if (ballot.hasEnded()) return toast("圈選已截止，謝謝你的關注");
    if (!form.action || !form.picksEntry || !form.emailEntry) return toast("送出功能尚未設定完成，請稍後再試");
    const btn = $("#doSend");
    const error = $("#emailError");
    if (error) error.textContent = "";
    ballot.sending = true;
    input.disabled = true;
    btn.disabled = true;
    btn.textContent = "送出中…";
    try {
      const body = new URLSearchParams();
      selection.picks.forEach(c => body.append(form.picksEntry, c));
      body.append(form.emailEntry, email);
      // Google 不提供跨來源回應；實際入表結果需由管理者在回覆試算表確認。
      await fetch(form.action, { method: "POST", mode: "no-cors", credentials: "omit", body });
      ballot.markSent();
      $("#dlg").close();
      onSent();
      toast("謝謝你一起回顧這一年！");
    } catch (e) {
      const message = "送出失敗，請確認網路連線後再試一次";
      if (error) error.textContent = message;
      toast(message);
    } finally {
      ballot.sending = false;
      input.disabled = false;
      btn.disabled = !input.value.trim();
      btn.textContent = "送出我的結果";
    }
  }
  return { confirmList, sendList };
}
