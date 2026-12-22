export const $ = s => document.querySelector(s);
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* 外部連結只接受 https，避免資料誤植 javascript: 之類的網址 */
export const safeUrl = u => /^https:\/\//i.test(String(u ?? "")) ? String(u) : "#";
export const STAMP = cls => `<svg class="stamp-svg ${cls || ""}" viewBox="0 0 100 100" aria-hidden="true"><use href="#bu"/></svg>`;

export function voteButton(event, number, { large = false, selected = false, disabled = false } = {}) {
  const id = String(number).padStart(2, "0");
  return `<button type="button" class="vote-btn${large ? " vote-btn--lg" : ""}"
    data-event-id="${id}" data-pick="${esc(event.code)}" aria-pressed="${selected}"
    aria-label="圈選第 ${id} 號事件：${esc(event.title)}" ${disabled ? "disabled" : ""}>
    <span class="vote-btn__circle">${id}
      <span class="vote-btn__check" aria-hidden="true">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8l3 3 7-7"/></svg>
      </span>
    </span>
    <span class="vote-btn__label">
      <span class="vote-btn__label--off">${disabled ? "未圈選" : "點此圈選"}</span>
      <span class="vote-btn__label--on">${disabled ? "已圈選" : "點此取消"}</span>
    </span>
  </button>`;
}

let toastT, visibleToast;
export function toast(msg, t = $("#toast")) {
  if (visibleToast !== t) visibleToast?.classList.remove("show");
  visibleToast = t;
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600);
}
