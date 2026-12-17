import { positionTour, tourTarget } from "./product-tour-layout.js";

const seenKey = "jrf-exhibition-tour-v1";
let seenThisSession = false;
const timing = { start: 320, turn: 600, fadeOut: 180, fadeIn: 300 };
const steps = [
  ["認識三種瀏覽模式", "除了自由探索新聞球，你也可以依月份或主題瀏覽新聞。"],
  ["依月份瀏覽", "沿著時間軸，回顧這一年發生了哪些事。"]
];

export function createProductTour(root, { exhibit, canStart }) {
  if (seenThisSession) return null;
  try { if (localStorage.getItem(seenKey)) return null; } catch { /* Completion can still be kept in memory. */ }
  const find = selector => root.querySelector(selector);
  const sphere = find(".sphere-area");
  const dialog = document.querySelector("#dlg");
  if (!sphere || !dialog) return null;

  const viewToggle = find("#exhibit-view-toggle");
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
  let turning = false, focusBefore, panelAnimation;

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
      observer.disconnect();
      document.documentElement.classList.add("product-tour-active");
      document.body.append(deck);
      if (motion.matches) return enter(0);

      step = 0;
      turning = true;
      exhibit.showView("sphere");
      render();
      exhibit.turnForTour();
      timer = setTimeout(() => enter(0), timing.turn);
    }, motion.matches ? 0 : timing.start);
  }

  function place() {
    if (!deck.open || turning) return;
    const box = step === 0
      ? tourTarget([find(".exhibit-view"), find("#exhibit-view-options")])
      : tourTarget([find("#exhibit-months .exhibit-month h3"), find("#exhibit-months .exhibit-month-item")], Math.floor(innerHeight * .32));
    positionTour(panel, spotlight, box);
  }

  function showModes() {
    exhibit.showView("sphere", getComputedStyle(viewToggle).display !== "none");
  }

  function refreshPosition() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(place);
  }

  function render() {
    const [title, copy] = steps[step];
    const shouldFocus = panel.hidden || !deck.open || heading.textContent !== title || !deck.contains(document.activeElement);
    panelAnimation?.cancel();
    deck.querySelector(".product-tour-step").textContent = `第 ${step + 1} 步，共 ${steps.length} 步`;
    deck.querySelector(".product-tour-copy").textContent = copy;
    heading.textContent = title;
    back.disabled = step === 0;
    next.disabled = turning;
    next.textContent = step === 1 ? "開始探索" : "下一步";
    panel.hidden = turning;
    if (turning) spotlight.hidden = true;
    deck.toggleAttribute("data-settling", turning);
    if (!deck.open) deck.showModal();
    if (turning) return;
    place();
    refreshPosition();
    if (shouldFocus) heading.focus({ preventScroll: true });
    if (!motion.matches) panelAnimation = panel.animate([
      { opacity: .25, translate: "0 5px" }, { opacity: 1, translate: "0 0" }
    ], { duration: timing.fadeIn, easing: "ease-out" });
  }

  function enter(index) {
    step = index;
    turning = false;
    if (step === 0) showModes();
    else exhibit.showView("months");
    render();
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
    panelAnimation?.cancel();
    deck.close();
    deck.remove();
    exhibit.showView("sphere");
    document.documentElement.classList.remove("product-tour-active");
    if (complete) {
      seenThisSession = true;
      try { localStorage.setItem(seenKey, "1"); } catch { /* Keep completion for this page session. */ }
      const focus = focusBefore?.isConnected && focusBefore !== document.body && !focusBefore.closest("[inert]")
        ? focusBefore : find("#exhibit-filter-toggle");
      focus?.focus({ preventScroll: true });
    }
  }

  deck.addEventListener("cancel", event => { event.preventDefault(); stop(true); });
  deck.addEventListener("pointerdown", event => event.stopPropagation());
  deck.addEventListener("click", event => {
    const action = event.target.closest("[data-tour]")?.dataset.tour;
    if (action === "skip" || (action === "next" && step === 1)) return stop(true);
    if (action === "back") return moveTo(0);
    if (action === "next") moveTo(1);
  });
  window.addEventListener("resize", () => {
    if (step === 0 && !turning) showModes();
    refreshPosition();
  }, { signal: events.signal });
  window.visualViewport?.addEventListener("resize", refreshPosition, { signal: events.signal });
  return { check, stop };
}
