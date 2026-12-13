/* One scroll playhead for the continuous transition from opening to live exhibit. */
(function () {
  "use strict";

  const clamp = value => Math.min(1, Math.max(0, value));
  const range = (value, start, end) => clamp((value - start) / (end - start));
  const ease = value => value * value * (3 - 2 * value);
  const readyAt = .96;
  const assemblyEnd = .80;

  function mount(root, sphere, changeReady) {
    const world = root.querySelector(".exhibit-journey");
    const stage = root.querySelector(".exhibit-stage");
    const cover = root.querySelector(".exhibit-cover");
    const intro = root.querySelector(".exhibit-intro");
    const mast = root.querySelector(".exhibit-mast");
    const topbar = document.querySelector(".topbar");
    const brandTitle = topbar.querySelector(".brand-title");
    const area = root.querySelector(".sphere-area");
    const controls = [...root.querySelectorAll(".exhibit-view, .exhibit-filter, .sphere-area, .exhibit-months, .exhibit-topics, .exhibit-folder")];
    const settings = matchMedia("(prefers-reduced-motion: reduce)");
    const events = new AbortController();
    const closeAct = root.querySelector(".exhibit-more");
    let engine, progress = -1, ready, focusAfterScroll = false;
    let geometry;

    function measure() {
      if (!engine) return;
      const from = cover.getBoundingClientRect();
      const to = area.getBoundingClientRect();
      const frame = stage.getBoundingClientRect();
      const target = brandTitle.getBoundingClientRect();
      if (!to.width || !to.height) return;
      geometry = {
        x: from.left + from.width / 2 - (to.left + to.width / 2),
        y: from.top + from.height / 2 - (to.top + to.height / 2),
        width: from.width,
        height: from.height,
        viewportWidth: frame.width,
        viewportHeight: frame.height,
        compact: world.clientWidth <= 700,
        dockX: target.left + target.width / 2 - (frame.left + frame.width / 2),
        dockY: target.top + target.height / 2 - (frame.top + frame.height / 2),
        dockScale: target.width / mast.offsetWidth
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
      const raw = engine.acts[0].p;
      if (raw === progress && !force) return;
      progress = raw;
      const next = Math.min(1, raw / assemblyEnd);
      const goingLive = next >= readyAt;
      const move = (name, value) => stage.style.setProperty(name, value.toFixed(4));
      const dock = ease(range(next, 0, .15));
      const depart = ease(range(next, .47, .60));
      const arrival = ease(range(next, .72, .95));
      const reveal = (start, end, exitStart, exitEnd) =>
        Math.min(ease(range(next, start, end)), 1 - ease(range(next, exitStart, exitEnd)));
      stage.style.setProperty("--mast-x", `${geometry.dockX * dock}px`);
      stage.style.setProperty("--mast-y", `${geometry.dockY * dock}px`);
      move("--mast-scale", 1 + (geometry.dockScale - 1) * dock);
      move("--mast-opacity", 1 - ease(range(next, .147, .19)));
      const headerIn = ease(range(next, .12, .21));
      topbar.style.setProperty("--mast-header-in", headerIn.toFixed(4));
      topbar.style.setProperty("--mast-brand-in", ease(range(next, .147, .19)).toFixed(4));
      topbar.inert = next < .12;
      move("--intro-title", reveal(.14, .25, .47, .59));
      move("--intro-lead", reveal(.20, .31, .48, .60));
      move("--intro-action", reveal(.24, .36, .49, .61));
      move("--departure", depart);
      move("--depth-shift", arrival);
      move("--depth-opacity", reveal(.13, .33, .49, .61) + arrival);
      move("--cover-ring", reveal(.18, .33, .47, .59));
      move("--guide-one", reveal(.625, .675, .735, .835));
      move("--guide-two", reveal(.655, .705, .745, .845));
      move("--guide-three", reveal(.685, .735, .755, .855));
      move("--orientation-in", reveal(.605, .655, .73, .85));
      move("--controls-in", ease(range(next, .865, .96)));
      const folder = ease(range(next, .87, .96));
      move("--folder-in", folder);
      move("--folder-pop", Math.sin(Math.PI * folder) * .21);
      move("--ring-in", arrival);
      intro.inert = next < .28 || next > .52;
      if (ready !== goingLive) {
        setReady(goingLive);
        measure();
      }
      sphere.entrance(next, geometry, ease(range(raw, .86, 1)));
      if (focusAfterScroll && goingLive) {
        focusAfterScroll = false;
        root.querySelector("#exhibit-filter-toggle").focus({ preventScroll: true });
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
      topbar.classList.toggle("exhibit-mast-moving", !staticView);
      if (staticView) {
        topbar.inert = false;
        world.style.removeProperty("height");
        intro.inert = false;
        setReady(true);
        sphere.entrance(1);
        return;
      }

      setReady(false);
      world.dataset.scSpan = world.clientWidth <= 700 ? "4.4" : "4.9";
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
      if (!engine || progress >= readyAt * assemblyEnd || !closeAct.contains(event.target)) return;
      if (!event.target.matches(":focus-visible")) return;
      event.target.blur();
      jump(true);
    }, { signal: events.signal });

    function jump(instant = false, focus = true) {
      if (!engine) {
        if (focus) root.querySelector("#exhibit-filter-toggle").focus({ preventScroll: true });
        root.querySelector(".exhibition").scrollIntoView({ block: "start", behavior: "instant" });
        return;
      }
      const act = engine.acts[0];
      focusAfterScroll = focus;
      // Keep the live surface pinned after direct navigation.
      window.scrollTo({ top: act.top + (act.height - innerHeight) * assemblyEnd, behavior: instant ? "instant" : "smooth" });
      if (ready && focus) {
        focusAfterScroll = false;
        root.querySelector("#exhibit-filter-toggle").focus({ preventScroll: true });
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
        topbar.classList.remove("exhibit-mast-moving");
        topbar.inert = false;
      }
    };
  }

  window.JRF_EXHIBIT_JOURNEY = { mount };
})();
