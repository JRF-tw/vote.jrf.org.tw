import { $ } from "./ui.js";

export function openDialog(html) {
  $("#dlgInner").innerHTML = html;
  const dialog = $("#dlg");
  const title = $("#dlgInner").querySelector?.("h2");
  if (title) {
    title.id = "dlgTitle";
    title.tabIndex = -1;
  }
  if (!dialog.open) dialog.showModal();
  title?.focus({ preventScroll: true });
  dialog.scrollTop = 0;
  document.querySelectorAll("#dlgInner .d-pic img.pic").forEach(async img => {
    // 圖源先隱藏；包含快取圖片也等解碼完成，才在排版後顯示。
    try { await img.decode(); } catch { return; }
    requestAnimationFrame(() => {
      if (dialog.open && img.isConnected && img.naturalWidth > 0) {
        img.closest(".d-pic").classList.add("image-ready");
      }
    });
  });
}
