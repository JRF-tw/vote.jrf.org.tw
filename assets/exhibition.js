import { voteButton } from "./site/ui.js";
import { playFolderPickup } from "./site/folder-pickup.js";
import { mount as mountSphere } from "./photo-sphere.js";
import { mount as mountJourney } from "./exhibition-journey.js";
import { fmtD, ymd } from "./site/event-dates.js";

const thumb = event => event.imageThumbnail || event.image?.replace(/(images\/\d+\/)(\d+)(\.png)$/i, "$1thumbs/$2.jpg");
const folderLabel = "送出投票";
const folderIcon = '<svg viewBox="0 0 48 42" fill="none" aria-hidden="true"><path class="folder-back" d="M3 12V5h16l6 6h20v7H3Z"/><path class="folder-front" d="M3 15h42v23H3z"/><path d="M8 23h14" stroke="currentColor" stroke-width="2"/></svg>';
const arrow = '<span aria-hidden="true">↗</span>';
const dropdownChevron = '<svg aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="m5 7.5 5 5 5-5" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function markup({ events, tags, year, announce, pickRange, esc, firstKey, monthLabel, stamp, tagsHTML, tagClass = () => "", tagsOf = e => e.tags || [], eventNumbers }) {
  eventNumbers ??= new Map(events.map((event, index) => [event.code, index + 1]));
  const groupByMonth = list => {
    const grouped = new Map();
    for (const event of list) {
      const month = monthLabel(firstKey(event));
      if (!grouped.has(month)) grouped.set(month, []);
      grouped.get(month).push(event);
    }
    return grouped;
  };
  const topicEntries = new Map(tags.map(tag => [tag, events.filter(event => tagsOf(event).includes(tag))]));

  function monthItem(event) {
    const date = firstKey(event);
    const { m, d } = ymd(date);
    const photo = event.image;
    const number = eventNumbers.get(event.code);
    return `<li class="exhibit-month-item">
      <time class="exhibit-month-day" datetime="${esc(date.replaceAll("/", "-"))}">${m}月${d}日</time>
      ${photo ? `<button type="button" class="exhibit-month-photo-open" data-open="${esc(event.code)}" aria-label="開啟新聞：${esc(event.title)}">
        <img class="exhibit-month-photo" src="${esc(photo)}" alt="" width="420" height="280" loading="lazy" decoding="async">
      </button>` : ""}
      <div class="exhibit-month-story">
        <div class="exhibit-month-meta">
          ${tagsHTML(event)}<time datetime="${esc(date.replaceAll("/", "-"))}">${fmtD(date)}</time>
        </div>
        <button type="button" class="exhibit-month-title" data-open="${esc(event.code)}"><span>${esc(event.title)}</span></button>
      </div>
      <div class="vote-cell">${voteButton(event, number)}</div>
    </li>`;
  }

  /* 依月份與依主題共用同一種分月清單形式 */
  const monthSections = list => [...groupByMonth(list)].map(([month, entries]) =>
    `<section class="exhibit-month"><h3>${esc(month)}</h3><ul>${entries.map(monthItem).join("")}</ul></section>`
  ).join("");

  return `
    <div class="exhibit-journey" data-sc-act="pin" data-sc-span="3.65">
      <div class="exhibit-stage" data-sc-stage>
        <div class="exhibit-depth" aria-hidden="true"></div>
        <section class="exhibit-curtain" aria-labelledby="exhibit-title">
          <img class="exhibit-curtain-logo" src="images/JRF-Logo2.png" alt="民間司法改革基金會" width="960" height="211">
          <div class="wrap">
            <h1 id="exhibit-title">${year}年度司法<span>大事紀</span></h1>
            <p>新聞會過去，但重要的事不該被遺忘。</p>
          </div>
          <a class="exhibit-scroll-cue" href="#exhibit-callout" aria-label="前往年度司法大事回顧">
            <span class="exhibit-scroll-icon" aria-hidden="true"><span></span><span></span></span>
          </a>
        </section>
    <section class="exhibit-hero" aria-labelledby="exhibit-callout">
      <div class="wrap">
        <div class="exhibit-hero-grid">
          <div class="exhibit-intro">
            <h2 class="exhibit-callout" id="exhibit-callout" tabindex="-1"><span>2026 發生哪些司法大事？</span><span class="exhibit-callout-sub">選出你心中的<span class="exhibit-title-underline">年度司法新聞</span></span></h2>
            <a class="btn exhibit-hero-start" href="#vote" data-exhibit-jump>開始回顧與票選 <span aria-hidden="true">↓</span></a>
          </div>
          <a class="exhibit-cover" href="#vote" data-exhibit-jump aria-label="進入新聞球瀏覽司法新聞" inert>
            <span class="cover-reticle" aria-hidden="true"></span>
          </a>
        </div>
        <ol class="exhibit-guide" role="list" aria-label="票選方式">
          <li><span class="exhibit-guide-number" aria-hidden="true">1</span><div><b>回顧</b><p>瀏覽今年的司法大事</p></div></li>
          <li><span class="exhibit-guide-number" aria-hidden="true">2</span><div><b>投票</b><p>選出你在乎的 7 則事件</p></div></li>
          <li><span class="exhibit-guide-number" aria-hidden="true">3</span><div><b>分享</b><p>將你的專屬圖卡分享出去</p></div></li>
        </ol>
      </div>
    </section>
    <section class="exhibition" id="exhibition" aria-label="探索司法大事">
      <div class="wrap">
        <div class="exhibit-heading">
          <div class="exhibit-view">
            <button type="button" id="exhibit-view-toggle" aria-expanded="false" aria-controls="exhibit-view-options">
              <span>切換瀏覽模式</span>${dropdownChevron}
            </button>
            <div id="exhibit-view-options" role="group" aria-label="瀏覽方式">
              <button type="button" data-view="sphere" aria-controls="exhibit-sphere" aria-pressed="true">新聞球</button>
              <button type="button" data-view="months" aria-controls="exhibit-months" aria-pressed="false">依月份瀏覽</button>
              <button type="button" data-view="topics" aria-controls="exhibit-topics" aria-pressed="false">依主題瀏覽</button>
            </div>
          </div>
        </div>
        <div class="exhibit-gallery">
          <div class="exhibit-filter">
            <button type="button" id="exhibit-filter-toggle" aria-expanded="false" aria-controls="exhibit-tags">
              <span>全部</span>
              ${dropdownChevron}
            </button>
            <div id="exhibit-tags" hidden>
              ${["全部", ...tags].map(tag => `<button type="button" data-topic="${esc(tag)}" aria-pressed="${tag === "全部"}"><span>${esc(tag)}</span></button>`).join("")}
            </div>
          </div>
          <p class="exhibit-matches" role="status">${events.length} 件事件</p>
          <div class="sphere-area" id="exhibit-sphere" role="group" tabindex="0" aria-label="新聞球，可拖曳或按方向鍵旋轉，在球體區域外捲動可繼續瀏覽">
            <div class="sphere-rings" aria-hidden="true"></div>
            ${events.map(event => `<div class="sphere-position" data-event="${esc(event.code)}"><button type="button" class="sphere-photo" data-open="${esc(event.code)}" aria-label="${esc(event.title)}">
              <img src="${esc(event.image)}" alt="" width="420" height="280" loading="eager" decoding="async">
              ${stamp("exhibit-picked sphere-picked")}
            </button></div>
            <span class="sphere-title" aria-hidden="true" hidden>${esc(event.title)}</span>`).join("")}
          </div>
          <div class="exhibit-months" id="exhibit-months" hidden>
            ${monthSections(events)}
          </div>
          <div class="exhibit-topics" id="exhibit-topics" hidden>
            <div class="exhibit-topic-wall" data-topic-wall>
              <div class="exhibit-topics-head"><h3>依主題回顧</h3><p>依事件標籤探索今年的司法大事；同一事件可以有多個標籤。</p></div>
              <div class="exhibit-topic-cards" data-nosnippet>
                ${tags.map(tag => `<button type="button" class="exhibit-topic-card ${esc(tagClass(tag))}" data-topic-card="${esc(tag)}" aria-pressed="false"><span class="exhibit-topic-name">${esc(tag)}</span><span class="exhibit-topic-count">${topicEntries.get(tag).length} 件事件</span></button>`).join("")}
              </div>
            </div>
            <div class="exhibit-topic-news" data-topic-news hidden>
              <div class="exhibit-topic-news-head">
                <button type="button" class="exhibit-topic-back" data-topic-back>← 返回主題列表</button>
                <h4 tabindex="-1" data-topic-news-title></h4>
              </div>
              ${tags.map(tag => `<section class="exhibit-topic-news-section" data-topic-section="${esc(tag)}" hidden>${monthSections(topicEntries.get(tag))}</section>`).join("")}
            </div>
          </div>
          <div class="exhibit-actions">
            <button type="button" class="exhibit-folder" data-exhibit-submit aria-haspopup="dialog">
              ${folderIcon}<span>${folderLabel}</span><strong>0</strong>
            </button>
          </div>
        </div>
        <span class="exhibit-sr" data-exhibit-selection role="status"></span>
      </div>
    </section>
      </div>
    </div>
    <section class="exhibit-result" id="exhibit-result" data-sc-act="flow" hidden></section>
    <section class="exhibit-more" aria-labelledby="exhibit-more-title" data-sc-act="flow">
      <div class="wrap">
        <h2 id="exhibit-more-title">了解更多</h2>
        <div class="exhibit-links">
          <a href="#polls" data-exhibit-reading="polls" aria-haspopup="dialog"><span aria-hidden="true">🔎</span><div><h3>司法民調</h3><p>這一年，民眾怎麼看司法？各單位的調查一次看懂。</p></div>${arrow}</a>
          <a href="#about" data-exhibit-reading="about" aria-haspopup="dialog"><span aria-hidden="true">💬</span><div><h3>關於這個網站</h3><p>為什麼要回顧一年的司法大事？事件是怎麼整理的？</p></div>${arrow}</a>
          <a href="#donate" data-exhibit-reading="donate" aria-haspopup="dialog"><span aria-hidden="true">⭐</span><div><h3>捐款支持</h3><p>請支持司改會以堅定的精神及實際的行動，持續監督、推動司法改革。</p></div>${arrow}</a>
          <a href="#result" data-go="result"><span aria-hidden="true">🗳️</span><div><h3>查看年度票選結果</h3><p>票選結果將於 ${announce} 公布。</p></div>${arrow}</a>
        </div>
      </div>
    </section>`;
}

function mount(root, { events, tagsOf, onReturnToDetail, onReady, onViewChange }, previous = {}) {
  const gallery = root.querySelector(".exhibit-gallery");
  const area = root.querySelector("#exhibit-sphere");
  const months = root.querySelector("#exhibit-months");
  const monthCards = [...months.querySelectorAll(".exhibit-month-item")];
  const topicsPanel = root.querySelector("#exhibit-topics");
  const topicWall = root.querySelector("[data-topic-wall]");
  const topicNews = root.querySelector("[data-topic-news]");
  const topicNewsTitle = root.querySelector("[data-topic-news-title]");
  const topicCards = [...root.querySelectorAll("[data-topic-card]")];
  const topicSections = [...root.querySelectorAll("[data-topic-section]")];
  const folder = root.querySelector("[data-exhibit-submit]");
  const folderCount = folder.querySelector("strong");
  const tagToggle = root.querySelector("#exhibit-filter-toggle");
  const tagsPanel = root.querySelector("#exhibit-tags");
  const tags = [...tagsPanel.querySelectorAll("[data-topic]")];
  const matchCount = root.querySelector(".exhibit-matches");
  const viewControl = root.querySelector(".exhibit-view");
  const viewToggle = viewControl.querySelector("#exhibit-view-toggle");
  const views = [...viewControl.querySelectorAll("[data-view]")];
  const matches = new Map(events.map(event => [event.code, tagsOf(event)]));
  /* 主題篩選只作用於新聞球；依月份瀏覽一律顯示全部新聞 */
  const tiles = [...gallery.querySelectorAll(".sphere-position[data-event]")];
  const picked = [...gallery.querySelectorAll("[data-open]")];
  const pickButtons = [...gallery.querySelectorAll("[data-pick]")];
  const sphere = mountSphere(area, previous.angles);
  let ready = true;
  const listeners = new AbortController();
  const listen = (target, type, handler) => target.addEventListener(type, handler, { signal: listeners.signal });
  const allTopics = "全部";
  const filter = tagToggle.closest(".exhibit-filter");
  /* 每次進入新聞球一律篩選為全部（詳情頁主題標籤進入的指定標籤狀態除外） */
  let lockedTag = allTopics, previewTag;
  let view = ["sphere", "months", "topics"].includes(previous.view) ? previous.view : "sphere";
  let pickCount, returnCode = null;
  let topicLevel = "wall", selectedTopic = null;
  let cardHeightFrame = 0;
  let cancelPickup;

  const mobileList = matchMedia("(max-width: 700px), (max-height: 490px) and (pointer: coarse)");
  function measureCardHeight() {
    cardHeightFrame = 0;
    if (!ready || view === "sphere" || (view === "topics" && topicLevel !== "news")) return;

    if (mobileList.matches) {
      gallery.style.removeProperty("--month-card-height");
      return;
    }

    // Measure the full timeline at the current list width, even when a topic shows only a few cards.
    if (view === "topics") {
      months.style.inlineSize = `${topicNews.getBoundingClientRect().width}px`;
      months.classList.add("exhibit-months-measuring");
    }
    gallery.style.removeProperty("--month-card-height");
    const tallest = monthCards.reduce((height, card) => Math.max(height, card.getBoundingClientRect().height), 0);
    if (view === "topics") {
      months.classList.remove("exhibit-months-measuring");
      months.style.removeProperty("inline-size");
    }
    gallery.style.setProperty("--month-card-height", `${Math.ceil(tallest)}px`);
  }

  function scheduleCardHeight() {
    if (!cardHeightFrame) cardHeightFrame = requestAnimationFrame(measureCardHeight);
  }

  listen(window, "resize", scheduleCardHeight);
  if (document.fonts) listen(document.fonts, "loadingdone", scheduleCardHeight);

  function applyTag() {
    const tag = previewTag || lockedTag;
    const isMatch = code => tag === allTopics || matches.get(code).includes(tag);
    tagToggle.firstElementChild.textContent = lockedTag;
    tags.forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.topic === lockedTag));
      button.toggleAttribute("data-preview", button.dataset.topic === previewTag);
    });
    topicCards.forEach(card => card.setAttribute("aria-pressed", String(card.dataset.topicCard === lockedTag)));
    tiles.forEach(tile => {
      const visible = isMatch(tile.dataset.event);
      tile.classList.toggle("filtered", !visible);
      tile.inert = !visible;
    });
    const matching = events.filter(event => isMatch(event.code)).map(event => event.code);
    matchCount.textContent = `${matching.length} 件事件`;
    sphere.focusTopic(ready && tag !== allTopics ? matching : []);
  }

  function renderView() {
    gallery.classList.toggle("exhibit-gallery-list", ready && view !== "sphere");
    area.hidden = ready && view !== "sphere";
    if (ready && view === "sphere") sphere.resumeAutoRotate();
    months.hidden = !ready || view !== "months";
    topicsPanel.hidden = !ready || view !== "topics";
    views.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.view === view)));
    scheduleCardHeight();
  }

  function setView(nextView) {
    view = nextView;
    renderView();
  }

  function showTopicsWall(focusCard = false) {
    topicLevel = "wall";
    topicWall.hidden = false;
    topicNews.hidden = true;
    topicsPanel.scrollTop = 0;
    if (focusCard) topicCards.find(card => card.dataset.topicCard === selectedTopic)?.focus({ preventScroll: true });
  }

  /* 主題牆點選：篩選切換為該標籤，進入該主題的新聞牆 */
  function selectTopic(tag) {
    if (!tag || !tags.some(button => button.dataset.topic === tag)) return;
    lockedTag = tag;
    previewTag = undefined;
    returnCode = null;
    selectedTopic = tag;
    topicLevel = "news";
    setTagsOpen(false);
    applyTag();
    topicWall.hidden = true;
    topicNews.hidden = false;
    topicSections.forEach(section => { section.hidden = section.dataset.topicSection !== tag; });
    topicNewsTitle.textContent = `${tag}｜${events.filter(event => matches.get(event.code).includes(tag)).length} 件事件`;
    topicsPanel.scrollTop = 0;
    topicNewsTitle.focus({ preventScroll: true });
    scheduleCardHeight();
  }

  /* 主題檢視的空白處退回：新聞牆 → 主題牆（清單卡片表面除外）；三種檢視各自為最上層，不互退 */
  function backFromTopics() {
    if (topicLevel === "news") showTopicsWall();
    else setTagsOpen(false);
  }

  function setTagsOpen(open) {
    if (open) setViewMenuOpen(false);
    tagsPanel.hidden = !open;
    tagToggle.setAttribute("aria-expanded", String(open));
  }

  const viewMenuIsOpen = () => viewToggle.getAttribute("aria-expanded") === "true";
  function setViewMenuOpen(open) {
    viewToggle.setAttribute("aria-expanded", String(open));
  }

  function clearPreview() {
    if (!previewTag) return;
    previewTag = undefined;
    applyTag();
  }

  function resetFilter() {
    lockedTag = allTopics;
    previewTag = undefined;
    returnCode = null;
    applyTag();
    setTagsOpen(false);
  }

  /* 詳情頁主題標籤：切換左上角篩選到該標籤並進入新聞球，記住要退回的新聞 */
  function enterTopic(tag, code) {
    if (tag !== allTopics && !tags.some(button => button.dataset.topic === tag)) return;
    lockedTag = tag;
    previewTag = undefined;
    returnCode = code || null;
    setTagsOpen(false);
    applyTag();
    setView("sphere");
    onViewChange?.(view);
    tagToggle.focus({ preventScroll: true });
  }

  function closeTags() {
    clearPreview();
    setTagsOpen(false);
  }

  listen(tagToggle, "click", event => {
    // A mouse may already have opened the panel before the click.
    setTagsOpen(tagsPanel.hidden || (event.pointerType === "mouse" && filter.matches(":hover")));
  });
  listen(filter, "pointerenter", event => {
    if (event.pointerType === "mouse") setTagsOpen(true);
  });
  listen(filter, "pointerleave", event => {
    if (event.pointerType === "mouse") closeTags();
  });
  listen(tagToggle, "pointerenter", clearPreview);
  for (const button of tags) {
    listen(button, "pointerenter", event => {
      if (event.pointerType !== "mouse") return;
      previewTag = button.dataset.topic;
      applyTag();
    });
    listen(button, "pointerleave", clearPreview);
  }
  listen(filter, "keydown", event => {
    if (event.key !== "Escape" || tagsPanel.hidden) return;
    event.stopPropagation();
    closeTags();
    tagToggle.focus();
  });
  listen(viewToggle, "click", () => {
    closeTags();
    setViewMenuOpen(!viewMenuIsOpen());
  });
  listen(viewControl, "keydown", event => {
    if (event.key !== "Escape" || !viewMenuIsOpen()) return;
    event.stopPropagation();
    setViewMenuOpen(false);
    viewToggle.focus({ preventScroll: true });
  });
  listen(viewControl, "focusout", event => {
    if (!viewControl.contains(event.relatedTarget)) setViewMenuOpen(false);
  });
  listen(document, "pointerdown", event => {
    if (viewMenuIsOpen() && !viewControl.contains(event.target)) setViewMenuOpen(false);
  });
  listen(root, "click", event => {
    const topic = event.target.closest("[data-topic]");
    if (topic) {
      if (topic.dataset.topic === allTopics) {
        resetFilter();
        tagToggle.focus({ preventScroll: true });
      } else {
        lockedTag = topic.dataset.topic;
        previewTag = undefined;
        returnCode = null;
        applyTag();
        setTagsOpen(false);
        tagToggle.focus({ preventScroll: true });
      }
      return;
    }
    const viewButton = event.target.closest("[data-view]");
    if (viewButton) {
      if (viewButton.dataset.view === "sphere") {
        lockedTag = allTopics;
        previewTag = undefined;
        returnCode = null;
        applyTag();
      }
      setView(viewButton.dataset.view);
      onViewChange?.(view);
      if (viewButton.dataset.view === "topics") showTopicsWall();
      if (viewMenuIsOpen()) {
        setViewMenuOpen(false);
        viewToggle.focus({ preventScroll: true });
      }
    }
    const topicCard = event.target.closest("[data-topic-card]");
    if (topicCard) {
      selectTopic(topicCard.dataset.topicCard);
      return;
    }
    if (event.target.closest("[data-topic-back]")) {
      showTopicsWall(true);
      return;
    }
    if (view === "topics" && gallery.contains(event.target) && !event.target.closest("button, .exhibit-filter, .exhibit-month-item")) {
      backFromTopics();
    } else if (gallery.contains(event.target) && !event.target.closest("button, .exhibit-months, .exhibit-filter, .exhibit-month-item")) {
      if (returnCode && lockedTag !== allTopics && onReturnToDetail) {
        const code = returnCode;
        returnCode = null;
        onReturnToDetail(code);
      } else {
        resetFilter();
      }
    } else if (!filter.contains(event.target)) {
      closeTags();
    }
  });

  const journey = mountJourney(root, sphere, value => {
    ready = value;
    if (!ready) {
      previewTag = undefined;
      renderView();
      setTagsOpen(false);
      setViewMenuOpen(false);
    } else {
      renderView();
    }
    applyTag();
    if (value) onReady?.();
  });
  applyTag();
  setTagsOpen(false);
  setView(view);

  return {
    ready: () => ready,
    showView(nextView, expandMenu = false) {
      setTagsOpen(false);
      setView(nextView);
      if (nextView === "topics") showTopicsWall();
      if (nextView === "months") months.scrollTop = 0;
      setViewMenuOpen(expandMenu);
    },
    snapshot: () => ({ tag: lockedTag, angles: sphere.angles(), view }),
    enterTopic,
    clearReturn: () => { returnCode = null; },
    jump: journey.jump,
    jumpToIntro: journey.jumpToIntro,
    restore: journey.restore,
    refreshLayout: journey.refresh,
    refresh(picks, sent, editable, addedPick) {
      if (pickCount !== undefined && picks.length !== pickCount) {
        const status = root.querySelector("[data-exhibit-selection]");
        status.textContent = `已圈選 ${picks.length} 件事件`;
      }
      pickCount = picks.length;
      folder.classList.toggle("btn-primary", editable);
      const label = sent || !editable ? "我的年度大事" : folderLabel;
      folder.querySelector("span").textContent = label;
      folder.setAttribute("aria-label", `${label}，${pickCount} 件`);
      folderCount.textContent = pickCount;
      picked.forEach(button => {
        const saved = picks.includes(button.dataset.open);
        button.classList.toggle("is-saved", saved);
        if (saved) button.setAttribute("aria-description", "已收藏");
        else button.removeAttribute("aria-description");
      });
      pickButtons.forEach(button => {
        const code = button.dataset.pick;
        const saved = picks.includes(code);
        button.disabled = !editable;
        button.setAttribute("aria-pressed", String(saved));
        button.querySelector(".vote-btn__label--off").textContent = editable ? "點此圈選" : "未圈選";
        button.querySelector(".vote-btn__label--on").textContent = editable ? "點此取消" : "已圈選";
      });
      cancelPickup?.();
      cancelPickup = addedPick && playFolderPickup(folder, addedPick, () => { cancelPickup = null; });
    },
    destroy() {
      cancelPickup?.();
      cancelAnimationFrame(cardHeightFrame);
      listeners.abort();
      journey.destroy();
      sphere.destroy();
    }
  };
}

export { folderLabel, markup, mount, thumb };
