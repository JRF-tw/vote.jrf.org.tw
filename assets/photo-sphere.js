/* Project 3D photo positions onto native buttons, keeping each event keyboard accessible. */

const openingPhotos = new Map([
  ["1", [-.25, -.30, .82, .51, 17000]], ["6", [.27, -.27, .91, .73, 19700]],
  ["8", [-.34, -.01, 1.12, .64, 18500]], ["10", [.32, -.01, 1.18, .83, 21300]],
  ["17", [-.02, .13, 1.54, 1.27, 15200]], ["25", [-.35, .27, .78, .58, 22600]],
  ["27", [.25, .29, 1.03, .70, 20400]]
]);
const sphereScale = .9;
const autoRotateSpeed = .055;
const interactionPause = 750;
// Render at the front tile’s maximum size, then project down to the scene.
const tileDensity = 2;
const clamp = value => Math.min(1, Math.max(0, value));
const ease = (value, start, end) => {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
};

function coverLayersOverlap(a, b) {
  const gap = 10;
  return Math.abs(a.x - b.x) < a.halfWidth + b.halfWidth + gap &&
    Math.abs(a.y - b.y) < a.halfHeight + b.halfHeight + gap;
}

function mount(surface, initialAngles = { pitch: -.12, yaw: .24 }) {
  surface.style.setProperty("--tile-density", tileDensity);
  const photos = [...surface.querySelectorAll(".sphere-position")];
  const ring = surface.querySelector(".sphere-rings");
  const visibleTitles = new Set();
  const world = surface.closest(".exhibit-journey");
  const topbar = document.querySelector(".topbar");
  const viewport = window.visualViewport;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = matchMedia("(max-width: 700px), (max-height: 490px) and (pointer: coarse)");
  const touch = matchMedia("(hover: none) and (pointer: coarse)");
  const coverTimes = new Map();
  const points = photos.map((_, index) => {
    const y = 1 - 2 * (index + .5) / photos.length;
    const radius = Math.sqrt(1 - y * y);
    const angle = index * Math.PI * (3 - Math.sqrt(5));
    return [radius * Math.cos(angle), y, radius * Math.sin(angle)];
  });
  const events = new AbortController();
  const listen = (target, type, fn, options) =>
    target.addEventListener(type, fn, { ...options, signal: events.signal });
  let { pitch, yaw } = initialAngles;
  let formation = 1, exit = 0, opening;
  let fullRadius = 0, topicFit = 0, ringSize = 0, surfaceHeight = 0;
  let topicCount = 0, topicKey = "", freeAngles;
  let targetPitch = pitch, targetYaw = yaw, radius = 0, frame = 0, drag, suppressClick = false;
  let lastInteractionAt = -Infinity, lastFrameTime, autoRotating = false;
  let hoverPitch = 0, hoverYaw = 0;
  let touchTitles = touch.matches;
  let lastCoverFrame, coverWidth = 0, coverHeight = 0;
  let coverOrder = [];
  surface.classList.toggle("touch-titles", touchTitles);

  function placeTitles(central) {
    const active = !(autoRotating && mobile.matches) && !surface.inert && !surface.hidden && (
      surface.querySelector(".sphere-position:not(.filtered) .sphere-photo:focus-visible") ||
      (!touchTitles && surface.querySelector(".sphere-position:not(.filtered) .sphere-photo:hover"))
    );
    if (active) {
      if (!autoRotating) central.clear();
      central.add(active.parentElement);
    }
    for (const photo of visibleTitles) {
      if (central.has(photo)) continue;
      photo.removeAttribute("data-center-title");
      photo.nextElementSibling.hidden = true;
      visibleTitles.delete(photo);
    }
    if (!central.size) return;

    const bounds = surface.getBoundingClientRect();
    const gap = 8;
    const viewLeft = viewport?.offsetLeft ?? 0;
    const viewTop = viewport?.offsetTop ?? 0;
    const right = Math.min(bounds.right, viewLeft + (viewport?.width ?? document.documentElement.clientWidth)) - gap;
    const left = Math.max(bounds.left, viewLeft) + gap;
    const bottom = Math.min(bounds.bottom, viewTop + (viewport?.height ?? document.documentElement.clientHeight)) - gap;
    const header = topbar?.getBoundingClientRect().bottom ?? 0;
    for (const photo of central) {
      const title = photo.nextElementSibling;
      title.classList.toggle("tracking", autoRotating && visibleTitles.has(photo) && photo !== active?.parentElement);
      title.style.maxWidth = `${Math.max(0, right - left)}px`;
      if (visibleTitles.has(photo)) continue;
      photo.setAttribute("data-center-title", "");
      title.hidden = false;
      visibleTitles.add(photo);
    }

    // Place upper photos first, keeping each label attached to its own photo.
    const labels = [...central].map(photo => ({
      title: photo.nextElementSibling,
      rect: photo.querySelector(".sphere-photo").getBoundingClientRect(),
      size: photo.nextElementSibling.getBoundingClientRect()
    })).sort((a, b) => a.rect.top - b.rect.top);
    const placed = [];
    for (const { title, rect, size: { width, height } } of labels) {
      const top = Math.max(bounds.top, viewTop, Math.min(header, bottom - height - gap)) + gap;
      const x = Math.max(left, Math.min((rect.left + rect.right - width) / 2, right - width));
      const below = rect.bottom + gap;
      const above = rect.top - gap - height;
      const candidates = [below, above];
      for (const other of placed) candidates.push(other.bottom + gap, other.top - height - gap);
      const clears = (y, other) => x + width + gap <= other.left || x >= other.right + gap ||
        y + height + gap <= other.top || y >= other.bottom + gap;
      const available = candidates.filter(y => y >= top && y + height <= bottom &&
        placed.every(other => clears(y, other)));
      const y = available.find(y => labels.every(other => other.rect === rect || clears(y, other.rect)))
        ?? available[0] ?? Math.max(top, Math.min(below, bottom - height));
      placed.push({ left: x, right: x + width, top: y, bottom: y + height });
      title.style.transform = `translate3d(${x - bounds.left}px, ${y - bounds.top}px, 0)`;
    }
  }

  function stackCoverPhotos(layers) {
    coverOrder = coverOrder.filter(photo => layers.has(photo));
    for (const [photo, layer] of layers) {
      if (coverOrder.includes(photo)) continue;
      const ahead = coverOrder.findIndex(other => layers.get(other).depth > layer.depth);
      coverOrder.splice(ahead === -1 ? coverOrder.length : ahead, 0, photo);
    }

    // Swap only adjacent, separated photos so an overlapping pair keeps its
    // relative order even when a third photo moves between their depths.
    for (let i = 1; i < coverOrder.length; i++) {
      const photo = coverOrder[i];
      const layer = layers.get(photo);
      let j = i;
      while (j > 0) {
        const behind = coverOrder[j - 1];
        const other = layers.get(behind);
        if (other.depth <= layer.depth || coverLayersOverlap(other, layer)) break;
        coverOrder[j] = behind;
        j--;
      }
      coverOrder[j] = photo;
    }
    coverOrder.forEach((photo, index) => { photo.style.zIndex = String(310 + index); });
  }

  function draw(now) {
    frame = 0;
    const elapsed = lastFrameTime === undefined ? 0 : Math.min(Math.max(now - lastFrameTime, 0), 50);
    lastFrameTime = now;
    const canAutoRotate = formation >= .96 && !surface.inert && !surface.hidden &&
      !document.hidden && !motion.matches;
    autoRotating = canAutoRotate && !drag && now - lastInteractionAt >= interactionPause;
    if (autoRotating) targetYaw += autoRotateSpeed * elapsed / 1000;
    const easing = motion.matches ? 1 : .22;
    if (motion.matches || surface.inert || surface.hidden) hoverPitch = hoverYaw = 0;
    const desiredPitch = targetPitch + hoverPitch;
    const desiredYaw = targetYaw + hoverYaw;
    pitch += (desiredPitch - pitch) * easing;
    yaw += (desiredYaw - yaw) * easing;
    const desiredRadius = topicCount
      ? topicFit * Math.min(1, .49 + Math.sqrt(topicCount) * .13) * sphereScale
      : fullRadius * sphereScale;
    radius += (desiredRadius - radius) * easing;
    const ringZoom = fullRadius ? radius / fullRadius : sphereScale;
    ring.style.setProperty("--topic-zoom", ringZoom.toFixed(4));
    // The widest orbit has a semiaxis of 59% of the ring diameter.
    const lift = Math.max(0, ringSize * ringZoom * .60 - surfaceHeight / 2 + 24) * exit;
    surface.style.setProperty("--sphere-lift", `${-lift}px`);
    const cosX = Math.cos(pitch), sinX = Math.sin(pitch);
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const showCenterTitle = (touchTitles || autoRotating) && formation >= .96 && !surface.inert && !surface.hidden;
    const showMultipleTitles = autoRotating && !mobile.matches;
    const animateCover = !document.hidden && !motion.matches;
    const coverStep = animateCover && lastCoverFrame !== undefined ? Math.min(now - lastCoverFrame, 50) : 0;
    const coverLayers = new Map();
    let coverMoving = false;
    const central = new Set();
    let frontPhoto, frontDepth = -Infinity;
    points.forEach(([x, y, z], index) => {
      const side = x * cosY + z * sinY;
      const rotated = z * cosY - x * sinY;
      const height = y * cosX - rotated * sinX;
      const depth = y * sinX + rotated * cosX;
      const projection = 1 / (1 - depth * .19);
      const photo = photos[index];
      const cover = openingPhotos.get(photo.dataset.event);
      // On a unit sphere, depth selects a circular cap facing the viewer.
      if (showMultipleTitles && !photo.inert && depth >= .84) central.add(photo);
      if (showCenterTitle && !photo.inert && depth > frontDepth) {
        frontPhoto = photo;
        frontDepth = depth;
      }
      let sceneX = side * radius * projection;
      let sceneY = height * radius * projection;
      const foreground = Math.max(0, depth);
      let scale = .40 + (depth + 1) * .24 + foreground * foreground * 1.12;
      let opacity = .50 + (depth + 1) * .25;
      let turn = side * 8;
      let roll = 0;
      const order = Math.round((depth + 1) * 100 + 1);
      if (formation < .96 && opening) {
        const stagger = ((index * 11) % 19) / 19;
        const direction = index % 2 ? 1 : -1;
        const fromX = direction * (opening.viewportWidth * .66 + stagger * 68);
        const fromY = (stagger - .5) * opening.viewportHeight * 1.35;
        const departureStart = .46 + stagger * .03;
        const departureEnd = .57 + stagger * .035;
        if (cover && formation < departureEnd) {
          const arrive = ease(formation, .14 + stagger * .14, .26 + stagger * .13);
          const depart = ease(formation, departureStart, departureEnd);
          const [offsetX, offsetY, coverScale, orbitRatio, orbitPeriod] = cover;
          const orbiting = animateCover && arrive === 1 && formation < departureStart;
          const elapsed = arrive === 0 ? 0 : (coverTimes.get(photo) || 0) + (orbiting ? coverStep : 0);
          coverTimes.set(photo, elapsed % orbitPeriod);
          coverMoving ||= orbiting;

          // Rotate around the cover center on an inclined ellipse. Keep the last
          // position through departure so the scroll animation can take over.
          const angle = elapsed / orbitPeriod * 2 * Math.PI;
          const along = Math.cos(angle), across = Math.sin(angle);
          const coverDepth = (along * (.5 - stagger) + across * .80) * direction;
          const perspective = 1 / (1 - coverDepth * .10);
          const centerX = opening.x + (offsetX * along - offsetY * orbitRatio * across) * opening.width * perspective;
          const centerY = opening.y + (offsetY * along + offsetX * orbitRatio * across) * opening.height * perspective;
          sceneX = centerX + (1 - arrive) * direction * opening.width * .23 + depart * fromX;
          sceneY = centerY + (1 - arrive) * opening.height * .30 + depart * fromY;
          scale = coverScale * (opening.compact ? .79 : 1) * (.82 + arrive * .18 + depart * .1) * (1 + coverDepth * .30);
          opacity = arrive * (1 - depart);
          turn = 0;
          if (opacity > 0) {
            coverLayers.set(photo, {
              x: sceneX, y: sceneY, depth: coverDepth,
              halfWidth: coverWidth * scale / 2, halfHeight: coverHeight * scale / 2
            });
          }
        } else {
          // Let the other photos enter before the opening group has fully cleared.
          const arrivalStart = cover ? departureEnd : .45 + stagger * .09;
          const t = ease(formation, arrivalStart, .91 + stagger * .045);
          const arc = Math.sin(Math.PI * t);
          const entryX = direction * (opening.viewportWidth * .52 + stagger * 28);
          sceneX = entryX + (sceneX - entryX) * t;
          sceneY = fromY + (sceneY - fromY) * t - arc * radius * .23;
          scale = scale * (.60 + .40 * t);
          opacity *= ease(formation, arrivalStart, arrivalStart + .16);
          roll = direction * (1 - t) * 52;
        }
      }
      if (cover) photo.toggleAttribute("data-opening-photo", coverLayers.has(photo));
      photo.style.transform = `translate3d(${sceneX}px,${sceneY}px,0) translate(-50%,-50%) rotate(${roll}deg) scale(${scale / tileDensity})`;
      if (!coverLayers.has(photo)) photo.style.zIndex = String(order);
      photo.style.setProperty("--depth", opacity.toFixed(2));
      photo.style.setProperty("--photo-turn", `${turn}deg`);
    });
    if (coverLayers.size || coverOrder.length) stackCoverPhotos(coverLayers);
    if (frontPhoto && !central.size) central.add(frontPhoto);
    placeTitles(central);
    ring.style.setProperty("--bearing", `${-22 + Math.sin(yaw) * 24}deg`);
    lastCoverFrame = coverMoving ? now : undefined;
    if (coverMoving || autoRotating ||
      (canAutoRotate && !drag && now - lastInteractionAt < interactionPause) ||
      Math.abs(desiredPitch - pitch) + Math.abs(desiredYaw - yaw) > .001 ||
      Math.abs(desiredRadius - radius) > .1) schedule();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function setTouchTitles(value) {
    if (value === touchTitles) return;
    touchTitles = value;
    surface.classList.toggle("touch-titles", value);
    schedule();
  }

  function turn(x, y) {
    clearHover();
    targetYaw += x;
    targetPitch += y;
    schedule();
  }

  function clearHover() {
    if (!hoverPitch && !hoverYaw) return;
    hoverPitch = hoverYaw = 0;
    schedule();
  }

  function pauseAutoRotate() {
    lastInteractionAt = performance.now();
    autoRotating = false;
    schedule();
  }

  function focusTopic(codes) {
    const key = codes.join(",");
    if (key === topicKey) return;
    pauseAutoRotate();
    topicKey = key;
    topicCount = codes.length;
    if (topicCount) {
      freeAngles ||= { pitch: targetPitch, yaw: targetYaw };
      const index = photos.findIndex(photo => photo.dataset.event === codes[0]);
      if (index !== -1) {
        const [x, y, z] = points[index];
        const nearest = (angle, current) => current + Math.atan2(Math.sin(angle - current), Math.cos(angle - current));
        targetYaw = nearest(Math.atan2(-x, z), yaw);
        targetPitch = nearest(Math.atan2(y, Math.hypot(x, z)), pitch);
      }
    } else if (freeAngles) {
      ({ pitch: targetPitch, yaw: targetYaw } = freeAngles);
      freeAngles = undefined;
    }
    schedule();
  }

  const resize = new ResizeObserver(() => {
    const { width, height } = surface.getBoundingClientRect();
    if (!width || !height) return;
    surfaceHeight = height;
    ringSize = ring.offsetWidth;
    fullRadius = Math.min(width * .70, height * .78);
    // Leave room for the enlarged foreground tile and its neighbors.
    coverWidth = (photos[0]?.offsetWidth || 0) / tileDensity;
    coverHeight = (photos[0]?.offsetHeight || 0) / tileDensity;
    topicFit = Math.max(32, Math.min(width / 2 - coverWidth * .76, height / 2 - coverWidth * .48) * .90);
    if (!radius) radius = fullRadius * sphereScale;
    schedule();
  });
  resize.observe(surface);

  listen(surface, "wheel", event => {
    if (surface.inert || event.ctrlKey || event.metaKey || !event.cancelable) return;
    const bounds = surface.getBoundingClientRect();
    const x = event.clientX - bounds.left - bounds.width / 2;
    const y = event.clientY - bounds.top - bounds.height / 2;
    // Nearby margins still scroll the page, even while the stage is fixed.
    if (!event.target.closest(".sphere-photo") && (
      Math.abs(x) > bounds.width * .46 || Math.abs(y) > bounds.height * .46 ||
      Math.hypot(x, y) > radius * 1.28 + 24
    )) return;
    if (world && !world.classList.contains("exhibit-static") &&
      world.getBoundingClientRect().bottom < innerHeight - 2) return;
    const horizontal = event.deltaX || (event.shiftKey ? event.deltaY : event.deltaY * .3);
    const vertical = event.shiftKey ? 0 : event.deltaY;
    if (!horizontal && !vertical) return;
    event.preventDefault();
    pauseAutoRotate();
    const unit = event.deltaMode === 1 ? 14 : event.deltaMode === 2 ? 120 : 1;
    const clamp = value => Math.max(-.55, Math.min(.55, value * unit * .004));
    turn(clamp(horizontal), clamp(vertical));
  }, { passive: false });

  listen(surface, "keydown", event => {
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!direction) return;
    event.preventDefault();
    pauseAutoRotate();
    turn(direction[0] * .28, direction[1] * .28);
  });

  listen(surface, "pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    pauseAutoRotate();
    setTouchTitles(event.pointerType === "touch" || event.pointerType === "pen");
    clearHover();
    suppressClick = false;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  });
  listen(surface, "pointermove", event => {
    if (event.pointerType !== "mouse" || event.buttons || drag || surface.inert || motion.matches) return;
    pauseAutoRotate();
    const bounds = surface.getBoundingClientRect();
    const x = event.clientX - bounds.left - bounds.width / 2;
    const y = event.clientY - bounds.top - bounds.height / 2;
    const distance = Math.hypot(x, y);
    if (distance > radius * 1.18 && !event.target.closest(".sphere-photo")) {
      clearHover();
      return;
    }
    const reach = Math.max(1, radius, distance);
    hoverYaw = x / reach * .085;
    hoverPitch = y / reach * .07;
    schedule();
  });
  listen(surface, "pointerleave", clearHover);
  for (const type of ["pointerover", "pointerout", "focusin", "focusout", "transitionend"]) {
    listen(surface, type, schedule);
  }
  const repositionTitle = () => {
    if (visibleTitles.size) schedule();
  };
  listen(window, "scroll", repositionTitle, { passive: true });
  if (viewport) {
    listen(viewport, "scroll", repositionTitle);
    listen(viewport, "resize", repositionTitle);
  }
  listen(document, "visibilitychange", () => {
    lastCoverFrame = undefined;
    schedule();
  });
  listen(surface, "focusin", pauseAutoRotate);
  listen(motion, "change", () => { clearHover(); schedule(); });
  listen(touch, "change", event => setTouchTitles(event.matches));
  listen(window, "pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const x = event.clientX - drag.x, y = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(x, y) < 7) return;
    drag.moved = true;
    drag.x = event.clientX;
    drag.y = event.clientY;
    surface.classList.add("dragging");
    turn(x / Math.max(90, radius), y / Math.max(90, radius));
  });
  const stopDrag = event => {
    if (drag?.id !== event.pointerId) return;
    suppressClick = drag.moved;
    drag = null;
    pauseAutoRotate();
    surface.classList.remove("dragging");
    if (suppressClick) setTimeout(() => { suppressClick = false; }, 400);
  };
  listen(window, "pointerup", stopDrag);
  listen(window, "pointercancel", stopDrag);
  listen(surface, "click", event => {
    if (!suppressClick || event.detail === 0) return;
    suppressClick = false;
    event.stopImmediatePropagation();
    event.preventDefault();
  }, { capture: true });
  listen(surface, "dragstart", event => event.preventDefault());

  return {
    focusTopic,
    turn,
    resumeAutoRotate() {
      lastInteractionAt = -Infinity;
      schedule();
    },
    entrance(progress, geometry, exitProgress = 0) {
      formation = progress;
      opening = geometry;
      exit = exitProgress;
      schedule();
    },
    angles: () => freeAngles || { pitch: targetPitch, yaw: targetYaw },
    destroy() { events.abort(); resize.disconnect(); cancelAnimationFrame(frame); }
  };
}

export function isOpeningPhoto(code) { return openingPhotos.has(code); }

export { mount };
