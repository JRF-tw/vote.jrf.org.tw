import { chooseTourPhoto, positionTour, tourTarget } from "./product-tour-layout.js";

const seenKey = "jrf-exhibition-tour-v1";
let seenThisSession = false;
const timing = { start: 320, turn: 520, photo: 1000, fadeOut: 180, fadeIn: 300, settle: 280, folder: 1950, stamp: 1050 };
const steps = [
  ["認識新聞球", "每張照片都代表一則新聞，點擊即可閱讀完整內容。"],
  ["蓋章圈選新聞", "圈選你認為重要的新聞，將它加入候選清單。"],
  ["認識三種瀏覽模式", "除了自由探索新聞球，你也可以依月份或主題瀏覽新聞。"],
  ["示範依月份瀏覽", "沿著時間軸，回顧這一年發生了哪些事。"],
  ["示範依主題瀏覽", "也可以從你關心的議題出發，找到相關新聞。"],
  ["查看候選清單", "你圈選的新聞都會收在這裡，送出前可以隨時查看或調整。最少一件，最多七件。"],
  ["開始自由探索", "接下來，從你關心的新聞出發，為今年的重要事件留下你的選擇！"]
];

export function createProductTour(root, { exhibit, canStart, openDetail, openFolder }) {
  if (seenThisSession) return null;
  try { if (localStorage.getItem(seenKey)) return null; } catch { /* Completion can still be kept in memory. */ }
  const find = selector => root.querySelector(selector);
  const sphere = find(".sphere-area");
  const photos = [...root.querySelectorAll(".sphere-photo[data-open]")];
  let photo = photos[0];
  const dialog = document.querySelector("#dlg");
  if (!sphere || !photo || !dialog) return null;

  const badge = find("[data-exhibit-folder] strong");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const events = new AbortController();
  const deck = document.createElement("dialog");
  deck.className = "product-tour";
  deck.setAttribute("aria-labelledby", "product-tour-heading");
  deck.setAttribute("aria-describedby", "product-tour-description");
  deck.innerHTML = `
    <div class="product-tour-spotlight" aria-hidden="true"></div>
    <div class="product-tour-panel">
      <p class="product-tour-step"></p>
      <h2 id="product-tour-heading" tabindex="-1"></h2>
      <p class="product-tour-copy" id="product-tour-description"></p>
      <div class="product-tour-actions">
        <button class="btn btn-ghost" type="button" data-tour="skip">跳過導覽</button>
        <button class="btn btn-ghost" type="button" data-tour="back">上一步</button>
        <button class="btn btn-primary" type="button" data-tour="next">下一步</button>
      </div>
    </div>`;
  const panel = deck.querySelector(".product-tour-panel");
  const spotlight = deck.querySelector(".product-tour-spotlight");
  const heading = deck.querySelector("h2");
  const next = deck.querySelector('[data-tour="next"]');
  const back = deck.querySelector('[data-tour="back"]');
  let step = -1, timer, startTimer, visible = false, frame;
  let demoPicked = false, phase = "", badgeText, focusBefore, panelAnimation;

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .4;
    check();
  }, { threshold: .4 });
  observer.observe(sphere);

  function check() {
    clearTimeout(startTimer);
    if (!visible || !exhibit.ready() || !canStart() || dialog.open || step >= 0 || events.signal.aborted) return;
    startTimer = setTimeout(() => {
      if (!visible || !exhibit.ready() || !canStart() || dialog.open) return;
      focusBefore = document.activeElement;
      badgeText = badge.textContent;
      observer.disconnect();
      document.documentElement.classList.add("product-tour-active");
      document.body.append(deck);
      beginIntro();
    }, motion.matches ? 0 : timing.start);
  }

  function beginIntro() {
    step = 0;
    phase = "turning";
    render();
    if (!motion.matches) exhibit.turnForTour();
    timer = setTimeout(() => {
      photo = chooseTourPhoto(photos);
      photo.parentElement.setAttribute("data-tour-photo", "");
      phase = "photo";
      render();
      timer = setTimeout(() => {
        photo.parentElement.removeAttribute("data-tour-photo");
        enter(0);
      }, timing.photo);
    }, motion.matches ? 0 : timing.turn);
  }

  function target() {
    const compact = (elements, fraction) => tourTarget(elements, Math.floor(window.innerHeight * fraction));
    if (phase === "turning" || phase === "settling") return null;
    if (phase === "photo") return tourTarget([photo]);
    if (step === 0) return compact([dialog.querySelector(".detail-sticky-header"), dialog.querySelector(".d-pic")], .55);
    if (step === 1) return tourTarget([dialog.querySelector(".detail-sticky-header .vote-btn")]);
    if (step === 2) return tourTarget([find(".exhibit-view"), find("#exhibit-view-options")]);
    if (step === 3) return compact([find("#exhibit-months .exhibit-month h3"), find("#exhibit-months .exhibit-month-item")], .32);
    if (step === 4) return compact([find(".exhibit-topics-head"), find(".exhibit-topic-card")], .33);
    if (phase === "folder-open") {
      const list = dialog.querySelector(".folder-items");
      const folder = tourTarget([dialog.querySelector("h2"), list]);
      return folder && folder.bottom - folder.top <= innerHeight * .42 ? folder : tourTarget([list]);
    }
    if (step === 5) return tourTarget([find("[data-exhibit-folder]")]);
    return null;
  }

  function place() {
    if (deck.open) positionTour(panel, spotlight, target(), deck.hasAttribute("data-settling"));
  }

  function refreshPosition() {
    if (step === 2) exhibit.showView("sphere", getComputedStyle(find("#exhibit-view-toggle")).display !== "none");
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(place);
  }

  function changeDialog(action) {
    if (deck.open) deck.close();
    action();
  }

  function render() {
    const [title, copy] = steps[step];
    const shouldFocus = !deck.open || heading.textContent !== title || !deck.contains(document.activeElement);
    panelAnimation?.cancel();
    deck.querySelector(".product-tour-step").textContent = `第 ${step + 1} 步，共 ${steps.length} 步`;
    deck.querySelector(".product-tour-copy").textContent = copy;
    heading.textContent = title;
    back.disabled = step === 0;
    next.disabled = !!phase && phase !== "folder-open";
    next.textContent = step === 6 ? "開始探索" : "下一步";
    deck.toggleAttribute("data-settling", phase === "turning" || phase === "settling");
    if (!deck.open) deck.showModal();
    place();
    refreshPosition();
    if (shouldFocus) heading.focus({ preventScroll: true });
    if (!motion.matches) panelAnimation = panel.animate([
      { opacity: .25, translate: "0 5px" }, { opacity: 1, translate: "0 0" }
    ], { duration: timing.fadeIn, easing: "ease-out" });
  }

  function enter(index) {
    clearTimeout(timer);
    const returningFromEnd = step === 6;
    step = index;
    phase = "";
    if (step <= 1) {
      demoPicked = false;
      badge.textContent = badgeText;
      if (!dialog.open || !dialog.querySelector(".detail-sticky-header")) {
        exhibit.showView("sphere");
        changeDialog(() => openDetail(photo.dataset.open, undefined, photo, { demonstration: true }));
      }
      dialog.querySelector(".detail-sticky-header .vote-btn").setAttribute("aria-pressed", "false");
    } else {
      if (dialog.open) changeDialog(() => dialog.close());
      exhibit.showView(step === 3 ? "months" : step === 4 ? "topics" : "sphere",
        step === 2 && getComputedStyle(find("#exhibit-view-toggle")).display !== "none");
    }

    if (step === 5) {
      if (returningFromEnd) demoPicked = true;
      badge.textContent = demoPicked ? "1" : badgeText;
      phase = "settling";
      timer = setTimeout(() => {
        phase = "folder-button";
        render();
        timer = setTimeout(() => {
          changeDialog(() => openFolder({ demoPicks: demoPicked ? [photo.dataset.open] : [] }));
          phase = "folder-open";
          render();
        }, timing.folder);
      }, motion.matches ? 0 : timing.settle);
    }
    if (step === 6) {
      badge.textContent = badgeText;
      demoPicked = false;
    }
    render();
  }

  function previewPick(button) {
    if (step !== 1 || !next.disabled || !button?.matches(".detail-sticky-header .vote-btn")) return;
    demoPicked = true;
    button.setAttribute("aria-pressed", "true");
  }

  function moveTo(index) {
    clearTimeout(timer);
    if (motion.matches) return enter(index);
    next.disabled = back.disabled = true;
    panelAnimation?.cancel();
    panelAnimation = panel.animate([{ opacity: 1 }, { opacity: .2 }], { duration: timing.fadeOut, fill: "forwards" });
    timer = setTimeout(() => enter(index), timing.fadeOut);
  }

  function stop(complete = false) {
    observer.disconnect();
    events.abort();
    clearTimeout(startTimer);
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if (step < 0) return;
    step = -1;
    photo.parentElement.removeAttribute("data-tour-photo");
    panelAnimation?.cancel();
    demoPicked = false;
    badge.textContent = badgeText;
    deck.close();
    deck.remove();
    if (dialog.open) dialog.close();
    exhibit.showView("sphere");
    document.documentElement.classList.remove("product-tour-active");
    if (complete) {
      seenThisSession = true;
      try { localStorage.setItem(seenKey, "1"); } catch { /* Keep completion for this page session. */ }
      const focus = focusBefore?.isConnected && focusBefore !== document.body && !focusBefore.closest("[inert]")
        ? focusBefore : photo;
      focus.focus({ preventScroll: true });
    }
  }

  deck.addEventListener("cancel", event => { event.preventDefault(); stop(true); });
  deck.addEventListener("pointerdown", event => event.stopPropagation());
  deck.addEventListener("click", event => {
    const action = event.target.closest("[data-tour]")?.dataset.tour;
    if (action === "skip" || (action === "next" && step === 6)) return stop(true);
    if (action === "back") return moveTo(step - 1);
    if (action !== "next") return;
    if (step === 1) {
      next.disabled = true;
      dialog.querySelector(".detail-sticky-header .vote-btn").click();
      if (demoPicked) badge.textContent = "1";
      timer = setTimeout(() => moveTo(2), timing.stamp);
    } else moveTo(step + 1);
  });
  window.addEventListener("resize", refreshPosition, { signal: events.signal });
  window.visualViewport?.addEventListener("resize", refreshPosition, { signal: events.signal });
  dialog.addEventListener("animationend", refreshPosition, { signal: events.signal });
  return { check, stop, previewPick, active: () => step >= 0 };
}
