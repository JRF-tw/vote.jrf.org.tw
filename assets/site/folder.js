import { $, esc } from "./ui.js";
import { openDialog } from "./dialog.js";
import { thumb as eventThumbnail } from "../exhibition.js";

export function createFolder(ballot, byCode, confirmList, scrollToResult) {
  const { state: selection, closed, minPicks, maxPicks } = ballot;
  function openFolder() {
    const count = selection.picks.length;
    const canEdit = ballot.editable;
    const summary = selection.sent ? "這是你已送出的年度清單。" : closed ? "本年度圈選已截止。" :
      count < minPicks ? `${minPicks} 件即可送出，最多可選 ${maxPicks} 件。` :
      count > maxPicks ? `已選 ${count} 件，請移除 ${count - maxPicks} 件再送出。` :
      `已選 ${count} 件，可以送出你的清單。`;
    openDialog(`
      <h2>我的重大新聞</h2>
      <p class="folder-summary" role="status">${summary}</p>
      ${count ? `<ul class="folder-items">${selection.picks.map(code => {
        const event = byCode[code], thumb = eventThumbnail(event);
        return `<li><button class="folder-item" type="button" data-open="${esc(code)}" data-folder-item>
          ${thumb ? `<img src="${esc(thumb)}" alt="" width="72" height="48">` : ""}<span>${esc(event.title)}</span></button>
          ${canEdit ? `<button class="pick-remove folder-remove" type="button" data-folder-remove="${esc(code)}" aria-label="移除 ${esc(event.title)}">移除</button>` : ""}</li>`;
      }).join("")}</ul>` : `<p>讀到覺得重要的事件時，點「加入候選清單」就會出現在這裡。</p>`}
      <div class="dlg-actions">
        ${canEdit ? `<button type="button" class="btn btn-primary" id="folderSubmit" ${ballot.hasValidPickCount ? "" : "disabled"}>送出我的清單</button>` : ""}
        <button type="button" class="btn btn-ghost" id="folderClose">${selection.sent ? "查看我的結果" : "回到新聞球"}</button>
      </div>`);
    if (canEdit) $("#folderSubmit").onclick = confirmList;
    $("#folderClose").onclick = () => {
      $("#dlg").close();
      if (selection.sent) scrollToResult();
    };
  }
  return openFolder;
}
