import { $, esc, STAMP } from "./ui.js";
import { keyNews, ymd, fmtD, monthLabel } from "./event-dates.js";

export function createTimelineImages() {
  let eventImageObserver;
  function fit() {
    if (typeof ResizeObserver === "undefined") return;
    if (eventImageObserver) eventImageObserver.disconnect();
    const cards = [...document.querySelectorAll("#timeline .ev")];
    const resizeImages = () => cards.forEach(card => {
      const body = card.querySelector(".ev-body"), frame = card.querySelector(".ev-image");
      const img = frame && frame.querySelector("img.pic");
      if (!body || !img) return;
      const credit = frame.querySelector(".pic-source");
      const padding = getComputedStyle(frame);
      const creditStyle = credit && getComputedStyle(credit);
      const creditHeight = credit ? credit.getBoundingClientRect().height + parseFloat(creditStyle.marginTop) + parseFloat(creditStyle.marginBottom) : 0;
      const available = Math.max(0, body.getBoundingClientRect().height - parseFloat(padding.paddingTop) - parseFloat(padding.paddingBottom) - creditHeight);
      img.style.maxHeight = `${available}px`;
      // 限高時完整縮放圖片，避免裁掉直式圖的內容。
      const ratio = getComputedStyle(img).aspectRatio.split("/").map(Number);
      const naturalRatio = img.naturalWidth / img.naturalHeight;
      const displayRatio = ratio.length === 2 && ratio.every(Number.isFinite) ? ratio[0] / ratio[1] : naturalRatio;
      img.style.objectFit = card.classList?.contains("repeat") ? "cover" : img.clientWidth / displayRatio > available ? "contain" : "";
    });
    eventImageObserver = new ResizeObserver(resizeImages);
    cards.forEach(card => {
      eventImageObserver.observe(card.querySelector(".ev-body"));
      const credit = card.querySelector(".pic-source"), img = card.querySelector("img.pic");
      if (credit) eventImageObserver.observe(credit);
      if (img && !img.complete) img.addEventListener("load", resizeImages, { once: true });
    });
    resizeImages();
  }
  return { fit, disconnect: () => eventImageObserver?.disconnect() };
}

function groupTimeline(events) {
  const occurrences = events.flatMap(event => keyNews(event).map(news => ({ event, news })))
    .sort((x, y) => x.news.date.localeCompare(y.news.date) || Number(x.event.code) - Number(y.event.code));
  const months = new Map();
  const seen = new Set();
  for (const { event, news } of occurrences) {
    const month = news.date.slice(0, 7);
    if (!months.has(month)) months.set(month, []);
    months.get(month).push({ event, news, repeat: seen.has(event.code) });
    seen.add(event.code);
  }
  return [...months.values()];
}

export function createReview({ year: YEAR, pickRange, closed, state: selection, catalog, eventMarkup, tags }) {
  const { events, byCode, tagsOf, tagCounts, rankedTags, tagClass } = catalog;
  const { tagsHTML, hasPic, imgBtn, mediaStyle, paras } = eventMarkup;
  let months;
  const images = createTimelineImages();
  const main = html => { $("#main").innerHTML = html; };

  let tagsExpanded = false;
  const tagToggleHTML = () => `<div class="tag-toggle-row"><button class="more tag-toggle" data-toggle-tags="filters" aria-controls="filters" aria-expanded="${tagsExpanded}">${tagsExpanded ? "收合標籤" : "展開全部標籤"}</button></div>`;
  function toggleTagList(id) {
    if (id !== "filters") return;
    tagsExpanded = !tagsExpanded;
    $("#" + id).classList.toggle("expanded", tagsExpanded);
    const button = document.querySelector(`[data-toggle-tags="filters"]`);
    button.setAttribute("aria-expanded", String(tagsExpanded));
    button.textContent = tagsExpanded ? "收合標籤" : "展開全部標籤";
    renderReviewList();
  }

  /* ===================== 大事紀 ===================== */
  let filter = "全部";
  function toggleFilter(tag, eventCode) {
    if (tag !== "全部" && !tags.includes(tag)) return;
    filter = filter === tag ? "全部" : tag;
    renderReviewList();
    if (eventCode) requestAnimationFrame(() => {
      const card = document.querySelector(`#timeline [data-event-code="${eventCode}"]`);
      if (!card) return;
      const headerBottom = document.querySelector(".topbar")?.getBoundingClientRect().bottom || 0;
      window.scrollTo({
        top: Math.max(0, window.scrollY + card.getBoundingClientRect().top - headerBottom - 16),
        behavior: "instant"
      });
    });
  }
  function pageReview({ tag } = {}) {
    filter = tag || "全部";
    let notice = "";
    if (selection.sent) notice = `<div class="notice">你已經留下了自己的年度大事清單，有投票印章的是你圈的事件。<a href="#" data-go="result">看我的清單</a></div>`;
    else if (closed) notice = `<div class="notice">${YEAR} 年度大事的圈選已經結束，謝謝大家參與！</div>`;
    main(`
      <div class="wrap page-head">
        <h1 class="page-title">票選${YEAR}年司法大事</h1>
        <p class="page-sub">依時間順序回顧今年的 ${events.length} 件司法大事。讀到覺得重要的，就在右邊蓋個章，最後選出 ${pickRange} 件送出。</p>
      </div>
      <section style="padding-top:24px"><div class="wrap">
        ${notice}
        <div class="filters tag-options${tagsExpanded ? " expanded" : ""}" role="group" aria-label="依主題篩選" id="filters"></div>
        ${tagToggleHTML()}
        <div id="timeline"></div>
      </div></section>`);
    renderReviewList();
  }

  function renderReviewList() {
    const timeline = $("#timeline");
    if (!timeline) return;
    months ??= groupTimeline(events);
    const options = ["全部", ...rankedTags];
    // 收合後仍看得到正在使用的分類。
    const selectedIndex = options.indexOf(filter);
    if (!tagsExpanded && selectedIndex >= 5) {
      options.splice(selectedIndex, 1);
      options.splice(4, 0, filter);
    }
    $("#filters").innerHTML = options.map(t => {
      const n = t === "全部" ? events.length : tagCounts.get(t);
      return `<button class="chip${t === "全部" ? "" : ` ${tagClass(t)}`}" aria-pressed="${t === filter}" data-f="${esc(t)}">${esc(t)}<span class="n">${n}</span></button>`;
    }).join("");
    const locked = selection.sent || closed;
    timeline.className = locked ? "locked-list" : "";
    timeline.innerHTML = months.map(month => {
      const items = filter === "全部" ? month : month.filter(({ event }) => tagsOf(event).includes(filter));
      if (!items.length) return "";
      const x = ymd(items[0].news.date);
      return `<div class="month">
        <div class="month-label"><b>${x.m}月</b><small>${x.y}</small></div>
        <div class="month-events">${items.map(item => renderTimelineEntry(item, locked)).join("")}</div>
      </div>`;
    }).join("");
    images.fit();
  }

  function renderTimelineEntry({ event, news, repeat }, locked) {
    const picked = selection.picks.includes(event.code);
    const pick = `<button class="ev-pick" data-pick="${event.code}" aria-pressed="${picked}" ${locked ? "disabled" : ""} aria-label="${picked ? "取消圈選" : "圈選"}：${esc(event.title)}">
        <span class="ring">${STAMP()}</span><span class="pick-label">${locked ? (picked ? "我圈的" : "") : (picked ? "已圈" : "圈選")}</span>
      </button>`;
    const classes = `${picked ? "picked" : ""} ${hasPic(event) ? "" : "noimg"}`;
    if (repeat) return `<article class="ev repeat ${classes}" data-event-code="${event.code}">
      ${imgBtn(event, true)}
      <div class="ev-body">
        <h3><time class="repeat-date" datetime="${news.date.replaceAll("/", "-")}">${fmtD(news.date)}</time> <span class="news-source" style="${mediaStyle(news.media)}">${esc(news.media)}</span> <button class="repeat-news" data-open="${event.code}">${esc(news.title)}</button></h3>
        <p class="repeat-subtitle"><button class="repeat-review" data-open="${event.code}"><b>回看事件 ${event.code}｜</b><span class="repeat-event-title">${esc(event.title)}</span></button></p>
      </div>${pick}
    </article>`;
    const otherMonths = keyNews(event).filter(k => k !== news).map(k => monthLabel(k.date, YEAR));
    return `<article class="ev ${classes}" data-event-code="${event.code}">
      ${imgBtn(event)}
      <div class="ev-body">
        <div class="ev-top"><span class="ev-code">${event.code}</span>${tagsHTML(event, true, filter)}<span>${fmtD(news.date)}</span>${otherMonths.length ? `<span class="dup">相關事件也出現在${otherMonths.join("、")}</span>` : ""}</div>
        <h3>${esc(event.title)}</h3>
        <div class="sum">${paras(event.summary)}</div>
        <button class="btn btn-dark btn-small" data-open="${event.code}">看完整回顧</button>
      </div>
      ${pick}
    </article>`;
  }

  function updatePick(code) {
    const on = selection.picks.includes(code);
    // 只更新該事件的所有圈選入口，保留卡片、圖片尺寸與鍵盤焦點。
    document.querySelectorAll(`#timeline .ev-pick[data-pick="${code}"]`).forEach(button => {
      button.closest(".ev").classList.toggle("picked", on);
      button.setAttribute("aria-pressed", String(on));
      button.setAttribute("aria-label", `${on ? "取消圈選" : "圈選"}：${byCode[code].title}`);
      button.querySelector(".pick-label").textContent = on ? "已圈" : "圈選";
    });
  }

  return { render: pageReview, toggleFilter, toggleTagList, updatePick, disconnect: images.disconnect };
}
