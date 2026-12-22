import { $, esc, voteButton } from "./ui.js";
import { openDialog } from "./dialog.js";
import { dateOf } from "./event-dates.js";

export function createEventDetail({ data, yearData, devPreview, ballot, eventMarkup, openFolder, getExhibit, eventNumbers }) {
  const { state: selection } = ballot;
  const { tagsHTML, hasPic, picHTML, picCredit, paras, timelineHTML } = eventMarkup;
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
    const current = detailsYear === yearData;
    const vote = current ? voteButton(event, eventNumbers.get(code), {
      large: true, selected: selection.picks.includes(code), disabled: !ballot.editable
    }) : "";
    const meta = `<div class="d-meta">${tagsHTML(event, exhibit ? "detail" : false, exhibit?.snapshot().tag)}<span>${dateOf(event)}</span></div>`;
    openDialog(`
      <div class="detail-sticky-header">
        ${vote}
        <h2 class="d-title">${esc(event.title)}</h2>
        <button type="button" class="dlg-close detail-sticky-close" id="dlgDetailClose" aria-label="關閉">×</button>
      </div>${meta}
      ${hasPic(event) ? `<div class="d-pic">${picHTML(event, true)}${picCredit(event)}</div>` : ""}
      <h3 class="d-sec">事件回顧</h3>
      <div class="full">${event.full ? eventMarkup.fullHTML(event) : paras(event.summary) + (devPreview ? `<p class="draft-note" style="text-indent:0">詳細版撰寫中，目前先顯示簡短版。</p>` : "")}</div>
      <h3 class="d-sec">相關事件時間軸</h3>
      ${timelineHTML(event)}
      <div class="dlg-actions" style="margin-top:24px">
        <button class="btn btn-ghost" id="dlgBack">${fromFolder ? "返回清單" : "關閉"}</button>
      </div>`);
    $("#dlgBack").onclick = fromFolder ? openFolder : () => $("#dlg").close();
    $("#dlgDetailClose").onclick = () => $("#dlg").close();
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
