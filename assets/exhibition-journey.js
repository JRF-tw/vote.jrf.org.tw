/* Scroll chooses a scene. The clock plays the transition to it. */

const clamp = value => Math.min(1, Math.max(0, value));
const range = (value, start, end) => clamp((value - start) / (end - start));
const ease = value => value * value * (3 - 2 * value);
const assemblyEnd = .80;
const sceneStops = [0, .42 * assemblyEnd, 1];
const sceneDurations = [1250, 1550];
const gesturePause = 180;

function mount(root, sphere, changeReady, beforeLeave) {
  const world = root.querySelector(".exhibit-journey");
  const stage = root.querySelector(".exhibit-stage");
  const cover = root.querySelector(".exhibit-cover");
  const curtain = root.querySelector(".exhibit-curtain");
  const intro = root.querySelector(".exhibit-intro");
  const introHeading = root.querySelector("#exhibit-callout");
  const topbar = document.querySelector(".topbar");
  // The sticky stage is a stacking context. Put the fixed header inside it
  // so photos can pass over the header without raising the stage background.
  stage.prepend(topbar);
  const area = root.querySelector(".sphere-area");
  const controls = [...root.querySelectorAll(".exhibit-view, .exhibit-filter, .sphere-area, .exhibit-months, .exhibit-topics, .exhibit-actions")];
  const settings = matchMedia("(prefers-reduced-motion: reduce)");
  const events = new AbortController();
  const closeAct = root.querySelector(".exhibit-more");
  // Keep the header clear until the gallery has passed behind it.
  let headerBackground;
  const headerResize = new ResizeObserver(() => {
    headerBackground?.disconnect();
    const edge = Math.ceil(topbar.getBoundingClientRect().bottom) + 1;
    headerBackground = new IntersectionObserver(([entry]) => {
      topbar.classList.toggle("exhibit-header-solid", !entry.isIntersecting);
    }, { rootMargin: `-${edge}px 0px 0px` });
    headerBackground.observe(world);
  });
  headerResize.observe(topbar);
  let engine, progress = -1, ready;
  let scene = 0, transition, frame, beyondStage = false;
  let lastWheel = -Infinity, lastNativeScroll = -Infinity, touch;
  let geometry, crossingStage = false, previousTop = 0;

  function measure() {
    if (!engine) return;
    const from = cover.getBoundingClientRect();
    const to = area.getBoundingClientRect();
    const frame = stage.getBoundingClientRect();
    if (!to.width || !to.height) return;
    geometry = {
      x: from.left + from.width / 2 - (to.left + to.width / 2),
      y: from.top + from.height / 2 - (to.top + to.height / 2),
      width: from.width,
      height: from.height,
      viewportWidth: frame.width,
      viewportHeight: frame.height,
      compact: world.clientWidth <= 700
    };
  }

  function setReady(value) {
    if (ready === value) return;
    ready = value;
    world.classList.toggle("exhibit-live", value);
    const focusLost = !value && controls.some(control => control.contains(document.activeElement));
    controls.forEach(control => { control.inert = !value; });
    if (focusLost) topbar.querySelector(".brand")?.focus({ preventScroll: true });
    changeReady(value);
  }

  function paint(raw, force = false) {
    if (!engine || !geometry) return;
    if (raw === progress && !force) return;
    progress = raw;
    const next = Math.min(1, raw / assemblyEnd);
    const goingLive = raw >= assemblyEnd && !transition;
    const move = (name, value) => stage.style.setProperty(name, value.toFixed(4));
    const depart = ease(range(next, .47, .60));
    const arrival = ease(range(next, .52, .95));
    const reveal = (start, end, exitStart, exitEnd) =>
      Math.min(ease(range(next, start, end)), 1 - ease(range(next, exitStart, exitEnd)));
    move("--curtain-lift", ease(range(next, 0, .115)));
    move("--curtain-opacity", 1 - ease(range(next, .018, .103)));
    move("--stage-reveal", ease(range(next, .035, .155)));
    const headerIn = ease(range(next, .16, .24));
    topbar.style.setProperty("--exhibit-header-in", headerIn.toFixed(4));
    topbar.inert = next < .18;
    move("--intro-title", reveal(.071, .165, .47, .59));
    move("--intro-lead", reveal(.105, .255, .48, .60));
    move("--intro-start", reveal(.18, .25, .48, .59));
    move("--departure", depart);
    move("--depth-shift", arrival);
    move("--depth-opacity", reveal(.07, .31, .49, .61) + arrival);
    move("--cover-ring", reveal(.18, .33, .47, .59));
    move("--guide-one", reveal(.20, .27, .48, .60));
    move("--guide-two", reveal(.225, .295, .49, .61));
    move("--guide-three", reveal(.25, .32, .50, .62));
    move("--controls-in", ease(range(next, .865, .96)));
    const folder = ease(range(next, .87, .96));
    move("--folder-in", folder);
    move("--folder-pop", Math.sin(Math.PI * folder) * .21);
    move("--ring-in", arrival);
    intro.inert = scene !== 1 || !!transition;
    cover.inert = intro.inert;
    curtain.inert = next >= .115;
    if (ready !== goingLive) {
      setReady(goingLive);
      measure();
    }
    sphere.entrance(next, geometry, beyondStage ? 1 : 0);
  }

  function sceneTop(index) {
    const act = engine.acts[0];
    return act.top + Math.max(1, act.height - innerHeight) * sceneStops[index];
  }

  function scrollTo(top) {
    window.scrollTo({ top, behavior: "instant" });
  }

  function exitProgress(top) {
    const act = engine.acts[0];
    return clamp((top - act.top) / Math.max(1, act.height - innerHeight));
  }

  function cancelTransition() {
    cancelAnimationFrame(frame);
    transition = null;
    crossingStage = false;
  }

  function settle(target, focusTarget) {
    cancelTransition();
    scene = target;
    beyondStage = false;
    world.classList.toggle("sphere-pinned", scene === 2);
    // Native fragment positioning can follow our own scroll on page load.
    lastNativeScroll = performance.now();
    scrollTo(sceneTop(scene));
    paint(sceneStops[scene], true);
    focusTarget?.focus({ preventScroll: true });
  }

  function play(target, focusTarget) {
    if (scene === target) return settle(target, focusTarget);
    cancelTransition();
    const from = sceneStops[scene];
    const to = sceneStops[target];
    const duration = sceneDurations[Math.min(scene, target)];
    const start = performance.now();
    transition = true;
    paint(from, true);

    function step(now) {
      const elapsed = clamp((now - start) / duration);
      if (elapsed === 1) {
        settle(target, focusTarget);
      } else {
        paint(from + (to - from) * elapsed);
        frame = requestAnimationFrame(step);
      }
    }
    frame = requestAnimationFrame(step);
  }

  function nextSectionTop() {
    const result = root.querySelector("#exhibit-result");
    const next = result.hidden ? closeAct : result;
    const top = window.scrollY + next.getBoundingClientRect().top - topbar.getBoundingClientRect().height;
    return Math.min(top, document.documentElement.scrollHeight - window.innerHeight);
  }

  // Animate only the boundary between the gallery and the free-scrolling page.
  function crossStage(returning) {
    const from = window.scrollY;
    // 確認離開後立即切換狀態，不以關閉彈窗時的暫時捲動位置判斷方向。
    beyondStage = true;
    const start = performance.now();
    world.classList.remove("sphere-pinned");
    crossingStage = true;
    function step(now) {
      const elapsed = clamp((now - start) / 550);
      const destination = returning ? sceneTop(2) : nextSectionTop();
      scrollTo(from + (destination - from) * ease(elapsed));
      if (elapsed < 1) {
        frame = requestAnimationFrame(step);
      } else if (returning) {
        lastWheel = now;
        if (touch) touch.used = true;
        settle(2);
      } else {
        crossingStage = false;
        previousTop = window.scrollY;
        paint(exitProgress(previousTop), true);
      }
    }
    frame = requestAnimationFrame(step);
  }

  function requestLeave(direction) {
    const resume = () => {
      if (crossingStage || transition || beyondStage || events.signal.aborted) return;
      if (direction > 0) crossStage(false);
      else play(1);
    };
    return !!document.querySelector("dialog[open]") || beforeLeave?.(resume);
  }

  // Reduced-motion mode has a normal page instead of a pinned scene.
  function syncStaticScroll() {
    const top = window.scrollY;
    const bounds = root.querySelector(".exhibition").getBoundingClientRect();
    const start = top + bounds.top - window.innerHeight / 2;
    const end = top + bounds.bottom - window.innerHeight / 2;
    const wasInside = previousTop >= start && previousTop <= end;
    if (wasInside && (top < start || top > end) && !document.querySelector("dialog[open]")) {
      const resume = () => {
        previousTop = top;
        scrollTo(top);
      };
      if (beforeLeave?.(resume)) {
        scrollTo(previousTop);
        return;
      }
    }
    previousTop = top;
  }

  function syncScroll() {
    if (!engine) return syncStaticScroll();
    if (crossingStage) return;
    const top = window.scrollY;
    const anchor = sceneTop(scene);
    if (!transition && scene === 2 && !beyondStage && Math.abs(top - anchor) > 2 &&
        requestLeave(Math.sign(top - anchor))) {
      scrollTo(anchor);
      return;
    }
    if (!transition && scene === 2 && top > anchor + 2) {
      // Native momentum can cross the boundary between input events.
      if (beyondStage && top < previousTop && top < nextSectionTop() - 2) {
        crossStage(true);
        return;
      }
      previousTop = top;
      world.classList.remove("sphere-pinned");
      beyondStage = true;
      paint(exitProgress(top));
      return;
    }
    if (Math.abs(top - anchor) <= 2 && !beyondStage) return;

    const now = performance.now();
    const fresh = now - lastNativeScroll > gesturePause;
    lastNativeScroll = now;
    if (beyondStage) {
      lastWheel = now;
      if (touch) touch.used = true;
      settle(2);
      return;
    }
    scrollTo(anchor);
    const target = scene + Math.sign(top - anchor);
    if (!transition && fresh && !touch && now - lastWheel > gesturePause && sceneStops[target] !== undefined) play(target);
  }

  function handlesSceneInput(target, direction) {
    if (!engine || document.querySelector("dialog[open]")) return false;
    if (transition || crossingStage) return true;
    if (beyondStage) return direction < 0 && window.scrollY <= nextSectionTop() + 2;
    if (window.scrollY > sceneTop(2) + 2) return false;
    const panel = target.closest?.(".exhibit-months, .exhibit-topics");
    if (!panel) return true;
    return direction > 0
      ? panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 1
      : panel.scrollTop <= 0;
  }

  function advance(direction, fresh) {
    if (transition || crossingStage) return true;
    if (beyondStage) {
      crossStage(true);
      return true;
    }
    if (scene === 2 && fresh && requestLeave(direction)) return true;
    if (scene === 2 && direction > 0) {
      if (fresh) crossStage(false);
      return true;
    }
    const target = scene + direction;
    if (sceneStops[target] === undefined) return false;
    if (fresh) play(target);
    return true;
  }

  function wheel(event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || !event.deltaY ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) || !engine) return;
    const direction = Math.sign(event.deltaY);
    // 清單內的連續捲動不應吃掉抵達邊界後的第一個離開動作。
    if (!handlesSceneInput(event.target, direction)) return;
    const now = performance.now();
    const fresh = now - lastWheel > gesturePause;
    lastWheel = now;
    if (advance(direction, fresh)) event.preventDefault();
  }

  function keydown(event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
      event.target.closest?.("input, textarea, select, [contenteditable]")) return;
    const direction = { ArrowUp: -1, PageUp: -1, ArrowDown: 1, PageDown: 1 }[event.key] ||
      (event.key === " " && !event.target.closest?.("button, a") ? (event.shiftKey ? -1 : 1) : 0);
    if (direction && handlesSceneInput(event.target, direction) && advance(direction, !event.repeat)) event.preventDefault();
  }

  function touchStart(event) {
    if (!engine || event.touches.length !== 1) {
      touch = null;
      return;
    }
    const { clientX, clientY } = event.touches[0];
    touch = { x: clientX, y: clientY, used: !!transition };
  }

  function touchMove(event) {
    if (!touch || event.touches.length !== 1 || event.defaultPrevented) return;
    const { clientX, clientY } = event.touches[0];
    const dy = touch.y - clientY;
    if (!handlesSceneInput(event.target, Math.sign(dy))) return;
    if (transition || crossingStage || touch.used) {
      touch.used = true;
      event.preventDefault();
      return;
    }
    if (Math.abs(dy) <= Math.abs(touch.x - clientX) || (scene === 0 && dy < 0)) return;
    event.preventDefault();
    if (Math.abs(dy) < 32) return;
    touch.used = true;
    advance(Math.sign(dy), true);
  }

  const resize = new ResizeObserver(() => {
    refresh();
  });

  function initialize() {
    resize.disconnect();
    cancelTransition();
    engine?.destroy();
    engine = null;
    progress = -1;
    scene = 0;
    beyondStage = false;
    const staticView = settings.matches || !window.ScrollCraft;
    world.classList.remove("sphere-pinned");
    world.classList.toggle("exhibit-static", staticView);
    root.classList.toggle("exhibit-flow", !staticView);
    topbar.classList.toggle("exhibit-header-reveal", !staticView);
    if (staticView) {
      previousTop = window.scrollY;
      topbar.inert = false;
      world.style.removeProperty("height");
      curtain.inert = false;
      intro.inert = false;
      setReady(true);
      sphere.entrance(1);
      return;
    }

    setReady(false);
    world.dataset.scSpan = world.clientWidth <= 700 ? "3.35" : "3.65";
    engine = window.ScrollCraft.mount(root);
    measure();
    settle(0);
    resize.observe(stage);
    resize.observe(area);
  }

  function refresh() {
    if (!engine) return;
    engine.layout();
    measure();
    if (!crossingStage && !beyondStage && Math.abs(window.scrollY - sceneTop(scene)) > 2) scrollTo(sceneTop(scene));
    paint(beyondStage ? exitProgress(window.scrollY) : Math.max(0, progress), true);
  }

  initialize();
  window.addEventListener("scroll", syncScroll, { passive: true, signal: events.signal });
  window.addEventListener("wheel", wheel, { passive: false, signal: events.signal });
  window.addEventListener("keydown", keydown, { signal: events.signal });
  window.addEventListener("touchstart", touchStart, { passive: true, signal: events.signal });
  window.addEventListener("touchmove", touchMove, { passive: false, signal: events.signal });
  for (const type of ["touchend", "touchcancel"]) {
    window.addEventListener(type, () => { touch = null; }, { passive: true, signal: events.signal });
  }
  settings.addEventListener("change", initialize, { signal: events.signal });
  root.addEventListener("focusin", event => {
    // Reaching the end of the intro by Tab should also offer the live controls.
    if (!engine || scene === 2 || !closeAct.contains(event.target)) return;
    if (!event.target.matches(":focus-visible")) return;
    event.target.blur();
    jump(true);
  }, { signal: events.signal });

  function jump(instant = false, focus = true) {
    const focusTarget = focus ? root.querySelector("#exhibit-filter-toggle") : null;
    if (!engine) {
      focusTarget?.focus({ preventScroll: true });
      root.querySelector(".exhibition").scrollIntoView({ block: "start", behavior: "instant" });
      return;
    }
    if (instant || scene === 0 || beyondStage) settle(2, focusTarget);
    else play(2, focusTarget);
  }

  function jumpToIntro(instant = false) {
    if (!engine) {
      introHeading.focus({ preventScroll: true });
      introHeading.scrollIntoView({ block: "start", behavior: "instant" });
    } else if (instant) {
      settle(1, introHeading);
    } else if (!transition) {
      play(1, introHeading);
    }
  }

  function restore(top) {
    if (!engine) return scrollTo(top);
    if (top > sceneTop(2) + 2) {
      settle(2);
      world.classList.remove("sphere-pinned");
      beyondStage = true;
      scrollTo(top);
      previousTop = window.scrollY;
      paint(exitProgress(top), true);
    } else {
      const closest = [0, 1, 2].reduce((best, index) =>
        Math.abs(sceneTop(index) - top) < Math.abs(sceneTop(best) - top) ? index : best, 0);
      settle(closest);
    }
  }

  return {
    jump,
    jumpToIntro,
    restore,
    refresh,
    destroy() {
      events.abort();
      resize.disconnect();
      headerResize.disconnect();
      headerBackground?.disconnect();
      cancelTransition();
      engine?.destroy();
      root.before(topbar);
      root.classList.remove("exhibit-flow");
      topbar.classList.remove("exhibit-header-reveal", "exhibit-header-solid");
      topbar.inert = false;
    }
  };
}

export { mount };
