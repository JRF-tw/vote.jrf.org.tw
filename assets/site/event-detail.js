import { $, esc, STAMP } from "./ui.js";
import { openDialog } from "./dialog.js";
import { dateOf, fmtD } from "./event-dates.js";

export function createEventDetail({ data, yearData, devPreview, ballot, eventMarkup, togglePick, openFolder, getExhibit }) {
  const { state: selection } = ballot;
  const { tagsHTML, hasPic, picHTML, picCredit, paras, mediaStyle } = eventMarkup;
  /* 從主題新聞球空白處退回的新聞頁：再次點詳情外背景時退回全部新聞 */
  let detailBackToAll = false, resetTopicOnClose = false;
  function openDetail(code, year, trigger, { backToAll = false } = {}) {
    const exhibit = getExhibit();
    const detailsYear = year ? data[year] : yearData;
    const event = detailsYear?.events.find(x => x.code === code);
    if (!event) return;
    detailBackToAll = !!backToAll;
    if (!detailBackToAll) exhibit?.clearReturn();
    const fromFolder = trigger?.hasAttribute("data-folder-item");
    const origin = trigger?.getBoundingClientRect();
    const stickyDetail = exhibit && !fromFolder;
    const canPick = detailsYear === yearData && ballot.editable;
    const on = selection.picks.includes(code);
    const pickLabel = on ? "移除" : exhibit ? "加入候選清單" : "圈選";
    const title = `<h2 class="d-title">${esc(event.title)}</h2>`;
    const meta = `<div class="d-meta">${tagsHTML(event, exhibit ? "detail" : false, exhibit?.snapshot().tag)}<span>${dateOf(event)}</span></div>`;
    openDialog(`
      ${stickyDetail ? `<div class="detail-sticky-header">
        ${canPick ? `<button type="button" class="detail-pick-ring" id="dlgPickRing" aria-label="圈選這則新聞" aria-pressed="${on}" title="${on ? "取消圈選" : "加入候選清單"}">
          <span class="detail-pick-label" aria-hidden="true">點此<br>圈選</span>${STAMP()}
        </button>` : ""}
        ${title}
        <button type="button" class="dlg-close detail-sticky-close" id="dlgDetailClose" aria-label="關閉">×</button>
      </div>${meta}` : `${meta}${title}`}
      ${hasPic(event) ? `<div class="d-pic">${picHTML(event, true)}${picCredit(event)}</div>` : ""}
      <h3 class="d-sec">事件回顧</h3>
      <div class="full">${event.full ? paras(event.full) : paras(event.summary) + (devPreview ? `<p class="draft-note" style="text-indent:0">詳細版撰寫中，目前先顯示簡短版。</p>` : "")}</div>
      <h3 class="d-sec">相關事件時間軸</h3>
      <ol class="tl">${[...event.news].sort((x, y) => x.date.localeCompare(y.date)).map(n => `
        <li class="${n.key ? "key" : ""}"><${n.url ? `a href="${esc(n.url)}" target="_blank" rel="noopener"` : `div class="nolink"`}>
          <span class="when">${fmtD(n.date)}</span>
          <span class="h">${esc(n.title)}</span><span class="media" style="${mediaStyle(n.media)}">${esc(n.media)}</span>
        </${n.url ? "a" : "div"}></li>`).join("")}</ol>
      <div class="dlg-actions" style="margin-top:24px">
        ${canPick && !stickyDetail ? `<span class="detail-pick-action">
          <button type="button" class="btn ${on ? "pick-remove" : "btn-primary"}" id="dlgPick">${pickLabel}</button>
          ${!on ? `<span class="detail-pick-stamp is-stamping" id="dlgPickStamp" hidden>${STAMP()}</span>` : ""}
        </span>` : ""}
        <button class="btn btn-ghost" id="dlgBack">${fromFolder ? "返回資料夾" : "關閉"}</button>
      </div>`);
    $("#dlgBack").onclick = fromFolder ? openFolder : () => $("#dlg").close();
    if (stickyDetail) {
      $("#dlgDetailClose").onclick = $("#dlgBack").onclick;
      if (canPick) {
        const pickRing = $("#dlgPickRing");
        pickRing.onclick = () => {
          if (!ballot.editable) return;
          togglePick(code, pickRing);
          const picked = selection.picks.includes(code);
          pickRing.setAttribute("aria-pressed", String(picked));
          pickRing.title = picked ? "取消圈選" : "加入候選清單";
        };
      }
      return;
    }
    const pickButton = $("#dlgPick");
    if (pickButton) pickButton.onclick = async () => {
      if (pickButton.disabled || !ballot.editable) return;
      pickButton.disabled = true;
      togglePick(code);
      const added = !on && selection.picks.includes(code);
      const stamp = added ? $("#dlgPickStamp") : null;
      if (stamp) {
        stamp.hidden = false;
        const animations = stamp.querySelector(".stamp-svg").getAnimations();
        if (animations.length) await Promise.allSettled(animations.map(animation => animation.finished));
      }
      const dialog = $("#dlg");
      if (!dialog.open || !pickButton.isConnected) return;
      if (fromFolder) openFolder();
      else dialog.close();
      if (added) getExhibit()?.file(event, origin);
    };
  }

  function closeOnBackdrop() {
    resetTopicOnClose = detailBackToAll;
    $("#dlg").close();
  }

  function onClose() {
    detailBackToAll = false;
    if (!resetTopicOnClose) return;
    resetTopicOnClose = false;
    getExhibit()?.enterTopic("全部", null);
  }

  return { openDetail, closeOnBackdrop, onClose };
}
