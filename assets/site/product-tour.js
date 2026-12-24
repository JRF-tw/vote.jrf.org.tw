import { positionTour, tourTarget } from "./product-tour-layout.js";

const seenKey = "jrf-exhibition-tour-v1";
let seenThisSession = false;
const timing = { start: 320, fadeIn: 300 };
const step = ["依月份瀏覽", "也可以切換到依月份瀏覽，沿著時間軸回顧這一年發生的事。"];

export function createProductTour(root, { exhibit, canStart }) {
  if (seenThisSession) return null;
  try { if (localStorage.getItem(seenKey)) return null; } catch { /* Completion can still be kept in memory. */ }
  const find = selector => root.querySelector(selector);
  const sphere = find(".sphere-area");
  const dialog = document.querySelector("#dlg");
  if (!sphere || !dialog) return null;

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
        <button class="btn btn-primary" type="button" data-tour="next">開始探索</button>
      </div>
    </div>`;
  const panel = deck.querySelector(".product-tour-panel");
  const spotlight = deck.querySelector(".product-tour-spotlight");
  const heading = deck.querySelector("h2");
  let active = false, startTimer, visible = false, frame;
  let focusBefore, panelAnimation;

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .4;
    check();
  }, { threshold: .4 });
  observer.observe(sphere);

  function check() {
    clearTimeout(startTimer);
    if (!visible || !exhibit.ready() || !canStart() || dialog.open || active || events.signal.aborted) return;
    startTimer = setTimeout(() => {
      if (!visible || !exhibit.ready() || !canStart() || dialog.open) return;
      focusBefore = document.activeElement;
      observer.disconnect();
      document.documentElement.classList.add("product-tour-active");
      document.body.append(deck);
      active = true;
      exhibit.showView("months");
      render();
    }, motion.matches ? 0 : timing.start);
  }

  function place() {
    if (!deck.open) return;
    const box = tourTarget(
      [find("#exhibit-months .exhibit-month h3"), find("#exhibit-months .exhibit-month-item")],
      Math.floor(innerHeight * .32)
    );
    positionTour(panel, spotlight, box);
  }

  function refreshPosition() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(place);
  }

  function render() {
    const [title, copy] = step;
    const shouldFocus = !deck.open || heading.textContent !== title || !deck.contains(document.activeElement);
    panelAnimation?.cancel();
    deck.querySelector(".product-tour-step").textContent = "瀏覽方式";
    deck.querySelector(".product-tour-copy").textContent = copy;
    heading.textContent = title;
    if (!deck.open) deck.showModal();
    place();
    refreshPosition();
    if (shouldFocus) heading.focus({ preventScroll: true });
    if (!motion.matches) panelAnimation = panel.animate([
      { opacity: .25, translate: "0 5px" }, { opacity: 1, translate: "0 0" }
    ], { duration: timing.fadeIn, easing: "ease-out" });
  }

  function stop(complete = false) {
    observer.disconnect();
    events.abort();
    clearTimeout(startTimer);
    cancelAnimationFrame(frame);
    if (!active) return;
    active = false;
    panelAnimation?.cancel();
    deck.close();
    deck.remove();
    document.documentElement.classList.remove("product-tour-active");
    if (complete) {
      exhibit.showView("sphere");
      seenThisSession = true;
      try { localStorage.setItem(seenKey, "1"); } catch { /* Keep completion for this page session. */ }
      const viewToggle = find("#exhibit-view-toggle");
      const viewTarget = getComputedStyle(viewToggle).display === "none"
        ? find('[data-view="months"]') : viewToggle;
      const focus = focusBefore?.isConnected && focusBefore !== document.body && !focusBefore.closest("[inert]")
        ? focusBefore : viewTarget || find("#exhibit-filter-toggle");
      focus?.focus({ preventScroll: true });
    }
  }

  deck.addEventListener("cancel", event => { event.preventDefault(); stop(true); });
  deck.addEventListener("pointerdown", event => event.stopPropagation());
  deck.addEventListener("click", event => {
    const action = event.target.closest("[data-tour]")?.dataset.tour;
    if (action === "skip" || action === "next") stop(true);
  });
  window.addEventListener("resize", () => {
    refreshPosition();
  }, { signal: events.signal });
  window.visualViewport?.addEventListener("resize", refreshPosition, { signal: events.signal });
  return { check, stop };
}
