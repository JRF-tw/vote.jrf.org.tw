/* One scroll playhead for the continuous transition from opening to live exhibit. */
(function () {
  "use strict";

  const clamp = value => Math.min(1, Math.max(0, value));
  const range = (value, start, end) => clamp((value - start) / (end - start));
  const ease = value => value * value * (3 - 2 * value);
  const readyAt = .94;

  function mount(root, sphere, changeReady) {
    const world = root.querySelector(".exhibit-journey");
    const stage = root.querySelector(".exhibit-stage");
    const cover = root.querySelector(".exhibit-cover");
    const intro = root.querySelector(".exhibit-intro");
    const heading = root.querySelector("#exhibition-title");
    const area = root.querySelector(".sphere-area");
    const controls = [...root.querySelectorAll(".exhibit-view, .exhibit-filter, .sphere-area, .exhibit-months, .exhibit-folder")];
    const settings = matchMedia("(prefers-reduced-motion: reduce)");
    const events = new AbortController();
    const closeAct = root.querySelector(".exhibit-more");
    let engine, progress = -1, ready, focusAfterScroll = false;
    let geometry;

    function measure() {
      if (!engine) return;
      const from = cover.getBoundingClientRect();
      const to = area.getBoundingClientRect();
      if (!to.width || !to.height) return;
      geometry = {
        x: from.left + from.width / 2 - (to.left + to.width / 2),
        y: from.top + from.height / 2 - (to.top + to.height / 2),
        width: from.width,
        height: from.height,
        compact: world.clientWidth <= 700
      };
    }

    function setReady(value) {
      if (ready === value) return;
      ready = value;
      world.classList.toggle("exhibit-live", value);
      const focusLost = !value && controls.some(control => control.contains(document.activeElement));
      controls.forEach(control => { control.inert = !value; });
      if (focusLost) document.querySelector(".topbar [data-exhibit-jump]")?.focus({ preventScroll: true });
      changeReady(value);
    }

    function paint(force = false) {
      if (!engine || !geometry) return;
      const next = engine.acts[0].p;
      if (next === progress && !force) return;
      progress = next;
      const goingLive = next >= readyAt;
      const move = (name, value) => stage.style.setProperty(name, value.toFixed(4));
      move("--intro-out", ease(range(next, .12, .51)));
      move("--year-out", ease(range(next, .08, .34)));
      move("--depth-shift", next);
      move("--guide-one", Math.min(ease(range(next, .04, .22)), 1 - ease(range(next, .43, .6))));
      move("--guide-two", Math.min(ease(range(next, .15, .32)), 1 - ease(range(next, .53, .69))));
      move("--guide-three", Math.min(ease(range(next, .27, .45)), 1 - ease(range(next, .63, .81))));
      move("--controls-in", ease(range(next, .76, .95)));
      const folder = ease(range(next, .81, .97));
      move("--folder-in", folder);
      move("--folder-pop", Math.sin(Math.PI * folder) * .21);
      move("--ring-in", ease(range(next, .36, .81)));
      // The heading is introduced ahead of the tools, while the last photos settle.
      move("--title-in", ease(range(next, .65, .89)));
      intro.inert = next > .48;
      if (ready !== goingLive) {
        setReady(goingLive);
        measure();
      }
      sphere.entrance(Math.min(next / readyAt, 1), geometry);
      if (focusAfterScroll && goingLive) {
        focusAfterScroll = false;
        heading.focus({ preventScroll: true });
      }
    }

    const observer = new MutationObserver(() => paint());
    const resize = new ResizeObserver(() => {
      measure();
      paint(true);
    });

    function initialize() {
      observer.disconnect();
      resize.disconnect();
      engine?.destroy();
      engine = null;
      progress = -1;
      const staticView = settings.matches || !window.ScrollCraft;
      world.classList.toggle("exhibit-static", staticView);
      root.classList.toggle("exhibit-flow", !staticView);
      if (staticView) {
        world.style.removeProperty("height");
        intro.inert = false;
        setReady(true);
        sphere.entrance(1);
        return;
      }

      setReady(false);
      world.dataset.scSpan = world.clientWidth <= 700 ? "2.22" : "2.55";
      engine = window.ScrollCraft.mount(root);
      measure();
      paint(true);
      observer.observe(world, { attributes: true, attributeFilter: ["style"] });
      resize.observe(stage);
      resize.observe(area);
    }

    function refresh() {
      if (!engine) return;
      engine.layout();
      measure();
      paint(true);
    }

    initialize();
    settings.addEventListener("change", initialize, { signal: events.signal });
    root.addEventListener("focusin", event => {
      // Reaching the end of the intro by Tab should also offer the live controls.
      if (!engine || progress >= readyAt || !closeAct.contains(event.target)) return;
      if (!event.target.matches(":focus-visible")) return;
      event.target.blur();
      jump(true);
    }, { signal: events.signal });

    function jump(instant = false) {
      if (!engine) {
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({ block: "start", behavior: "instant" });
        return;
      }
      const act = engine.acts[0];
      focusAfterScroll = true;
      // Keep the live surface pinned after direct navigation.
      window.scrollTo({ top: act.top + (act.height - innerHeight) * .998, behavior: instant ? "instant" : "smooth" });
      if (ready) {
        focusAfterScroll = false;
        heading.focus({ preventScroll: true });
      }
    }

    return {
      jump,
      refresh,
      destroy() {
        events.abort();
        observer.disconnect();
        resize.disconnect();
        engine?.destroy();
        root.classList.remove("exhibit-flow");
      }
    };
  }

  window.JRF_EXHIBIT_JOURNEY = { mount };
})();
