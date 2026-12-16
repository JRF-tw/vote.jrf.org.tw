export const $ = s => document.querySelector(s);
export const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const STAMP = cls => `<svg class="stamp-svg ${cls || ""}" viewBox="0 0 100 100" aria-hidden="true"><use href="#bu"/></svg>`;

let toastT, visibleToast;
export function toast(msg, t = $("#toast")) {
  if (visibleToast !== t) visibleToast?.classList.remove("show");
  visibleToast = t;
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600);
}
