import { $, esc } from "./ui.js";
import { openDialog } from "./dialog.js";
import { folderLabel, thumb as eventThumbnail } from "../exhibition.js";

export function createFolder(ballot, byCode, eventNumbers, submission, scrollToResult) {
  const { state: selection, minPicks, maxPicks } = ballot;
  let leave;
  function clearLeave() { leave = null; }
  function openFolder({ onLeave } = {}) {
    if (onLeave) {
      leave = onLeave;
      $("#dlg").addEventListener("close", clearLeave, { once: true });
    }
    const count = selection.picks.length;
    const remaining = maxPicks - count;
    const closed = ballot.hasEnded();
    const canEdit = ballot.editable && !closed;
    const canSubmit = canEdit && ballot.hasValidPickCount;
    const summary = selection.sent ? "這是你已送出的年度清單。" : closed ? "本年度圈選已截止。" :
      count < minPicks ? `${minPicks} 件即可送出，最多可選 ${maxPicks} 件。` :
      remaining < 0 ? `已選 ${count} 件，請移除 ${-remaining} 件再送出。` :
      remaining === 0 ? `你已選滿 ${maxPicks} 件新聞，可以送出你的結果。` :
      `你還可以選擇 ${remaining} 件新聞，讓重要議題被看見，或直接送出你的結果。`;
    openDialog(`
      <h2>${selection.sent || closed ? "我的年度大事" : folderLabel}</h2>
      <p class="folder-summary" role="status">${summary}</p>
      ${count ? `<ul class="folder-items">${[...selection.picks].sort((a, b) => eventNumbers.get(a) - eventNumbers.get(b)).map(code => {
        const event = byCode[code], thumb = eventThumbnail(event);
        const number = eventNumbers.get(code);
        return `<li><button class="folder-item" type="button" data-open="${esc(code)}" data-folder-item>
          <span class="event-number" aria-label="第 ${number} 號事件">${String(number).padStart(2, "0")}</span>
          ${thumb ? `<img src="${esc(thumb)}" alt="" width="72" height="48">` : ""}<span>${esc(event.title)}</span></button>
          ${canEdit ? `<button class="pick-remove folder-remove" type="button" data-folder-remove="${esc(code)}" aria-label="移除 ${esc(event.title)}">移除</button>` : ""}</li>`;
      }).join("")}</ul>` : `<p>讀到覺得重要的事件時圈選新聞，就會出現在這裡。</p>`}
      ${canSubmit ? submission.fields : ""}
      <div class="dlg-actions vote-actions">
        ${canSubmit ? `<button type="button" class="btn btn-primary" id="doSend" disabled>送出投票</button>` : ""}
        <button type="button" class="btn btn-ghost" id="folderClose">${selection.sent ? "查看我的結果" : "返回瀏覽"}</button>
        ${leave ? `<button type="button" class="btn btn-ghost" id="folderLeave">暫不投票</button>` : ""}
      </div>`);
    if (canSubmit) submission.bind();
    if (leave) $("#folderLeave").onclick = () => {
      if (!leave) return;
      const resume = leave;
      clearLeave();
      $("#dlg").close();
      resume();
    };
    $("#folderClose").onclick = () => {
      $("#dlg").close();
      if (selection.sent) scrollToResult();
    };
  }
  return openFolder;
}
