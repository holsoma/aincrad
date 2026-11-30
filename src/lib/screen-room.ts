export {};

const room = document.querySelector<HTMLDialogElement>(".screen-room")!;
const media = room.querySelector<HTMLElement>(".screen-media")!;
const title = room.querySelector<HTMLElement>("#screen-title")!;
const caption = room.querySelector<HTMLElement>("[data-media-caption]")!;
const source = room.querySelector<HTMLAnchorElement>("[data-media-source]")!;
const close = room.querySelector<HTMLButtonElement>("[data-screen-close]")!;

document
  .querySelectorAll<HTMLAnchorElement>("[data-video], [data-still]")
  .forEach((link) => {
    link.addEventListener("click", (event) => {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey ||
        event.ctrlKey ||
        typeof room.showModal !== "function"
      )
        return;
      event.preventDefault();
      title.textContent = link.dataset.mediaTitle ?? "";
      source.href = link.href;
      media.replaceChildren();
      if (link.dataset.video) {
        room.dataset.mediaKind = "video";
        const player = document.createElement("iframe");
        const embed = new URL(
          "https://www.youtube-nocookie.com/embed/" + link.dataset.video,
        );
        if (link.dataset.videoStart)
          embed.searchParams.set("start", link.dataset.videoStart);
        player.src = embed.href;
        player.title = title.textContent + " · " + link.textContent?.trim();
        player.allow = "encrypted-media; fullscreen; picture-in-picture";
        player.allowFullscreen = true;
        player.referrerPolicy = "strict-origin-when-cross-origin";
        media.append(player);
        caption.textContent =
          "Official film footage. Playback is provided by YouTube.";
      } else {
        room.dataset.mediaKind = "still";
        const frame = new Image();
        frame.alt = link.dataset.stillAlt ?? "Official anime still.";
        caption.textContent = frame.alt;
        frame.addEventListener(
          "load",
          () => {
            if (frame.isConnected && frame.naturalWidth < 480)
              room.dataset.mediaKind = "small-still";
          },
          { once: true },
        );
        frame.addEventListener(
          "error",
          () => {
            if (frame.isConnected)
              caption.textContent =
                "The image could not be loaded. Open the publisher’s page below.";
          },
          { once: true },
        );
        media.append(frame);
        frame.src = link.dataset.still!;
      }
      room.showModal();
      close.focus();
    });
  });
close.addEventListener("click", () => room.close());
room.addEventListener("click", (e) => {
  if (e.target === room) {
    const r = room.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      room.close();
  }
});
room.addEventListener("close", () => media.replaceChildren());
window.addEventListener("popstate", () => {
  if (room.open) room.close();
});
window.addEventListener("pagehide", () => {
  if (room.open) room.close();
  media.replaceChildren();
});
