import { $, esc, STAMP } from "./ui.js";
import { renderChrome } from "./shell.js";
import { openDialog } from "./dialog.js";
import { firstKey, monthLabel } from "./event-dates.js";
import { createEventCatalog } from "./event-catalog.js";
import { createEventMarkup } from "./event-markup.js";
import { createEventDetail } from "./event-detail.js";
import { createBallot, createSubmission } from "./ballot.js";
import { createTray } from "./tray.js";
import { createFolder } from "./folder.js";
import { createReview } from "./review.js";
import { createResults } from "./results.js";
import { createProductTour } from "./product-tour.js";
import { aboutMarkup, donateMarkup, pollsMarkup, surveys } from "./reading.js";
import * as gallery from "../exhibition.js";

export function createSite({ config, data, media, tags, now }) {
  const YEAR = config.year, yearData = data[YEAR];
  const catalog = createEventCatalog(yearData.events, tags);
  const { events, byCode, eventNumbers, rankedTags, tagClass, tagsOf } = catalog;
  const ballot = createBallot(config, yearData, byCode, now);
  const selection = ballot.state;
  const eventMarkup = createEventMarkup(config.devPreview, media, catalog);
  const pickRange = `${ballot.minPicks}～${ballot.maxPicks}`;
  const review = createReview({ year: YEAR, pickRange, closed: ballot.closed, state: selection, catalog, eventMarkup, tags });
  const tray = createTray(ballot, byCode);
  let currentPage = "home";
  let exhibit, exhibitState, tour;

  const results = createResults(config, yearData, catalog, selection, () => exhibit?.refreshLayout());
  const submission = createSubmission({
    config, ballot,
    onSent() {
      if (!exhibit) return go("result");
      exhibit.refresh(selection.picks, selection.sent, ballot.editable);
      results.render(true);
      results.scrollToResult();
    }
  });
  const openFolder = createFolder(ballot, byCode, eventNumbers, submission, results.scrollToResult);
  const detail = createEventDetail({
    data, yearData, devPreview: config.devPreview, ballot, eventMarkup,
    openFolder, getExhibit: () => exhibit, eventNumbers
  });
  const { openDetail } = detail;

  const navItems = [["review", `票選${YEAR}年司法大事`], ["result", "年度票選結果"], ["polls", "司法民調觀測站"], ["about", "關於"], ["donate", "捐款支持"]];
  const readingPages = { polls: pollsMarkup, about: embedded => aboutMarkup(config, ballot.deadline, embedded), donate: donateMarkup };
  const main = html => { $("#main").innerHTML = html; };
  const pages = {
    home: pageHome,
    review(params) { review.render(params); tray.render(); },
    result: () => results.render(),
    ...Object.fromEntries(Object.entries(readingPages).map(([route, markup]) => [route, () => main(markup())])),
    ...Object.fromEntries(Object.entries(surveys).map(([route, { page }]) => [route, () => {
      main(page.render());
      page.bind($("#main"));
    }]))
  };

  const monthsHash = "#vote?view=months";
  const pageFromHash = () => (location.hash.slice(1) || "home").split("?")[0];
  function go(page, params = {}, fromHistory = false) {
    if (exhibit) {
      tour?.stop();
      tour = null;
      exhibitState = exhibit.snapshot();
      exhibit.destroy();
      exhibit = null;
    }
    if (!fromHistory && currentPage === "home") {
      history.replaceState?.({ page: "home", scroll: window.scrollY }, "");
    }
    review.disconnect();
    currentPage = Object.hasOwn(pages, page) ? page : "home";
    if (!fromHistory) {
      const url = currentPage === "home" ? location.pathname + location.search : "#" + currentPage;
      try {
        history.pushState({ page: currentPage, params }, "", url);
      } catch {
        // 某些預覽環境限制瀏覽歷程，頁面仍可切換。
      }
    }
    document.body.dataset.page = currentPage;
    const survey = surveys[currentPage];
    const navName = survey?.page.title || navItems.find(([name]) => name === currentPage)?.[1];
    document.title = (navName ? navName + "｜" : "") + `${config.siteName}｜民間司改會`;
    if ($("#dlg").open) $("#dlg").close();
    const currentNav = survey ? "polls" : currentPage;
    document.querySelectorAll(".nav [data-go]").forEach(link => {
      if (link.dataset.go === currentNav) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    // 手機版選單可橫向捲動：把目前頁面的按鈕捲進畫面
    const cur = $(".nav [aria-current]"), nav = $(".nav");
    if (cur) nav.scrollLeft += cur.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - cur.offsetWidth) / 2;
    $("#tray").classList.add("hide");
    $("#tray").inert = true;
    pages[currentPage](params);
    if (exhibit && fromHistory && history.state?.scroll) exhibit.restore(history.state.scroll);
    else window.scrollTo(0, 0);
    if (currentPage === "home") {
      if (location.hash === monthsHash || location.hash === "#vote" || location.hash === "#exhibition") requestAnimationFrame(() => exhibit?.jump(true));
      if (location.hash === "#exhibit-callout" && !(fromHistory && history.state?.scroll)) {
        requestAnimationFrame(() => exhibit?.jumpToIntro(true));
      }
    }
  }

  function jumpToExhibition(focus) {
    exhibit?.jump(false, focus);
  }

  // 所有 data-go 連結都由這裡接手
  function navigateOnClick(ev) {
    if (ev.target.closest(".site-skip")) {
      ev.preventDefault();
      $("#main").focus();
      return;
    }
    if (ev.target.closest("[data-exhibit-jump]")) {
      ev.preventDefault();
      if (currentPage !== "home") go("home");
      if (location.hash !== "#vote" && location.hash !== monthsHash) {
        try { history.pushState({ page: "home" }, "", "#vote"); } catch {
          // Navigation still works in previews without history access.
        }
      }
      // Firefox can report detail 1 for keyboard clicks with an empty pointer type.
      jumpToExhibition(ev.detail === 0 || ev.pointerType === "");
      return;
    }
    const toggle = ev.target.closest("[data-toggle-tags]");
    if (toggle) { review.toggleTagList(toggle.dataset.toggleTags); return; }
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    const introLink = ev.target.closest(".exhibit-scroll-cue");
    if (introLink && exhibit) {
      ev.preventDefault();
      exhibit.jumpToIntro();
      if (location.hash !== introLink.hash) {
        try { history.pushState({ page: "home" }, "", introLink.hash); } catch {
          // Some previews restrict history updates.
        }
      }
      return;
    }
    const reading = ev.target.closest("[data-exhibit-reading]");
    if (reading && currentPage === "home" && Object.hasOwn(readingPages, reading.dataset.exhibitReading)) {
      ev.preventDefault();
      const content = readingPages[reading.dataset.exhibitReading](true);
      openDialog(`<div class="exhibit-reading">${content}</div>`);
      return;
    }
    const g = ev.target.closest("[data-go]");
    if (!g) return;
    ev.preventDefault();
    const params = {};
    if (g.dataset.tag) params.tag = g.dataset.tag;
    if (g.dataset.year) params.year = g.dataset.year;
    if (g.dataset.preview) params.preview = true;
    go(g.dataset.go, params);
  }

  // 圈選與詳情（任何頁面都適用）
  function handleAction(ev) {
    if (ev.target.closest("[data-exhibit-submit]")) return openFolder();
    const r = ev.target.closest("[data-folder-remove]");
    if (r) {
      const dialog = $("#dlg");
      const scrollTop = dialog.scrollTop;
      const buttons = [...document.querySelectorAll("[data-folder-remove]")];
      const next = buttons[buttons.indexOf(r) + 1] || buttons[buttons.indexOf(r) - 1];
      togglePick(r.dataset.folderRemove);
      openFolder();
      dialog.scrollTop = scrollTop;
      $("#dlgInner").querySelector(next ? `[data-folder-remove="${next.dataset.folderRemove}"]` : "#folderClose")?.focus({ preventScroll: true });
      return;
    }
    const dt = ev.target.closest("[data-detail-tag]");
    if (dt) {
      const tag = dt.dataset.detailTag, code = dt.dataset.detailCode;
      $("#dlg").close();
      exhibit?.enterTopic(tag, code);
      return;
    }
    const u = ev.target.closest("[data-unpick]"); if (u) return togglePick(u.dataset.unpick);
    const p = ev.target.closest("[data-pick]"); if (p) return togglePick(p.dataset.pick, p);
    const o = ev.target.closest("[data-open]"); if (o) return openDetail(o.dataset.open, o.dataset.year, o);
    const f = ev.target.closest("[data-f]"); if (f) review.toggleFilter(f.dataset.f, f.closest("[data-event-code]")?.dataset.eventCode);
  }

  function pageHome() {
    main(gallery.markup({
      events, tags: rankedTags, year: YEAR, announce: config.announce, pickRange,
      esc, firstKey, monthLabel: date => monthLabel(date, YEAR), stamp: STAMP, tagsHTML: eventMarkup.tagsHTML, tagClass, tagsOf, eventNumbers
    }));
    if (location.hash === monthsHash) {
      exhibitState = { ...exhibitState, view: "months" };
    } else if (exhibitState?.view === "months") {
      exhibitState.view = "sphere";
    }
    exhibit = gallery.mount($("#main"), {
      events, tagsOf,
      onReady: () => tour?.check(),
      onViewChange(view) {
        if (view !== "months" && location.hash !== monthsHash) return;
        try {
          history.replaceState(history.state, "", view === "months" ? monthsHash : "#vote");
        } catch {
          // 預覽環境可能限制網址更新，不影響瀏覽方式切換。
        }
      },
      onReturnToDetail: code => openDetail(code, undefined, undefined, { backToAll: true })
    }, exhibitState);
    exhibit.refresh(selection.picks, selection.sent, ballot.editable);
    if (selection.sent) results.render(true);
    if (ballot.editable) {
      tour = createProductTour($("#main"), { exhibit, canStart: () => ballot.editable && location.hash !== monthsHash });
    }
  }

  function togglePick(code, source) {
    if (!ballot.editable) return;
    const wasSelected = selection.picks.includes(code);
    ballot.toggle(code);
    review.updatePick(code);
    if (currentPage === "review") tray.render();
    const selected = selection.picks.includes(code);
    const addedPick = source && byCode[code] && selected && !wasSelected
      ? { source, image: gallery.thumb(byCode[code]) } : null;
    const id = String(eventNumbers.get(code)).padStart(2, "0");
    document.querySelectorAll(`#dlg .vote-btn[data-event-id="${id}"]`).forEach(button => {
      button.setAttribute("aria-pressed", String(selected));
    });
    exhibit?.refresh(selection.picks, selection.sent, ballot.editable, addedPick);
    document.dispatchEvent?.(new CustomEvent("vote:change", { detail: { id, selected } }));
  }

  function start() {
    window.addEventListener("storage", event => {
      if (event.key === ballot.round && !selection.sent && ballot.alreadySent()) location.reload();
    });
    renderChrome(config, navItems);
    $("#dlgClose").onclick = () => $("#dlg").close();
    $("#dlg").addEventListener("click", event => {
      if (event.target === $("#dlg")) detail.closeOnBackdrop();
    });
    $("#dlg").addEventListener("close", detail.onClose);
    $("#dlg").addEventListener("close", () => tour?.check());
    $("#submitBtn").onclick = openFolder;
    document.addEventListener("click", navigateOnClick);
    document.addEventListener("click", handleAction);
    const codes = new Map(events.map(event => [eventNumbers.get(event.code), event.code]));
    window.VoteBtn = {
      isSelected: id => selection.picks.includes(codes.get(Number(id))),
      set(id, selected) {
        const code = codes.get(Number(id));
        if (code && selection.picks.includes(code) !== Boolean(selected)) togglePick(code);
      }
    };
    window.addEventListener("popstate", event => {
      const { page, params } = event.state || {};
      go(page || pageFromHash(), params, true);
    });
    window.addEventListener("resize", () => { if (currentPage === "review") tray.render(); });
    go(pageFromHash(), {}, true);
  }

  return { start, go, openDetail, togglePick, review, tray, ballot, catalog };
}
