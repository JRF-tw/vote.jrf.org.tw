/* =========================================================
   年度司法大事記｜主程式
   分頁用按鈕切換（不改網址），在任何預覽環境都能運作
   ========================================================= */
(function () {
  "use strict";

  const MEDIA = window.JRF_MEDIA || {};
  const C = window.JRF_CONFIG, DATA = window.JRF_DATA, TAGS = window.JRF_TAGS, TOPICS = window.JRF_EVENT_TOPICS;
  const YEAR = C.year, YD = DATA[YEAR];
  const DEV = !!C.devPreview;   // 設計預覽模式：顯示圖片預留文字、示意連結等
  /* 重點新聞：標了 key 的新聞；都沒標就用第一則 */
  const keyNews = e => { const k = e.news.filter(n => n.key); return k.length ? k : e.news.slice(0, 1); };
  const firstKey = e => keyNews(e).map(n => n.date).sort()[0];
  const ymd = d => { const [y, m, dd] = d.split("/").map(Number); return { y, m, d: dd }; };
  const fmtD = d => { const x = ymd(d); return `${x.y}年${x.m}月${x.d}日`; };
  const monthLabel = d => { const x = ymd(d); return x.y === YEAR ? `${x.m}月` : `${x.y}年${x.m}月`; };
  /* 事件的發生時間：重點新聞日期（多則時以「、」連接） */
  const dateOf = e => {
    const ds = keyNews(e).map(n => n.date).sort();
    return ds.map((d, i) => { const x = ymd(d), p = i ? ymd(ds[i - 1]) : null; return p && p.y === x.y ? `${x.m}月${x.d}日` : fmtD(d); }).join("、");
  };
  const EV = [...YD.events].sort((a, b) => firstKey(a).localeCompare(firstKey(b)) || Number(a.code) - Number(b.code));
  const byCode = Object.fromEntries(EV.map(e => [e.code, e]));
  const DEADLINE = new Date(C.deadline).getTime();
  const CLOSED = YD.status === "closed" || Date.now() > DEADLINE;   // 圈選截止
  const PUBLISHED = YD.status === "closed" && !!YD.final;              // 結果已公布

  /* ---------- 工具 ---------- */
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const STAMP = cls => `<svg class="stamp-svg ${cls || ""}" viewBox="0 0 100 100" aria-hidden="true"><use href="#bu"/></svg>`;
  const mem = {};
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return mem[k] || null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { mem[k] = v; } }
  };
  const KEY = `jrf-review-${YEAR}-${C.ballotVersion || "launch-1"}`;
  let st = store.get(KEY) || { picks: [], sent: false, at: 0 };
  st.picks = [...new Set((st.picks || []).filter(c => Object.hasOwn(byCode, c)))];   // 事件代碼若被改動，丟掉瀏覽器裡已不存在的舊代碼，避免頁面壞掉
  const save = () => store.set(KEY, st);
  const fmtDate = t => { const d = new Date(t); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };

  let toastT;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600);
  }
  const tagsOf = TOPICS.tagsOf;
  const tagCounts = Object.fromEntries(TAGS.map(tag => [tag, EV.filter(e => tagsOf(e).includes(tag)).length]));
  const rankedTags = [...TAGS].sort((a, b) => tagCounts[b] - tagCounts[a]);
  const tagClass = tag => `t-tone-${Math.max(0, TOPICS.groupOf(tag))}`;
  const tagsHTML = (e, interactive = false) => tagsOf(e).map(t => {
    if (interactive === "detail") return `<button type="button" class="tag tag-filter ${tagClass(t)}" data-detail-tag="${esc(t)}" data-detail-code="${esc(e.code)}" aria-pressed="${exhibit?.snapshot().tag === t}" aria-label="依主題「${esc(t)}」瀏覽新聞球">${esc(t)}</button>`;
    return interactive
      ? `<button type="button" class="tag tag-filter ${tagClass(t)}" data-f="${esc(t)}" aria-pressed="${filter === t}" aria-label="${filter === t ? "取消篩選" : "篩選"}：${esc(t)}">${esc(t)}</button>`
      : `<span class="tag ${tagClass(t)}">${esc(t)}</span>`;
  }).join("");
  const tagsText = e => tagsOf(e).join("／");
  const personaOf = codes => TOPICS.personaOf(codes.map(c => byCode[c]).filter(Boolean));
  let eventImageObserver;
  function fitEventImages() {
    if (typeof ResizeObserver === "undefined") return;
    if (eventImageObserver) eventImageObserver.disconnect();
    const cards = [...document.querySelectorAll("#timeline .ev")];
    const fit = () => cards.forEach(card => {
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
    eventImageObserver = new ResizeObserver(fit);
    cards.forEach(card => {
      eventImageObserver.observe(card.querySelector(".ev-body"));
      const credit = card.querySelector(".pic-source"), img = card.querySelector("img.pic");
      if (credit) eventImageObserver.observe(credit);
      if (img && !img.complete) img.addEventListener("load", fit, { once: true });
    });
    fit();
  }
  const expandedTagLists = new Set();
  const tagToggleHTML = id => `<div class="tag-toggle-row"><button class="more tag-toggle" data-toggle-tags="${id}" aria-controls="${id}" aria-expanded="${expandedTagLists.has(id)}">${expandedTagLists.has(id) ? "收合標籤" : "展開全部標籤"}</button></div>`;
  function toggleTagList(id) {
    if (expandedTagLists.has(id)) expandedTagLists.delete(id);
    else expandedTagLists.add(id);
    const expanded = expandedTagLists.has(id);
    $("#" + id).classList.toggle("expanded", expanded);
    const button = document.querySelector(`[data-toggle-tags="${id}"]`);
    button.setAttribute("aria-expanded", String(expanded));
    button.textContent = expanded ? "收合標籤" : "展開全部標籤";
    if (id === "filters") renderReviewList();
  }

  /* ---------- 分頁切換 ---------- */
  let PAGE = "home", PARAMS = {};
  let exhibit, exhibitState;
  const NAV = [["review", `票選${YEAR}年司法大事`], ["result", "年度票選結果"], ["polls", "司法民調觀測站"], ["about", "關於"], ["donate", "捐款支持"]];
  const READING = { polls: pollsMarkup, about: aboutMarkup, donate: donateMarkup };
  const pageFromHash = () => (location.hash.slice(1) || "home").split("?")[0];
  function go(page, params, fromHistory) {
    if (exhibit) {
      exhibitState = exhibit.snapshot();
      exhibit.destroy();
      exhibit = null;
    }
    if (!fromHistory && PAGE === "home") {
      history.replaceState?.({ page: "home", scroll: window.scrollY }, "");
    }
    if (eventImageObserver) eventImageObserver.disconnect();
    PAGE = Object.hasOwn(PAGES, page) ? page : "home";
    if (!fromHistory) { try { history.pushState({ page: PAGE, params: params || {} }, "", PAGE === "home" ? location.pathname + location.search : "#" + PAGE); } catch (e) { } }
    PARAMS = params || {};
    document.body.dataset.page = PAGE;
    const navName = PAGE === "judicial-yuan-survey" ? "一般民眾對司法認知調查" : PAGE === "ccu-survey" ? "臺灣民眾對司法與犯罪防制滿意度調查" : PAGE === "tadels-survey" ? "臺灣法律與社會變遷調查" : (NAV.find(n => n[0] === PAGE) || [])[1];
    document.title = (navName ? navName + "｜" : "") + `${YEAR} 年度司法大事記｜民間司改會`;
    if ($("#dlg").open) $("#dlg").close();
    document.querySelectorAll(".nav [data-go]").forEach(a => a.toggleAttribute("aria-current", a.dataset.go === (["ccu-survey", "judicial-yuan-survey"].includes(PAGE) ? "polls" : PAGE === "tadels-survey" ? "polls" : PAGE)));
    document.querySelectorAll(".nav [aria-current]").forEach(a => a.setAttribute("aria-current", "page"));
    // 手機版選單可橫向捲動：把目前頁面的按鈕捲進畫面
    const cur = $(".nav [aria-current]"), nav = $(".nav");
    if (cur) nav.scrollLeft += cur.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - cur.offsetWidth) / 2;
    $("#tray").classList.add("hide");
    $("#tray").inert = true;
    PAGES[PAGE]();
    window.scrollTo(0, fromHistory && PAGE === "home" ? history.state?.scroll || 0 : 0);
    if (PAGE === "home" && location.hash === "#exhibition") requestAnimationFrame(() => exhibit?.jump(true));
  }

  function jumpToExhibition(focus) {
    exhibit?.jump(false, focus);
  }
  // 所有 data-go 連結都由這裡接手
  document.addEventListener("click", ev => {
    if (ev.target.closest(".site-skip")) {
      ev.preventDefault();
      $("#main").focus();
      return;
    }
    if (ev.target.closest("[data-exhibit-jump]")) {
      ev.preventDefault();
      if (PAGE !== "home") go("home");
      jumpToExhibition(ev.detail === 0);
      return;
    }
    const toggle = ev.target.closest("[data-toggle-tags]");
    if (toggle) { toggleTagList(toggle.dataset.toggleTags); return; }
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    const reading = ev.target.closest("[data-exhibit-reading]");
    if (reading && PAGE === "home" && Object.hasOwn(READING, reading.dataset.exhibitReading)) {
      ev.preventDefault();
      const content = READING[reading.dataset.exhibitReading](true);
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
  });

  function renderChrome() {
    document.body.insertAdjacentHTML("afterbegin", `
      <svg width="0" height="0" style="position:absolute" aria-hidden="true">
        <symbol id="bu" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" stroke-width="7"/><path d="M50 8 V92 M50 42 L88.9 65.7" fill="none" stroke="currentColor" stroke-width="8"/></symbol>
      </svg>
      <a class="site-skip" href="#main">跳到主要內容</a>
      <header class="topbar"><div class="wrap">
        <a class="brand" href="#" data-go="home" aria-label="回首頁">
          <img class="brand-logo" src="${esc(C.logo || "images/JRF-Logo.png")}" alt="民間司法改革基金會">
          <span class="brand-wordmark"><span class="brand-title">${YEAR} 司法大事記</span><small>民間司法改革基金會</small></span>
        </a>
        <nav class="nav" aria-label="主要選單">${NAV.filter(([k]) => k !== "review").map(([k, t]) => `<a href="#${k}" data-go="${k}">${t}</a>`).join("")}</nav>
        <button type="button" class="theme-toggle" data-theme-toggle aria-label="切換至深色模式" aria-pressed="false" title="切換至深色模式">
          <svg class="theme-icon-dark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z"/></svg>
          <svg class="theme-icon-light" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>
          <span class="theme-toggle-label">深色模式</span>
        </button>
      </div></header>
      <main id="main" tabindex="-1"></main>`);
    document.body.insertAdjacentHTML("beforeend", `
      <div class="tray hide" id="tray" inert role="region" aria-label="我的年度大事">
        <div class="wrap">
          <div class="tray-slots" id="traySlots"></div>
          <div class="tray-text" id="trayText"></div>
          <button class="btn btn-primary" id="submitBtn" disabled>完成我的清單</button>
        </div>
      </div>
      <footer><div class="wrap">
        <div>© 財團法人民間司法改革基金會<br>台北市大同區民生西路290號4樓｜(02)2523-1178</div>
        <div><a href="https://www.jrf.org.tw/" target="_blank" rel="noopener">司改會官網</a>　<a href="#" data-go="about" data-exhibit-reading="about">隱私與免責聲明</a></div>
      </div></footer>
      <dialog id="dlg" aria-labelledby="dlgTitle"><button class="dlg-close" id="dlgClose" aria-label="關閉">×</button><div class="dlg-inner" id="dlgInner"></div></dialog>
      <div class="toast" id="toast" role="status" aria-live="polite"></div>`);
    $("#dlgClose").onclick = () => $("#dlg").close();
    $("#dlg").addEventListener("click", e => {
      if (e.target !== $("#dlg")) return;
      resetTopicOnClose = detailBackToAll;
      $("#dlg").close();
    });
    $("#dlg").addEventListener("close", () => {
      detailBackToAll = false;
      if (!resetTopicOnClose) return;
      resetTopicOnClose = false;
      exhibit?.enterTopic("全部", null);
    });
    $("#submitBtn").onclick = confirmList;
    // 圈選與詳情（任何頁面都適用）
    document.addEventListener("click", ev => {
      if (ev.target.closest("[data-exhibit-folder]")) return openFolder();
      const r = ev.target.closest("[data-folder-remove]");
      if (r) {
        const buttons = [...document.querySelectorAll("[data-folder-remove]")];
        const next = buttons[buttons.indexOf(r) + 1] || buttons[buttons.indexOf(r) - 1];
        togglePick(r.dataset.folderRemove);
        openFolder();
        $("#dlgInner").querySelector(next ? `[data-folder-remove="${next.dataset.folderRemove}"]` : "#folderSubmit")?.focus();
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
      const p = ev.target.closest("[data-pick]"); if (p) return togglePick(p.dataset.pick);
      const o = ev.target.closest("[data-open]"); if (o) return openDetail(o.dataset.open, o.dataset.year, o);
      const f = ev.target.closest("[data-f]"); if (f) toggleFilter(f.dataset.f, f.closest("[data-event-code]")?.dataset.eventCode);
    });
  }
  const main = html => { $("#main").innerHTML = html; };
  function openDialog(html) {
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

  /* 段落：依換行分段，每段首行縮排兩字 */
  const paras = t => String(t || "").split(/\n+/).filter(s => s.trim()).map(s => `<p>${esc(s.trim())}</p>`).join("");
  /* 圖片比例：未設定時沿用 3:2；比例名稱採白名單，避免直接把資料當 CSS 注入。 */
  const IMAGE_RATIOS = { "original": "ratio-original", "3:2": "ratio-3-2", "2:3": "ratio-2-3", "4:5": "ratio-4-5", "5:4": "ratio-5-4", "9:16": "ratio-9-16" };
  const imageRatio = e => Object.prototype.hasOwnProperty.call(IMAGE_RATIOS, e.imageRatio) ? e.imageRatio : "3:2";
  const imageRatioClass = e => IMAGE_RATIOS[imageRatio(e)];
  /* 圖片：沒有圖時顯示預留框 */
  // 提供原圖尺寸，讓圖片載入前就能排好彈窗，避免圖源標籤閃現及版面跳動。
  const picHTML = (e, detail = false) => e.image ? `<img class="pic ${imageRatioClass(e)}" src="${esc(e.image)}" alt=""${detail && e.imageWidth > 0 && e.imageHeight > 0 ? ` width="${e.imageWidth}" height="${e.imageHeight}" style="width:${e.imageWidth}px;aspect-ratio:auto ${e.imageWidth}/${e.imageHeight}"` : ""} loading="${detail ? "eager" : "lazy"}">`
    : DEV ? `<span class="pic-ph ${imageRatioClass(e)}"><span><b>🖼</b>圖片預留<br>建議 ${imageRatio(e)}</span></span>` : `<span class="pic-ph pic-empty ${imageRatioClass(e)}">${STAMP()}</span>`;
  /* 正式版沒有圖片時，不顯示圖片區塊 */
  const hasPic = e => !!e.image || DEV;
  const imgBtn = (e, repeat = false) => hasPic(e) ? `<div class="ev-image"><button class="ev-img-btn" data-open="${e.code}" aria-label="看完整回顧：${esc(e.title)}">${picHTML(repeat ? { ...e, imageRatio: "3:2" } : e)}</button>${repeat ? "" : picCredit(e)}</div>` : "";
  const picCredit = e => {
    if (!e.image || !e.imageSource || !e.imageSource.some(Boolean)) return "";
    const [name, url] = e.imageSource;
    const label = esc(name || url);
    return `<p class="pic-source">${url ? `<a class="source-tag" href="${esc(url)}" target="_blank" rel="noopener">圖片來源：${label}</a>` : `<span class="source-tag">圖片來源：${label}</span>`}</p>`;
  };
  const mediaStyle = m => { const c = MEDIA[m] || ["#ECEEF2", "#4A5168"]; return `background:${c[0]};color:${c[1]}`; };

  /* 從主題新聞球空白處退回的新聞頁：再次點詳情外背景時退回全部新聞 */
  let detailBackToAll = false, resetTopicOnClose = false;
  function openDetail(code, year, trigger, opts = {}) {
    const D = year ? DATA[year] : YD;
    const e = D?.events.find(x => x.code === code);
    if (!e) return;
    detailBackToAll = !!opts.backToAll;
    if (!detailBackToAll) exhibit?.clearReturn();
    const fromFolder = trigger?.hasAttribute("data-folder-item");
    const origin = trigger?.getBoundingClientRect();
    const canPick = D === YD && !st.sent && !CLOSED && !sending;
    const on = st.picks.includes(code);
    openDialog(`
      <div class="d-meta">${tagsHTML(e, PAGE === "home" && exhibit ? "detail" : false)}<span>${dateOf(e)}</span></div>
      <h2 class="d-title">${esc(e.title)}</h2>
      ${hasPic(e) ? `<div class="d-pic">${picHTML(e, true)}${picCredit(e)}</div>` : ""}
      <h3 class="d-sec">事件回顧</h3>
      <div class="full">${e.full ? paras(e.full) : paras(e.summary) + (DEV ? `<p class="draft-note" style="text-indent:0">詳細版撰寫中，目前先顯示簡短版。</p>` : "")}</div>
      <h3 class="d-sec">相關事件時間軸</h3>
      <ol class="tl">${[...e.news].sort((x, y) => x.date.localeCompare(y.date)).map(n => `
        <li class="${n.key ? "key" : ""}"><${n.url ? `a href="${esc(n.url)}" target="_blank" rel="noopener"` : `div class="nolink"`}>
          <span class="when">${fmtD(n.date)}</span>
          <span class="h">${esc(n.title)}</span><span class="media" style="${mediaStyle(n.media)}">${esc(n.media)}</span>
        </${n.url ? "a" : "div"}></li>`).join("")}</ol>
      <div class="dlg-actions" style="margin-top:24px">
        ${canPick ? `<button class="btn ${on ? "btn-ghost" : "btn-primary"}" id="dlgPick">${exhibit ? (on ? "移出資料夾" : "加入資料夾") : (on ? "取消圈選" : "圈選")}</button>` : ""}
        <button class="btn btn-ghost" id="dlgBack">${fromFolder ? "返回資料夾" : "關閉"}</button>
      </div>`);
    $("#dlgBack").onclick = fromFolder ? openFolder : () => $("#dlg").close();
    const pb = $("#dlgPick");
    if (pb) pb.onclick = () => {
      togglePick(code);
      if (fromFolder) openFolder();
      else $("#dlg").close();
      if (exhibit && !on && st.picks.includes(code)) exhibit.file(e, origin);
    };
  }

  /* ===================== 首頁 ===================== */
  function pageHome() {
    const gallery = window.JRF_EXHIBITION;
    if (!gallery) return;
    main(gallery.markup({
      events: EV, tags: rankedTags, year: YEAR, announce: C.announce, max: C.maxPicks,
      esc, firstKey, monthLabel, stamp: STAMP, tagClass, tagsOf
    }));
    exhibit = gallery.mount($("#main"), {
      events: EV, tagsOf,
      onReturnToDetail: code => openDetail(code, undefined, undefined, { backToAll: true })
    }, exhibitState);
    exhibit.refresh(st.picks, st.sent);
    if (st.sent) pageResult(true);
  }

  function openFolder() {
    const count = st.picks.length;
    const canEdit = !st.sent && !CLOSED && !sending;
    const summary = st.sent ? "這是你已送出的年度清單。" : CLOSED ? "本年度圈選已截止。" :
      count < C.maxPicks ? `還差 ${C.maxPicks - count} 件。請選到 ${C.maxPicks} 件再送出。` :
      count > C.maxPicks ? `請移除 ${count - C.maxPicks} 件，再送出你的清單。` :
      `已選滿 ${C.maxPicks} 件，可以送出你的清單。`;
    openDialog(`
      <h2>我的重大新聞</h2>
      <p class="folder-summary" role="status">${summary}</p>
      ${count ? `<ul class="folder-items">${st.picks.map(code => {
        const event = byCode[code], thumb = window.JRF_EXHIBITION.thumb(event);
        return `<li><button class="folder-item" type="button" data-open="${esc(code)}" data-folder-item>
          ${thumb ? `<img src="${esc(thumb)}" alt="" width="72" height="48">` : ""}<span>${esc(event.title)}</span></button>
          ${canEdit ? `<button class="folder-remove" type="button" data-folder-remove="${esc(code)}" aria-label="移除 ${esc(event.title)}">移除</button>` : ""}</li>`;
      }).join("")}</ul>` : `<p>讀到覺得重要的事件時，點「加入資料夾」就會出現在這裡。</p>`}
      <div class="dlg-actions">
        ${canEdit ? `<button type="button" class="btn btn-primary" id="folderSubmit" ${count !== C.maxPicks ? "disabled" : ""}>送出我的清單</button>` : ""}
        <button type="button" class="btn btn-ghost" id="folderClose">${st.sent ? "查看我的結果" : "回到新聞球"}</button>
      </div>`);
    if (canEdit) $("#folderSubmit").onclick = confirmList;
    $("#folderClose").onclick = () => {
      $("#dlg").close();
      if (st.sent) scrollToResult();
    };
  }

  /* ===================== 大事記 ===================== */
  let filter = "全部";
  function toggleFilter(tag, eventCode) {
    if (tag !== "全部" && !TAGS.includes(tag)) return;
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
  function pageReview() {
    filter = PARAMS.tag || "全部";
    let notice = "";
    if (st.sent) notice = `<div class="notice">你已經留下了自己的年度大事清單，有投票印章的是你圈的事件。<a href="#" data-go="result">看我的清單</a></div>`;
    else if (CLOSED) notice = `<div class="notice">${YEAR} 年度大事的圈選已經結束，謝謝大家參與！</div>`;
    main(`
      <div class="wrap page-head">
        <h1 class="page-title">票選${YEAR}年司法大事</h1>
        <p class="page-sub">依時間順序回顧今年的 ${EV.length} 件司法大事。讀到覺得重要的，就在右邊蓋個章，最後選出最重要的 ${C.maxPicks} 件送出。</p>
      </div>
      <section style="padding-top:24px"><div class="wrap">
        ${notice}
        <div class="filters tag-options${expandedTagLists.has("filters") ? " expanded" : ""}" role="group" aria-label="依主題篩選" id="filters"></div>
        ${tagToggleHTML("filters")}
        <div id="timeline"></div>
      </div></section>`);
    renderReviewList();
    renderTray();
  }

  function renderReviewList() {
    if (!$("#timeline")) return;
    const options = ["全部", ...rankedTags];
    // 收合後仍看得到正在使用的分類。
    if (!expandedTagLists.has("filters") && options.indexOf(filter) >= 5) { options.splice(options.indexOf(filter), 1); options.splice(4, 0, filter); }
    $("#filters").innerHTML = options.map(t => {
      const n = t === "全部" ? EV.length : tagCounts[t];
      return `<button class="chip${t === "全部" ? "" : ` ${tagClass(t)}`}" aria-pressed="${t === filter}" data-f="${t}">${t}<span class="n">${n}</span></button>`;
    }).join("");
    const locked = st.sent || CLOSED;
    const list = EV.filter(e => filter === "全部" || tagsOf(e).includes(filter));
    const occ = list.flatMap(e => keyNews(e).map(n => ({ e, n })))
      .sort((x, y) => x.n.date.localeCompare(y.n.date) || Number(x.e.code) - Number(y.e.code));
    const months = [...new Set(occ.map(o => o.n.date.slice(0, 7)))];
    const seen = new Set();
    occ.forEach(o => { o.repeat = seen.has(o.e.code); seen.add(o.e.code); });
    $("#timeline").className = locked ? "locked-list" : "";
    $("#timeline").innerHTML = months.map(ym => {
      const items = occ.filter(o => o.n.date.slice(0, 7) === ym);
      const x = ymd(items[0].n.date);
      return `<div class="month">
        <div class="month-label"><b>${x.m}月</b><small>${x.y}</small></div>
        <div class="month-events">${items.map(({ e, n, repeat }) => {
          const on = st.picks.includes(e.code);
          const pick = `<button class="ev-pick" data-pick="${e.code}" aria-pressed="${on}" ${locked ? "disabled" : ""} aria-label="${on ? "取消圈選" : "圈選"}：${esc(e.title)}">
              <span class="ring">${STAMP()}</span><span class="pick-label">${locked ? (on ? "我圈的" : "") : (on ? "已圈" : "圈選")}</span>
            </button>`;
          const cls = `${on ? "picked" : ""} ${hasPic(e) ? "" : "noimg"}`;
          if (repeat) return `<article class="ev repeat ${cls}" data-event-code="${e.code}">
            ${imgBtn(e, true)}
            <div class="ev-body">
              <h3><time class="repeat-date" datetime="${n.date.replaceAll("/", "-")}">${fmtD(n.date)}</time> <span class="news-source" style="${mediaStyle(n.media)}">${esc(n.media)}</span> <button class="repeat-news" data-open="${e.code}">${esc(n.title)}</button></h3>
              <p class="repeat-subtitle"><button class="repeat-review" data-open="${e.code}"><b>回看事件 ${e.code}｜</b><span class="repeat-event-title">${esc(e.title)}</span></button></p>
            </div>${pick}
          </article>`;
          const others = keyNews(e).filter(k => k !== n).map(k => monthLabel(k.date));
          return `<article class="ev ${cls}" data-event-code="${e.code}">
            ${imgBtn(e)}
            <div class="ev-body">
              <div class="ev-top"><span class="ev-code">${e.code}</span>${tagsHTML(e, true)}<span>${fmtD(n.date)}</span>${others.length ? `<span class="dup">相關事件也出現在${others.join("、")}</span>` : ""}</div>
              <h3>${esc(e.title)}</h3>
              <div class="sum">${paras(e.summary)}</div>
              <button class="btn btn-dark btn-small" data-open="${e.code}">看完整回顧</button>
            </div>
            ${pick}
          </article>`;
        }).join("")}</div>
      </div>`;
    }).join("");
    fitEventImages();
  }

  function togglePick(code) {
    if (st.sent || CLOSED || sending) return;
    if (st.picks.includes(code)) st.picks = st.picks.filter(p => p !== code);
    else {
      if (PAGE === "review" && st.picks.length >= trayLayout().capacity) return toast("圈選清單的兩列已滿，請先取消部分事件再新增");
      st.picks.push(code);
    }
    save();
    const on = st.picks.includes(code);
    // 只更新該事件的所有圈選入口，保留卡片、圖片尺寸與鍵盤焦點。
    document.querySelectorAll(`#timeline .ev-pick[data-pick="${code}"]`).forEach(button => {
      button.closest(".ev").classList.toggle("picked", on);
      button.setAttribute("aria-pressed", String(on));
      button.setAttribute("aria-label", `${on ? "取消圈選" : "圈選"}：${byCode[code].title}`);
      button.querySelector(".pick-label").textContent = on ? "已圈" : "圈選";
    });
    renderTray();
    exhibit?.refresh(st.picks, st.sent);
  }

  function trayLayout(count = st.picks.length) {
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
    if (PAGE !== "review") return;
    const n = st.picks.length, max = C.maxPicks, over = n > max;
    const { columns, size, displaySlots } = trayLayout(n);
    $("#traySlots").style.setProperty("--tray-size", `${size}px`);
    $("#traySlots").style.setProperty("--tray-columns", columns);
    let html = st.picks.map((c, i) => `<span class="pick-wrap">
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
    $("#tray").classList.toggle("hide", st.sent || CLOSED);
    $("#tray").inert = st.sent || CLOSED;
  }

  function confirmList() {
    if (st.sent || sending || st.picks.length !== C.maxPicks) return;
    openDialog(`
      <h2>這是你心中的 ${YEAR} 司法大事</h2>
      <ul class="mylist">${st.picks.map(c => `<li>${STAMP()}<span>${esc(byCode[c].title)}<small>${dateOf(byCode[c])}</small></span></li>`).join("")}</ul>
      <label class="email-field" for="voterEmail">Email</label>
      <input class="email-input" id="voterEmail" type="text" inputmode="email" autocomplete="email" placeholder="請填寫您的 Email" aria-required="true" aria-describedby="emailHint emailError">
      <p class="email-hint" id="emailHint">請留下 Email，供司改會核對投票資料。</p>
      <p class="email-error" id="emailError" aria-live="polite"></p>
      <p class="draft-note">送出後無法修改。你的選擇會在 ${C.announce} 和司改會的評選一起公布。</p>
      <div class="dlg-actions">
        <button class="btn btn-primary" id="doSend" disabled>送出我的清單</button>
        <button class="btn btn-ghost" id="dlgBack">重新篩選</button>
      </div>`);
    $("#dlgBack").onclick = () => exhibit ? openFolder() : $("#dlg").close();
    $("#voterEmail").oninput = () => {
      const input = $("#voterEmail");
      $("#doSend").disabled = sending || !input.value.trim();
      input.removeAttribute?.("aria-invalid");
      if ($("#emailError")) $("#emailError").textContent = "";
    };
    $("#doSend").onclick = sendList;
    $("#voterEmail").focus();
  }

  /* ---------- 送出：在網站內填寫 Email，直接傳送到 Google 表單 ---------- */
  const F = C.googleForm || {};
  let sending = false;
  async function sendList() {
    if (sending || st.sent) return;
    const input = $("#voterEmail");
    const email = input.value.trim();
    if (st.picks.length !== C.maxPicks) return;
    if (!email) {
      $("#doSend").disabled = true;
      input.focus();
      return toast("請先填寫 Email");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      input.focus();
      input.setAttribute?.("aria-invalid", "true");
      const message = "請填寫正確的 Email 格式，例如 name@example.com";
      const error = $("#emailError");
      if (error) error.textContent = message;
      return toast(message);
    }
    if (YD.status === "closed" || Date.now() > DEADLINE) return toast("圈選已截止，謝謝你的關注");
    if (!F.action || !F.picksEntry || !F.emailEntry) return toast("送出功能尚未設定完成，請稍後再試");
    const btn = $("#doSend");
    const error = $("#emailError");
    if (error) error.textContent = "";
    sending = true;
    input.disabled = true;
    btn.disabled = true;
    btn.textContent = "送出中…";
    try {
      const body = new URLSearchParams();
      st.picks.forEach(c => body.append(F.picksEntry, c));
      body.append(F.emailEntry, email);
      // Google 不提供跨來源回應；實際入表結果需由管理者在回覆試算表確認。
      await fetch(F.action, { method: "POST", mode: "no-cors", credentials: "omit", body });
      st.sent = true; st.at = Date.now(); save();
      $("#dlg").close();
      if (exhibit) {
        exhibit.refresh(st.picks, st.sent);
        pageResult(true);
        scrollToResult();
      } else {
        go("result");
      }
      toast("謝謝你一起回顧這一年！");
    } catch (e) {
      const message = "送出失敗，請確認網路連線後再試一次";
      if (error) error.textContent = message;
      toast(message);
    } finally {
      sending = false;
      input.disabled = false;
      btn.disabled = !input.value.trim();
      btn.textContent = "送出我的清單";
    }
  }

  /* ===================== 年度票選結果 ===================== */
  function scrollToResult() {
    const heading = $("#exhibit-result .page-title");
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  function resultsAnnouncement(allowReview = false) {
    return `<div class="announce"><div class="big" aria-hidden="true">⏳</div>
      <h3>年度票選結果將在 ${C.announce} 公布</h3>
      <p>屆時會並列「大家心中的年度大事」與「司改會評選」，看看我們關心的地方有哪些相同、哪些不同。</p>
      ${allowReview ? '<a class="btn btn-primary" href="#exhibition" data-exhibit-jump>先去回顧今年大事</a>' : ""}</div>`;
  }

  function annualResultsMarkup() {
    if (PUBLISHED) {
      return `<div class="wrap page-head"><h1 class="page-title">${YEAR} 年度十大司法事件</h1>
        <p class="page-sub">共 ${YD.final.voters.toLocaleString()} 人留下了自己的年度清單。</p></div>
        <section class="result-content"><div class="wrap">${resultsBlock(YD, YD.final.votes, YD.jrfTop, st.picks)}</div></section>`;
    }
    return `<div class="wrap page-head"><h1 class="page-title">${YEAR} 年度票選結果</h1>
      <p class="page-sub">大家心中的年度大事，會在 ${C.announce} 和司改會評選一起公布。</p></div>
      <section class="result-content"><div class="wrap">${resultsAnnouncement(true)}</div></section>`;
  }

  function pageResult(inline = false) {
    const result = inline ? $("#exhibit-result") : $("#main");
    const render = html => {
      result.innerHTML = html;
      if (inline) result.hidden = false;
    };
    if (PUBLISHED && !inline) {
      render(annualResultsMarkup());
      animateBars($("#main"));
      return;
    }
    const p = st.sent ? personaOf(st.picks) : null;
    const heading = inline ? "h2" : "h1";
    if (!p) { render(annualResultsMarkup()); return; }
    render(`<div class="wrap page-head"><${heading} class="page-title" tabindex="-1">我心中的 ${YEAR} 司法大事</${heading}>
      <p class="page-sub">謝謝你一起回顧這一年。這是你圈出的年度大事清單。</p></div>
      <section class="result-content"><div class="wrap">
      <div class="result-feature">
      <div class="persona">
        <div class="emoji" aria-hidden="true">${p.emoji}</div>
        <div>
          <p class="small">從你圈的事件來看，你的司法關注類型是</p>
          <h3>${p.name}</h3>
          <p>${esc(p.text)}</p>
          <div class="persona-topics">${p.topics.map(t => `<span>${esc(t.topic)}</span>`).join("")}</div>
          <p class="persona-note">依圈選事件的主題歸納，僅供趣味參考。</p>
          <div class="acts">
            <button class="btn btn-primary btn-small" id="cardBtn">下載圖片</button>
            <button class="btn btn-ghost btn-small" id="shareBtn">分享文字</button>
          </div>
          <div id="cardStatus" role="status"></div>
        </div>
      </div>
      <div class="result-card" id="resultCard" aria-busy="true">
        <p role="status">製作圖卡中…</p>
        <img alt="我的年度大事圖卡預覽" width="1080" height="1920" hidden>
      </div>
      </div>
      <ul class="mylist">${st.picks.map(c => `<li>${STAMP()}<span><button class="more" style="text-decoration:none" data-open="${c}">${esc(byCode[c].title)}</button><small>${esc(tagsText(byCode[c]))}｜${dateOf(byCode[c])}</small></span></li>`).join("")}</ul>
      ${resultsAnnouncement()}</div></section>`);
    $("#cardBtn").onclick = event => downloadCard(p, event.currentTarget, $("#cardStatus"));
    $("#shareBtn").onclick = shareText;
    if (inline) exhibit?.refreshLayout();
    showResultCard(p, $("#resultCard"));
  }

  async function showResultCard(persona, wrapper) {
    const href = await getCardUrl(persona);
    if (!wrapper.isConnected) return;
    wrapper.setAttribute("aria-busy", "false");
    const status = wrapper.querySelector("p");
    if (!href) {
      status.hidden = false;
      status.textContent = "圖卡暫時無法預覽，可用「下載圖片」再試一次。";
      return;
    }
    const image = wrapper.querySelector("img");
    image.src = href;
    image.hidden = false;
    status.hidden = true;
  }

  function rankingHTML(events, votes, mine, year) {
    const sorted = [...events].sort((a, b) => votes[b.code] - votes[a.code]);
    const max = Math.max(1, votes[sorted[0].code]);
    return `<ol class="rank">${sorted.map((e, i) => {
      const m = mine.includes(e.code);
      return `<li class="${m ? "mine" : ""}"><span class="pos">${i + 1}</span><div>
        <div class="r-title"><span><button class="more" style="text-decoration:none" data-open="${e.code}" ${year ? `data-year="${year}"` : ""}>${esc(e.title)}</button>${m ? `<span class="mine-badge">${STAMP()}你圈的</span>` : ""}</span><span class="r-count">${votes[e.code].toLocaleString()} 人</span></div>
        <div class="bar"><i data-w="${(votes[e.code] / max * 100).toFixed(1)}"></i></div></div></li>`;
    }).join("")}</ol>`;
  }
  function compareHTML(events, votes, jrfTop, n) {
    const pub = [...events].sort((a, b) => votes[b.code] - votes[a.code]).slice(0, n).map(e => e.code);
    const jrf = jrfTop.slice(0, n);
    const both = pub.filter(c => jrf.includes(c));
    const col = (cls, h, who, codes) => `<div class="cmp-col ${cls}"><h3>${h}</h3><p class="who">${who}</p><ol>
      ${codes.map((c, i) => `<li class="${both.includes(c) ? "both" : ""}"><span class="p">${i + 1}</span><span>${esc(events.find(x => x.code === c).title)}</span></li>`).join("")}</ol></div>`;
    return `<div class="compare">${col("public", "大家心中的年度大事", "依網站參與者的圈選統計", pub)}${col("jrf", "司改會評選", "由民間司改會同仁與顧問評選", jrf)}</div>
      <p class="cmp-legend"><i></i>兩邊都選進前 ${n} 名的事件，共 ${both.length} 件</p>`;
  }
  function resultsBlock(D, votes, jrfTop, mine, year) {
    return `${jrfTop ? compareHTML(D.events, votes, jrfTop, 10) : ""}
      <h3 class="sub">大家心中的年度大事：完整排名</h3>${rankingHTML(D.events, votes, mine, year)}`;
  }
  function animateBars(root) {
    requestAnimationFrame(() => requestAnimationFrame(() => root.querySelectorAll(".bar i").forEach(b => b.style.width = b.dataset.w + "%")));
  }

  async function shareText() {
    const text = `我心中的 ${YEAR} 司法大事：\n${st.picks.map(c => "・" + byCode[c].title).join("\n")}\n一起來回顧今年的司法大事吧！`;
    const url = C.siteUrl || location.href.split("#")[0];
    try {
      if (navigator.share) { await navigator.share({ title: `${YEAR} 年度司法大事記`, text, url }); return; }
      await navigator.clipboard.writeText(text + "\n" + url); toast("已複製分享文字，貼到社群就能分享");
    } catch (e) { }
  }

  /* ---------- 分享圖卡 ---------- */
  function wrapCardTitle(ctx, title, width) {
    const phrases = title.split(/　+/);
    if (phrases.length <= 3 && phrases.every(phrase => ctx.measureText(phrase).width <= width)) return phrases;

    const lines = [];
    let line = "";
    for (const word of title.replace(/　+/g, " ").match(/[\x21-\x7e]+|./gu) || []) {
      if (line && ctx.measureText(line + word).width > width) {
        lines.push(line.trimEnd());
        line = word.trimStart();
      } else {
        line += word;
      }
    }
    if (line) lines.push(line.trimEnd());
    return lines;
  }

  function drawCard(persona, art, palette, font) {
    // 使用參考圖的座標配置，放大輸出為 1080 × 1920。
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d");
    ctx.scale(canvas.width / 786, canvas.height / 1398);

    const stampArt = document.createElement("canvas");
    stampArt.width = stampArt.height = 73;
    const stampContext = stampArt.getContext("2d");
    stampContext.drawImage(art, 306, 0, 73, 73, 0, 0, 73, 73);
    stampContext.globalCompositeOperation = "source-in";
    stampContext.fillStyle = palette.stamp;
    stampContext.fillRect(0, 0, 73, 73);
    const gradient = ctx.createLinearGradient(0, 0, 0, 1298);
    gradient.addColorStop(0, "#7b9bef");
    gradient.addColorStop(0.47, "#8caaf6");
    gradient.addColorStop(1, "#c8d5f7");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 786, 1298);

    ctx.fillStyle = ctx.strokeStyle = "#fff";
    ctx.lineJoin = "round";
    ctx.lineWidth = 1.5;
    ctx.font = `900 51px ${font}`;
    ctx.strokeText("我心中的", 45, 97);
    ctx.fillText("我心中的", 45, 97);
    ctx.strokeText("司改大事", 198, 162);
    ctx.fillText("司改大事", 198, 162);
    ctx.font = `700 55px ${font}`;
    ctx.fillText(String(YEAR), 45, 163, 137);
    ctx.drawImage(art, 0, 0, 263, 80, 244, 122, 263, 80);

    ctx.textAlign = "right";
    ctx.font = `700 17px ${font}`;
    ctx.fillText("民間司改會", 746, 59);
    ctx.fillText(`${YEAR} 年度司改大事記`, 746, 88);
    ctx.textAlign = "left";

    ctx.font = `900 26px ${font}`;
    ctx.fillText("我的司法關注類型", 74, 426);
    ctx.font = `900 87px ${font}`;
    ctx.lineWidth = 3;
    ctx.strokeText(persona.name, 64, 532, 658);
    ctx.fillText(persona.name, 64, 532, 658);
    ctx.drawImage(art, 0, 82, 299, 52, 339, 518, 299, 52);

    ctx.fillStyle = "#fdfdfd";
    ctx.beginPath();
    ctx.roundRect(46, 599, 690, 640, 56);
    ctx.fill();

    const listTop = 607;
    const rowHeight = 624 / st.picks.length;
    ctx.textBaseline = "middle";
    st.picks.forEach((code, i) => {
      const event = byCode[code];
      const middle = listTop + (i + 0.5) * rowHeight;
      const date = ymd(firstKey(event));
      ctx.fillStyle = palette.foreground;
      if (date.y !== YEAR) {
        ctx.font = `700 16px ${font}`;
        ctx.fillText(`${date.y} 年`, 112, middle - 28);
      }
      ctx.font = `700 39px ${font}`;
      const month = String(date.m);
      ctx.fillText(month, 112, middle);
      const monthWidth = ctx.measureText(month).width;
      ctx.font = `900 29px ${font}`;
      ctx.fillText("月", 112 + monthWidth + 8, middle);

      ctx.fillStyle = "#363636";
      ctx.font = `500 23px ${font}`;
      const lines = wrapCardTitle(ctx, event.title, 340);
      const lineHeight = Math.min(36, (rowHeight - 16) / lines.length);
      lines.forEach((line, index) => {
        ctx.fillText(line, 247, middle + (index - (lines.length - 1) / 2) * lineHeight, 340);
      });

      ctx.save();
      ctx.translate(645, middle);
      ctx.rotate([0, -0.26, -0.06, -0.1, 0.08][i % 5]);
      ctx.drawImage(stampArt, -36.5, -36.5);
      ctx.restore();
      if (i < st.picks.length - 1) {
        ctx.drawImage(art, 0, 155, 590, 13, 98, listTop + (i + 1) * rowHeight - 6.5, 590, 13);
      }
    });

    ctx.fillStyle = "#282828";
    ctx.fillRect(0, 1298, 786, 100);
    ctx.fillStyle = ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(480, 1339, 18, 0, Math.PI * 2);
    ctx.moveTo(470, 1339);
    ctx.lineTo(487, 1339);
    ctx.moveTo(482, 1334);
    ctx.lineTo(487, 1339);
    ctx.lineTo(482, 1344);
    ctx.stroke();

    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "right";
    ctx.font = `900 20px ${font}`;
    ctx.fillText("一起回顧今年的司法大事", 743, 1348);
    ctx.font = `700 13px ${font}`;
    ctx.fillText((C.siteUrl || "").replace(/^https?:\/\//, "") || "民間司改會官網", 743, 1369);
    return canvas;
  }

  let cardUrl;
  function getCardUrl(persona) {
    if (!cardUrl) {
      const art = new Image();
      art.src = "images/result-card-art.png";
      const styles = getComputedStyle(document.documentElement);
      const font = styles.getPropertyValue("--font-body").trim();
      const palette = {
        stamp: styles.getPropertyValue("--vote-stamp-red").trim(),
        foreground: styles.getPropertyValue("--accent-pink-foreground").trim()
      };
      const title = "我心中的司改大事我的司法關注類型民間司改會年度司改大事記一起回顧今年的司法大事" + persona.name;
      const events = st.picks.map(code => byCode[code].title).join("");
      const fonts = document.fonts ? Promise.all([
        document.fonts.load(`900 26px ${font}`, title + "月"),
        document.fonts.load(`700 17px ${font}`, title + "0123456789"),
        document.fonts.load(`500 23px ${font}`, events)
      ]).catch(() => {}) : Promise.resolve();
      cardUrl = Promise.all([art.decode(), fonts])
        .then(() => new Promise(resolve => drawCard(persona, art, palette, font).toBlob(resolve, "image/png")))
        .then(blob => {
          if (!blob) throw new Error("無法製作圖卡");
          return URL.createObjectURL(blob);
        })
        .catch(() => {
          cardUrl = null;
          return null;
        });
    }
    return cardUrl;
  }

  async function downloadCard(persona, button, status) {
    button.disabled = true;
    status.textContent = "";
    const href = await getCardUrl(persona);
    button.disabled = false;
    if (!button.isConnected) return;
    if (!href) {
      status.textContent = "無法製作圖卡，請再試一次。";
      return;
    }
    const link = document.createElement("a");
    link.href = href;
    link.download = `jrf-${YEAR}-my-list.png`;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
  }

  /* ===================== 司法民調 ===================== */
  function pollsMarkup(embedded = false) {
    const titleTag = embedded ? "h2" : "h1";
    return `<div class="wrap page-head"><${titleTag} class="page-title">司法民調觀測站</${titleTag}>
        <div class="polls-intro">
          <p>司法是否受到人民信任，長期以來一直是臺灣社會關注的議題。媒體報導與公共討論經常引用各種民意調查，呈現民眾對法官、法院及司法制度的不同評價。然而，不同調查的提問方式、調查對象與時間範圍各有差異，單看某一年度的數字，未必能充分理解民意的長期變化。</p>
          <p>為了更完整地呈現臺灣民眾對司法的觀感，民間司法改革基金會整理不同機構公布的歷年調查結果，將相關數據與變化趨勢集中呈現，並保留原始資料來源，希望提供社會大眾一個更容易查詢、理解及檢視司法民意的參考平台。</p>
        </div></div>
      <section class="polls-reading"><div class="wrap"><h2 class="sec-title">如何閱讀這些民調？</h2>
        <div class="polls-copy"><p>民意調查反映的是特定時間內，受訪民眾對司法及相關制度的認知與評價，不能直接等同司法運作或改革成效的客觀表現。民意的變化可能受到重大社會事件、媒體報導、調查方法等因素影響，因此不能僅憑數字升降，判斷司法改革是否成功。</p>
        <p>儘管如此，長期累積的民調資料，仍有助於觀察社會對司法的態度及其變化，具有重要的公共討論與政策參考價值。閱讀時應留意各調查的題目、對象與方法差異，不宜直接比較不同機構的百分比。</p></div></div></section>
      <section class="polls-directory"><div class="wrap"><h2 class="sec-title">歷年調查一覽</h2>
        <div class="poll-directory-grid">
          <a class="poll-directory-card" href="#judicial-yuan-survey" data-go="judicial-yuan-survey">
            <h3>一般民眾對司法認知調查</h3><span class="poll-directory-meta">司法院｜2016–2025年</span>
            <p>司法信任、法官審判觀感、法院使用經驗及法律觀念。</p>${window.JRF_JUDICIAL_PAGE.preview()}<span class="poll-directory-bottom"><span class="poll-directory-count">節錄 12 組指標</span><span class="poll-directory-link">查看調查結果</span></span>
          </a>
          <a class="poll-directory-card" href="#tadels-survey" data-go="tadels-survey">
            <h3>臺灣法律與社會變遷調查</h3><span class="poll-directory-meta">臺灣法實證研究資料庫｜2009–2024年</span>
            <p>法院與法律專業評價、法律公平性及大法官表現。</p>${window.JRF_TADELS_PAGE.preview()}<span class="poll-directory-bottom"><span class="poll-directory-count">節錄 9 組指標</span><span class="poll-directory-link">查看調查結果</span></span>
          </a>
          <a class="poll-directory-card" href="#ccu-survey" data-go="ccu-survey">
            <h3>臺灣民眾對司法與犯罪防制滿意度調查</h3><span class="poll-directory-meta">國立中正大學犯罪研究中心及犯罪防治學系｜2018–2025年</span>
            <p>刑事審判公正性、治安與警政、犯罪防制及死刑議題。</p>${window.JRF_CCU_PAGE.preview()}<span class="poll-directory-bottom"><span class="poll-directory-count">節錄 6 組指標</span><span class="poll-directory-link">查看調查結果</span></span>
          </a>
        </div>
      </div></section>`;
  }

  function pagePolls() { main(pollsMarkup()); }

  function pageCcuSurvey() {
    main(window.JRF_CCU_PAGE.render());
    window.JRF_CCU_PAGE.bind($("#main"));
  }

  function pageJudicialYuanSurvey() {
    main(window.JRF_JUDICIAL_PAGE.render());
    window.JRF_JUDICIAL_PAGE.bind($("#main"));
  }

  function pageTadelsSurvey() {
    main(window.JRF_TADELS_PAGE.render());
    window.JRF_TADELS_PAGE.bind($("#main"));
  }

  /* ===================== 關於 ===================== */
  function aboutMarkup(embedded = false) {
    const titleTag = embedded ? "h2" : "h1";
    return `<div class="wrap page-head"><${titleTag} class="page-title">關於年度司法大事記</${titleTag}></div>
      <section style="padding-top:24px"><div class="wrap">
          <div class="card"><h2>為什麼要回顧一年的司法大事？</h2>
            <p>司法離每個人的生活都很近，但新聞一則接一則，很容易看過就忘。每到年底，我們把這一年重要的司法事件整理成大事記，邀請大家一起回頭看看：哪些事情影響了我們的權利，哪些改革還在路上。</p>
            <p>事件由民間司改會依當年度新聞整理。回顧之後，你也可以圈出心中最重要的幾件。大家的選擇會在 ${C.announce} 與司改會評選一起公布，看看彼此關心的地方。</p></div>
          <div class="card" style="margin-top:18px"><h2>參與方式與隱私</h2>
            <ol class="rules">
              <li>每人選定 ${C.maxPicks} 件後可送出，送出後無法修改。</li>
              <li>在網站填寫 Email 後即可送出，不需要登入 Google 帳號；同一個瀏覽器送出後無法再次投票。</li>
              <li>電子郵件只用來核對投票資料，不公開、不另作他用，只有負責統計的司改會同仁看得到，結果公布後刪除。想查詢或刪除自己的資料，請透過司改會官網與我們聯絡。</li>
              <li>圈選到 ${fmtDate(DEADLINE)} 截止，結果在 ${C.announce} 公布。</li>
            </ol></div>
          <div class="card" style="margin-top:18px"><h2>免責聲明</h2>
            <ol class="rules">
              <li>事件內容依公開的新聞報導、判決與官方資料整理，反映整理當時的資訊，不是法律意見。</li>
              <li>尚未判決確定的案件，被告依法推定無罪；列入大事記不代表司改會認定任何人有罪。</li>
              <li>事件圖片引用自各媒體報導，版權屬原媒體，出處標示於圖片下方；權利人如不同意使用，請與我們聯絡，我們會立即撤下。</li>
              <li>新聞連結的內容由各媒體負責。</li>
              <li>年度票選結果是參與者自願圈選的統計，不是抽樣民調。</li>
              <li>內容如有錯誤，歡迎透過司改會官網與我們聯絡。</li>
            </ol></div>
      </div></section>`;
  }

  function pageAbout() { main(aboutMarkup()); }

  function donateMarkup(embedded = false) {
    const titleTag = embedded ? "h2" : "h1";
    return `<div class="wrap page-head donate-head"><${titleTag} class="page-title">邀請您與我們一起建立更值得人民信賴的司法</${titleTag}></div>
      <section class="donate-content"><div class="wrap">
        <div class="card">
          <p><strong>穩定的定期定額捐款對我們是莫大的支持！</strong></p>
          <p>民間司改會沒有接受任何政府補助，一直以來無懼權勢、勇敢監督，並同時傾聽多元的聲音。</p>
          <p>我們深信改革的力量必須來自民間，請支持我們以堅定的精神及實際的行動，持續監督、推動司法改革。</p>
        </div>
        <div class="donate-action"><a class="btn btn-primary" href="https://www.jrf.org.tw/donate">支持司改會</a></div>
      </div></section>`;
  }

  function pageDonate() { main(donateMarkup()); }

  const PAGES = { home: pageHome, review: pageReview, result: pageResult, polls: pagePolls, "ccu-survey": pageCcuSurvey, "judicial-yuan-survey": pageJudicialYuanSurvey, "tadels-survey": pageTadelsSurvey, about: pageAbout, donate: pageDonate };
  renderChrome();
  window.addEventListener("popstate", e => { const s = e.state || {}; go(s.page || pageFromHash(), s.params || {}, true); });
  window.addEventListener("resize", renderTray);
  go(pageFromHash(), {}, true);
})();
