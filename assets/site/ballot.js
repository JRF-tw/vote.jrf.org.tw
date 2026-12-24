import { $, toast } from "./ui.js";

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

const validEmail = email => /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email);
const emailDomains = ["gmail.com", "hotmail.com", "outlook.com", "yahoo.com.tw", "yahoo.com", "icloud.com"];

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

export function createSubmission({ config, ballot, onSent }) {
  const { state: selection } = ballot;
  const form = config.googleForm || {};
  const configured = form.action && form.picksEntry && form.emailEntry;
  const exceedsFormLimit = () => selection.picks.length > (form.maxSelections ?? config.maxPicks);
  let draft = "";
  const clearDraft = () => { draft = ""; };
  const fields = `
      <label class="email-field" for="voterEmail">E-mail</label>
      <div class="email-entry" dir="ltr">
        <input class="email-input" id="voterEmail" type="text" inputmode="email" autocomplete="email" placeholder="請填寫您的 E-mail" aria-required="true" aria-describedby="emailHint">
        <span class="email-caret" aria-hidden="true" hidden><span></span></span>
      </div>
      <div class="email-suggestions" id="emailSuggestions" role="group" aria-label="常用信箱後綴">
        ${emailDomains.map(domain => `<button type="button" data-domain="${domain}">@${domain}</button>`).join("")}
      </div>
      <select class="email-domain" id="emailDomain" aria-label="快速選擇 E-mail 後綴">
        <option value="">快速選擇 E-mail 後綴</option>
        ${emailDomains.map(domain => `<option value="${domain}">@${domain}</option>`).join("")}
      </select>
      <p class="email-hint" id="emailHint">您的 E-mail 僅用於核對是否重複投票，以及於票選結果公布時寄送通知，不會作為其他用途。若重複提交，將以首次投票結果為準，不會重新計票。</p>
      <p class="draft-note">每人限投一次，送出後無法修改。票選結果將於 ${config.announce} 公布。</p>
      <p class="vote-error" id="voteError" role="alert"></p>`;

  function bind() {
    $("#dlg").addEventListener("close", clearDraft, { once: true });
    const input = $("#voterEmail");
    const suggestions = $("#emailSuggestions");
    input.oninput = () => {
      draft = input.value;
      const prefix = input.value.trim().split("@")[1]?.toLowerCase();
      for (const button of suggestions.children) {
        button.classList.toggle("is-match", !!prefix && button.dataset.domain.startsWith(prefix));
      }
      const emailValid = validEmail(input.value.trim());
      $("#doSend").disabled = !ballot.hasValidPickCount || !configured || exceedsFormLimit() || ballot.sending || !emailValid;
      const reasons = [];
      if (selection.picks.length > ballot.maxPicks) reasons.push(`最多只能選擇${ballot.maxPicks}個事件`);
      if (!emailValid) reasons.push("請填寫E-mail");
      const tip = $("#sendReason");
      const message = reasons.join("\n");
      if (tip.textContent !== message) tip.textContent = message;
      tip.hidden = !message;
      input.removeAttribute?.("aria-invalid");
    };
    input.onblur = () => {
      const email = input.value.trim();
      if (email && !validEmail(email)) {
        input.setAttribute("aria-invalid", "true");
      }
    };
    function applyDomain(domain) {
      if (input.disabled || !emailDomains.includes(domain)) return;
      const account = input.value.trim().split("@")[0];
      input.value = account + "@" + domain;
      input.oninput();
      input.focus();
      if (!account) input.setSelectionRange(0, 0);
    }
    suggestions.onclick = event => applyDomain(event.target.dataset.domain);
    const domainSelect = $("#emailDomain");
    domainSelect.onchange = () => {
      applyDomain(domainSelect.value);
      domainSelect.value = "";
    };
    $("#doSend").onclick = sendList;
    input.value = draft;
    input.oninput();
    showEmailCaret(input);
    if (ballot.hasValidPickCount && exceedsFormLimit()) {
      $("#voteError").textContent = `目前 Google 表單最多接受 ${form.maxSelections} 件。請調整清單，或保留清單稍後再試。`;
    } else if (!configured) {
      $("#doSend").disabled = true;
      $("#voteError").textContent = "投票服務尚未開放，請稍後再試。";
    }
  }

  async function sendList() {
    if (!ballot.editable || !ballot.hasValidPickCount || !configured || exceedsFormLimit()) return;
    const input = $("#voterEmail");
    const email = input.value.trim();
    if (!email) {
      $("#doSend").disabled = true;
      input.focus();
      return toast("請先填寫 E-mail");
    }
    if (!validEmail(email)) {
      $("#doSend").disabled = true;
      input.focus();
      input.setAttribute?.("aria-invalid", "true");
      input.scrollIntoView({ block: "center", behavior: "instant" });
      return;
    }
    const btn = $("#doSend"), back = $("#folderClose"), error = $("#voteError");
    const items = $(".folder-items"), domainSelect = $("#emailDomain");
    if (items) items.inert = true;
    ballot.sending = input.disabled = domainSelect.disabled = btn.disabled = back.disabled = true;
    error.textContent = "";
    btn.textContent = "送出中…";
    async function submit() {
      if (ballot.alreadySent()) return "此瀏覽器已投過票，請重新整理頁面。";
      if (ballot.hasEnded()) return "圈選已截止，謝謝你的關注。";
      if (!$("#dlg").open || !btn.isConnected) return "送出已取消。";
      const body = new URLSearchParams();
      selection.picks.forEach(code => body.append(form.picksEntry, code.padStart(2, "0")));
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
      if (items) items.inert = false;
      ballot.sending = input.disabled = domainSelect.disabled = btn.disabled = back.disabled = false;
      btn.textContent = "送出投票";
    }
    if (message) {
      if ($("#dlg").open && btn.isConnected) {
        error.textContent = message;
      }
      return;
    }
    $("#dlg").close();
    onSent();
    toast("謝謝你一起回顧這一年！");
  }
  return { fields, bind, sendList };
}
