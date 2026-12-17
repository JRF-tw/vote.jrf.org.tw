const margin = 12;
const gap = 12;
const panelWidth = 344;

export function tourTarget(elements, maxHeight = Infinity) {
  const boxes = elements.filter(Boolean).map(element => element.getBoundingClientRect()).filter(box => box.width && box.height);
  if (!boxes.length) return null;
  const top = Math.min(...boxes.map(box => box.top)) - 4;
  return {
    top,
    left: Math.min(...boxes.map(box => box.left)) - 4,
    right: Math.max(...boxes.map(box => box.right)) + 4,
    bottom: Math.min(top + maxHeight, Math.max(...boxes.map(box => box.bottom)) + 4)
  };
}

export function chooseTourPhoto(photos) {
  const available = photos.filter(photo => !photo.parentElement.inert);
  const visible = available.filter(photo => {
    const box = photo.getBoundingClientRect();
    return box.width > 0 && box.left >= 4 && box.right <= innerWidth - 4 &&
      box.top >= 64 && box.bottom <= innerHeight - 12;
  });
  const candidates = visible.length ? visible : available;
  const depth = photo => Number(photo.parentElement.style.zIndex);
  const nearest = Math.max(...candidates.map(depth));
  const front = candidates.filter(photo => depth(photo) >= nearest - 22);
  return front.reduce((shortest, photo) =>
    photo.getAttribute("aria-label").length < shortest.getAttribute("aria-label").length ? photo : shortest,
  front[0]) ?? photos[0];
}

export function positionTour(panel, spotlight, target, preferBottom = false) {
  const viewport = window.visualViewport;
  const width = viewport?.width ?? document.documentElement.clientWidth;
  const height = viewport?.height ?? window.innerHeight;
  const viewportLeft = viewport?.offsetLeft ?? 0;
  const viewportTop = viewport?.offsetTop ?? 0;
  const left = viewportLeft + margin;
  const top = viewportTop + margin;
  const right = viewportLeft + width - margin;
  const bottom = viewportTop + height - margin;
  const box = target && {
    left: Math.max(left, target.left), top: Math.max(top, target.top),
    right: Math.min(right, target.right), bottom: Math.min(bottom, target.bottom)
  };
  const showHighlight = box && box.right > box.left && box.bottom > box.top;
  spotlight.hidden = !showHighlight;
  if (showHighlight) {
    spotlight.style.left = `${box.left}px`;
    spotlight.style.top = `${box.top}px`;
    spotlight.style.width = `${box.right - box.left}px`;
    spotlight.style.height = `${box.bottom - box.top}px`;
  }

  const room = (x, y, endX, endY) => ({ x, y, width: endX - x, height: endY - y });
  const full = room(left, top, right, bottom);
  const rooms = showHighlight ? [
    room(left, box.bottom + gap, right, bottom),
    room(left, top, right, box.top - gap),
    room(box.right + gap, top, right, bottom),
    room(left, top, box.left - gap, bottom)
  ].filter(space => space.width >= 150 && space.height >= 44) : [full];
  let chosen = rooms[0] ?? full;
  for (const space of rooms) {
    panel.style.width = `${Math.min(panelWidth, space.width)}px`;
    panel.style.maxHeight = "none";
    if (panel.offsetHeight <= space.height) {
      chosen = space;
      break;
    }
    if (space.width * space.height > chosen.width * chosen.height) chosen = space;
  }
  panel.style.width = `${Math.min(panelWidth, chosen.width)}px`;
  panel.style.maxHeight = `${chosen.height}px`;
  const centerX = showHighlight ? (box.left + box.right) / 2 : (left + right) / 2;
  const centerY = showHighlight ? (box.top + box.bottom) / 2 : preferBottom ? bottom : (top + bottom) / 2;
  const x = Math.max(chosen.x, Math.min(centerX - panel.offsetWidth / 2, chosen.x + chosen.width - panel.offsetWidth));
  const y = Math.max(chosen.y, Math.min(centerY - panel.offsetHeight / 2, chosen.y + chosen.height - panel.offsetHeight));
  panel.style.left = `${x}px`;
  panel.style.top = `${y}px`;
}
