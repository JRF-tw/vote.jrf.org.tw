/* Project 3D photo positions onto native buttons, keeping each event keyboard accessible. */
(function () {
  "use strict";

  const openingPhotos = new Map([
    ["1", [-.25, -.30, .82]], ["5", [.27, -.27, .91]], ["9", [-.34, -.01, 1.12]],
    ["11", [.32, -.01, 1.18]], ["13", [-.02, .13, 1.54]], ["19", [-.35, .27, .78]],
    ["27", [.25, .29, 1.03]]
  ]);
  const sphereScale = .9;
  const clamp = value => Math.min(1, Math.max(0, value));
  const ease = (value, start, end) => {
    const t = clamp((value - start) / (end - start));
    return t * t * (3 - 2 * t);
  };

  function mount(surface, initialAngles = { pitch: -.12, yaw: .24 }) {
    const photos = [...surface.querySelectorAll(".sphere-position")];
    const ring = surface.querySelector(".sphere-rings");
    const world = surface.closest(".exhibit-journey");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const touch = matchMedia("(hover: none) and (pointer: coarse)");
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
    let hoverPitch = 0, hoverYaw = 0;
    let touchTitles = touch.matches, centerPhoto;
    surface.classList.toggle("touch-titles", touchTitles);

    function draw() {
      frame = 0;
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
      const showCenterTitle = touchTitles && formation >= .96 && !surface.inert && !surface.hidden;
      let frontPhoto, frontDepth = -Infinity;
      points.forEach(([x, y, z], index) => {
        const side = x * cosY + z * sinY;
        const rotated = z * cosY - x * sinY;
        const height = y * cosX - rotated * sinX;
        const depth = y * sinX + rotated * cosX;
        const projection = 1 / (1 - depth * .19);
        const photo = photos[index];
        // The frontmost visible photo projects closest to the center.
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
        let order = Math.round((depth + 1) * 100 + 1);
        if (formation < .96 && opening) {
          const cover = openingPhotos.get(photo.dataset.event);
          const stagger = ((index * 11) % 19) / 19;
          const direction = index % 2 ? 1 : -1;
          const fromX = direction * (opening.viewportWidth * .66 + stagger * 68);
          const fromY = (stagger - .5) * opening.viewportHeight * 1.35;
          if (formation < .70) {
            // Only the opening photographs enter here. They depart in separate directions.
            const arrive = ease(formation, .14 + stagger * .14, .26 + stagger * .13);
            const depart = ease(formation, .46 + stagger * .03, .57 + stagger * .035);
            const centerX = opening.x + (cover?.[0] || 0) * opening.width;
            const centerY = opening.y + (cover?.[1] || 0) * opening.height;
            sceneX = centerX + (1 - arrive) * direction * opening.width * .23 + depart * fromX;
            sceneY = centerY + (1 - arrive) * opening.height * .30 + depart * fromY;
            scale = (cover?.[2] || 1) * (opening.compact ? .79 : 1) * (.82 + arrive * .18 + depart * .1);
            opacity = cover ? arrive * (1 - depart) : 0;
            turn = 0;
            order += 210;
          } else {
            const t = ease(formation, .72 + stagger * .11, .91 + stagger * .045);
            const arc = Math.sin(Math.PI * t);
            sceneX = fromX + (sceneX - fromX) * t;
            sceneY = fromY + (sceneY - fromY) * t - arc * radius * .23;
            scale = scale * (.60 + .40 * t);
            opacity *= clamp(t * 1.6);
            roll = direction * (1 - t) * 52;
          }
        }
        photo.style.transform = `translate3d(${sceneX}px,${sceneY}px,0) translate(-50%,-50%) rotate(${roll}deg) scale(${scale})`;
        photo.style.zIndex = String(order);
        photo.style.setProperty("--depth", opacity.toFixed(2));
        photo.style.setProperty("--photo-turn", `${turn}deg`);
        const tipSide = side < -.35 ? "left" : side > .35 ? "right" : "middle";
        if (photo.dataset.tipSide !== tipSide) photo.dataset.tipSide = tipSide;
      });
      if (frontPhoto !== centerPhoto) {
        centerPhoto?.removeAttribute("data-center-title");
        frontPhoto?.setAttribute("data-center-title", "");
        centerPhoto = frontPhoto;
      }
      ring.style.setProperty("--bearing", `${-22 + Math.sin(yaw) * 24}deg`);
      if (Math.abs(desiredPitch - pitch) + Math.abs(desiredYaw - yaw) > .001 || Math.abs(desiredRadius - radius) > .1) schedule();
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

    function focusTopic(codes) {
      const key = codes.join(",");
      if (key === topicKey) return;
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
      const tile = photos[0]?.offsetWidth || 0;
      topicFit = Math.max(32, Math.min(width / 2 - tile * .76, height / 2 - tile * .48) * .90);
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
      if (Math.abs(x) > bounds.width * .46 || Math.abs(y) > bounds.height * .46) return;
      if (Math.hypot(x, y) > radius * 1.28 + 24) return;
      if (world && !world.classList.contains("exhibit-static") &&
        world.getBoundingClientRect().bottom < innerHeight - 2) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 14 : event.deltaMode === 2 ? 120 : 1;
      const clamp = value => Math.max(-.55, Math.min(.55, value * unit * .004));
      turn(clamp(event.deltaX || (event.shiftKey ? event.deltaY : event.deltaY * .3)),
        event.shiftKey ? 0 : clamp(event.deltaY));
    }, { passive: false });

    listen(surface, "keydown", event => {
      const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!direction) return;
      event.preventDefault();
      turn(direction[0] * .28, direction[1] * .28);
    });

    listen(surface, "pointerdown", event => {
      if (!event.isPrimary || event.button !== 0) return;
      setTouchTitles(event.pointerType === "touch" || event.pointerType === "pen");
      clearHover();
      suppressClick = false;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    });
    listen(surface, "pointermove", event => {
      if (event.pointerType !== "mouse" || event.buttons || drag || surface.inert || motion.matches) return;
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
    listen(motion, "change", clearHover);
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

  window.JRF_PHOTO_SPHERE = { mount };
})();
