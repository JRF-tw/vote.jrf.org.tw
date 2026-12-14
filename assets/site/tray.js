import { $, esc } from "./ui.js";

export function createTray(ballot, byCode) {
  const { state: selection, closed, minPicks, maxPicks } = ballot;

  function trayLayout(count = selection.picks.length) {
    const slots = $("#traySlots"), css = getComputedStyle(slots);
    const width = slots.clientWidth;
    const normal = parseFloat(css.getPropertyValue("--tray-normal-size")) || 42;
    const small = parseFloat(css.getPropertyValue("--tray-small-size")) || 32;
    const gap = parseFloat(css.gap) || 8;
    const perRow = size => Math.max(1, Math.floor((width + gap) / (size + gap)));
    const normalColumns = perRow(normal);
    const compact = count > normalColumns;
    const columns = compact ? perRow(small) : normalColumns;
    return { columns, size: compact ? small : normal, scrollable: count > columns * 2,
      displaySlots: Math.max(count, Math.min(10, normalColumns)) };
  }

  function renderTray() {
    const n = selection.picks.length, max = maxPicks, over = n > max;
    const { columns, size, displaySlots, scrollable } = trayLayout(n);
    const slots = $("#traySlots");
    slots.style.setProperty("--tray-size", `${size}px`);
    slots.style.setProperty("--tray-columns", columns);
    slots.classList.toggle("scrollable", scrollable);
    let html = selection.picks.map((c, i) => `<span class="pick-wrap">
        <button class="pick-chip ${i >= max ? "extra" : ""}" data-unpick="${c}" aria-label="取消圈選 ${c}：${esc(byCode[c].title)}" ${scrollable ? `title="${esc(byCode[c].title)}"` : ""}>${c}</button>
        ${scrollable ? "" : `<span class="tip"><button class="tip-box" data-open="${c}"><span class="tt">${esc(byCode[c].title)}</span><small>點標題看完整回顧，點編號取消圈選</small></button></span>`}
      </span>`).join("");
    for (let i = n; i < displaySlots; i++) {
      const slotType = i < max ? "available" : "preview";
      html += `<span class="tray-slot ${slotType}" aria-label="${slotType === "available" ? "可投票空格" : "示意空格，不列入投票"}"></span>`;
    }
    slots.innerHTML = html;
    const number = value => `<span class="tray-number">${value}</span>`;
    $("#trayText").innerHTML = n === 0
      ? `<b>我的年度大事</b><br>圈選 ${minPicks}～${max} 件即可送出`
      : over
        ? `<b class="warn">已圈 ${number(n)} 件</b><br>請取消 ${number(n - max)} 件再送出`
        : `<b>已圈 ${number(n)} 件</b><br>可以送出你的清單`;
    $("#tray").classList.toggle("over", over);
    $("#submitBtn").disabled = !ballot.hasValidPickCount;
    $("#tray").classList.toggle("hide", selection.sent || closed);
    $("#tray").inert = selection.sent || closed;
  }
  return { layout: trayLayout, render: renderTray };
}
