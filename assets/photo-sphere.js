/* Project 3D photo positions onto native buttons, keeping each event keyboard accessible. */
(function () {
  "use strict";

  const openingPhotos = new Map([
    ["1", [-.25, -.30, .82]], ["5", [.27, -.27, .91]], ["9", [-.34, -.01, 1.12]],
    ["11", [.32, -.01, 1.18]], ["13", [-.02, .13, 1.54]], ["19", [-.35, .27, .78]],
    ["27", [.25, .29, 1.03]]
  ]);
  const clamp = value => Math.min(1, Math.max(0, value));

  function mount(surface, initialAngles = { pitch: -.12, yaw: .24 }) {
    const photos = [...surface.querySelectorAll(".sphere-position")];
    const ring = surface.querySelector(".sphere-rings");
    const world = surface.closest(".exhibit-journey");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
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
    let formation = 1, opening;
    let targetPitch = pitch, targetYaw = yaw, radius = 0, frame = 0, drag, suppressClick = false;

    function draw() {
      frame = 0;
      const easing = motion.matches ? 1 : .22;
      pitch += (targetPitch - pitch) * easing;
      yaw += (targetYaw - yaw) * easing;
      const cosX = Math.cos(pitch), sinX = Math.sin(pitch);
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      points.forEach(([x, y, z], index) => {
        const side = x * cosY + z * sinY;
        const rotated = z * cosY - x * sinY;
        const height = y * cosX - rotated * sinX;
        const depth = y * sinX + rotated * cosX;
        const projection = 1 / (1 - depth * .19);
        const photo = photos[index];
        let sceneX = side * radius * projection;
        let sceneY = height * radius * projection;
        let scale = .92 * projection, opacity = .60 + (depth + 1) * .20;
        let roll = 0;
        let order = Math.round((depth + 1) * 100 + 1);
        if (formation < 1 && opening) {
          const cover = openingPhotos.get(photo.dataset.event);
          const stagger = ((index * 11) % 19) / 19;
          const start = cover ? stagger * .13 : .11 + stagger * .46;
          const t = clamp((formation - start) / (.91 + stagger * .09 - start));
          const ease = t * t * (3 - 2 * t);
          const direction = index % 2 ? 1 : -1;
          const originX = cover ? opening.x + cover[0] * opening.width
            : opening.x * .4 + direction * radius * (opening.compact ? 1.25 : 1.85);
          const originY = cover ? opening.y + cover[1] * opening.height : (stagger - .46) * radius * 2.5;
          const arc = Math.sin(Math.PI * ease);
          sceneX = originX + (sceneX - originX) * ease + arc * direction * radius * .15;
          sceneY = originY + (sceneY - originY) * ease - arc * radius * (cover ? .26 : .42);
          const originScale = cover ? cover[2] * (opening.compact ? .77 : 1.08) : .52;
          scale = originScale + (scale - originScale) * ease + arc * .12;
          opacity = cover ? 1 - (1 - opacity) * ease : opacity * clamp(t * 2.2);
          roll = direction * ((cover ? 4 : 42) * (1 - ease) + 18 * arc);
          if (cover) order += Math.round((1 - ease) * 210);
        }
        photo.style.transform = `translate3d(${sceneX}px,${sceneY}px,0) translate(-50%,-50%) rotate(${roll}deg) scale(${scale})`;
        photo.style.zIndex = String(order);
        photo.style.setProperty("--depth", opacity.toFixed(2));
        photo.style.setProperty("--photo-turn", `${side * 8}deg`);
        const tipSide = side < -.35 ? "left" : side > .35 ? "right" : "middle";
        if (photo.dataset.tipSide !== tipSide) photo.dataset.tipSide = tipSide;
      });
      ring.style.setProperty("--bearing", `${-22 + Math.sin(yaw) * 24}deg`);
      if (Math.abs(targetPitch - pitch) + Math.abs(targetYaw - yaw) > .001) schedule();
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw);
    }

    function turn(x, y) {
      targetYaw += x;
      targetPitch += y;
      schedule();
    }

    const resize = new ResizeObserver(() => {
      const { width, height } = surface.getBoundingClientRect();
      radius = Math.min(width * .35, height * .39);
      schedule();
    });
    resize.observe(surface);

    listen(surface, "wheel", event => {
      if (surface.inert || event.ctrlKey || event.metaKey || !event.cancelable) return;
      const bounds = surface.getBoundingClientRect();
      const x = event.clientX - bounds.left - bounds.width / 2;
      const y = event.clientY - bounds.top - bounds.height / 2;
      // Nearby margins still scroll the page, even while the stage is fixed.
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
      suppressClick = false;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    });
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
      entrance(progress, geometry) {
        formation = progress;
        opening = geometry;
        schedule();
      },
      angles: () => ({ pitch: targetPitch, yaw: targetYaw }),
      destroy() { events.abort(); resize.disconnect(); cancelAnimationFrame(frame); }
    };
  }

  window.JRF_PHOTO_SPHERE = { mount };
})();
