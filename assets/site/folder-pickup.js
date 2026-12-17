export function playFolderPickup(folder, { source, image }, onFinish) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const icon = folder.querySelector("svg");
  const stamp = source.querySelector(".vote-btn__circle")?.getBoundingClientRect();
  if (!stamp?.width) return;
  const target = icon.getBoundingClientRect();
  const x = stamp.left + stamp.width / 2, y = stamp.top + stamp.height / 2;
  const endX = target.left + target.width / 2, endY = target.top + target.height / 2;
  if (!target.width || endX < 0 || endX > window.innerWidth ||
      endY < 0 || endY > window.innerHeight || getComputedStyle(folder).opacity === "0") return;

  const layer = document.createElement("div");
  const card = document.createElement("div");
  const dialog = source.closest("dialog[open]");
  // Keep the flight over the modal backdrop without interrupting the details or moving focus.
  if (!card.animate || (dialog && !layer.showPopover)) return;
  layer.className = "folder-pickup";
  layer.setAttribute("aria-hidden", "true");
  card.className = "folder-pickup-card";
  card.style.left = `${x}px`;
  card.style.top = `${y}px`;
  card.textContent = source.dataset.eventId;
  if (image) {
    const photo = document.createElement("img");
    photo.alt = "";
    photo.addEventListener("error", () => photo.remove(), { once: true });
    photo.src = image;
    card.append(photo);
  }
  layer.append(card);
  if (dialog) {
    layer.popover = "manual";
    dialog.append(layer);
    layer.showPopover();
    const landing = icon.cloneNode(true);
    landing.classList.add("folder-pickup-icon");
    landing.style.left = `${endX}px`;
    landing.style.top = `${endY}px`;
    layer.append(landing);
  } else {
    document.body.append(layer);
  }

  const dx = endX - x, dy = endY - y;
  const animation = card.animate([
    { offset: 0, transform: "scale(.68)", opacity: 0 },
    { offset: .25, transform: "translateY(-12px) scale(1)", opacity: 1, easing: "ease-in-out" },
    { offset: .86, transform: `translate(${dx}px, ${dy - 8}px) scale(.28)`, opacity: 1 },
    { offset: 1, transform: `translate(${dx}px, ${dy}px) scale(.16)`, opacity: 0 }
  ], { duration: 580 });

  animation.onfinish = () => {
    layer.remove();
    onFinish();
  };
  return () => {
    animation.onfinish = null;
    animation.cancel();
    layer.remove();
  };
}
