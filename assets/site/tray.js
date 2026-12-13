import { $, esc } from "./ui.js";

export function createTray({ state: selection, closed, maxPicks }, byCode) {
  function trayLayout(count = selection.picks.length) {
    const slots = $("#traySlots"), css = getComputedStyle(slots);
    const width = slots.clientWidth;
    const normal = parseFloat(css.getPropertyValue("--tray-normal-size")) || 42;
    const small = parseFloat(css.getPropertyValue("--tray-small-size")) || 32;
    const gap = parseFloat(css.gap) || 8;
    const perRow = size => Math.max(1, Math.floor((width + gap) / (size + gap)));
    const normalColumns = perRow(normal), capacity = perRow(small) * 2;
    const compact = count > normalColumns;
    const columns = compact ? Math.max(perRow(small), Math.ceil(count / 2)) : normalColumns;
    return { capacity, columns, size: compact ? Math.min(small, (width - gap * (columns - 1)) / columns) : normal,
      displaySlots: Math.max(count, Math.min(10, normalColumns)) };
  }

  function renderTray() {
    const n = selection.picks.length, max = maxPicks, over = n > max;
    const { columns, size, displaySlots } = trayLayout(n);
    $("#traySlots").style.setProperty("--tray-size", `${size}px`);
    $("#traySlots").style.setProperty("--tray-columns", columns);
    let html = selection.picks.map((c, i) => `<span class="pick-wrap">
        <button class="pick-chip ${i >= max ? "extra" : ""}" data-unpick="${c}" aria-label="取消圈選 ${c}：${esc(byCode[c].title)}">${c}</button>
        <span class="tip"><button class="tip-box" data-open="${c}"><span class="tt">${esc(byCode[c].title)}</span><small>點標題看完整回顧，點編號取消圈選</small></button></span>
      </span>`).join("");
    for (let i = n; i < displaySlots; i++) {
      const slotType = i < max ? "available" : "preview";
      html += `<span class="tray-slot ${slotType}" aria-label="${slotType === "available" ? "可投票空格" : "示意空格，不列入投票"}"></span>`;
    }
    $("#traySlots").innerHTML = html;
    const number = value => `<span class="tray-number">${value}</span>`;
    $("#trayText").innerHTML = n === 0
      ? `<b>我的年度大事</b><br>讀到覺得重要的事件，就在右邊蓋章`
      : over
        ? `<b class="warn">已圈 ${number(n)} 件</b><br>送出需要剛好 ${number(max)} 件，請再取消 ${number(n - max)} 件`
        : `<b>已圈 ${number(n)} 件</b><br>${n < max ? `還可以再圈 ${number(max - n)} 件才能送出` : "圈滿了！完成你的年度大事清單吧"}`;
    $("#tray").classList.toggle("over", over);
    $("#submitBtn").disabled = n !== max;
    $("#tray").classList.toggle("hide", selection.sent || closed);
    $("#tray").inert = selection.sent || closed;
  }
  return { layout: trayLayout, render: renderTray };
}
