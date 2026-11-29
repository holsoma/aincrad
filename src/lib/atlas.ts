import type { AincradViewer } from "./viewer";
const mount = document.querySelector<HTMLElement>(".model-mount")!;
const poster = mount.querySelector<HTMLImageElement>(".model-poster")!;
const exteriorAlt = poster.alt;
const records = [...document.querySelectorAll<HTMLElement>("[data-record]")];
const links = [...document.querySelectorAll<HTMLAnchorElement>("[data-floor]")];
const toolbar = document.querySelector<HTMLElement>(".model-tools")!;
const hint = document.querySelector<HTMLElement>("[data-view-hint]")!;
const rotating = document.querySelector<HTMLButtonElement>("[data-rotate]")!;
const cutawayButton =
  document.querySelector<HTMLButtonElement>("[data-cutaway]")!;
let viewer: AincradViewer | undefined;
let selected = 0;
let stillView = false;
let cutaway = false;
function updatePoster() {
  if (!stillView) return;
  const path = selected
    ? "/art/model-" + selected + ".webp"
    : "/art/model.webp";
  if (poster.getAttribute("src") !== path) poster.src = path;
  poster.alt = selected
    ? "A gold ring marks floor " + selected + " on the exterior of Aincrad."
    : exteriorAlt;
}
function readFloor() {
  const number = Number(new URL(location.href).searchParams.get("floor"));
  return links.some((link) => Number(link.dataset.floor) === number)
    ? number
    : 0;
}
function render(floor: number) {
  selected = floor;
  updatePoster();
  links.forEach((link) => {
    if (Number(link.dataset.floor) === floor)
      link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
  const recordKey = !floor && cutaway ? "section" : String(floor);
  records.forEach((record) => {
    record.hidden = record.dataset.record !== recordKey;
    const sectionKey = record.querySelector<HTMLElement>("[data-section-key]");
    if (sectionKey) sectionKey.hidden = !cutaway;
    if (record.hidden) record.querySelector("details")?.removeAttribute("open");
  });
  const mode = cutaway ? "Cutaway" : "Exterior";
  document.querySelector("[data-studio-label]")!.textContent = floor
    ? "Floor " + String(floor).padStart(2, "0") + (cutaway ? " · cutaway" : "")
    : mode + " study";
}
function move(floor: number, push: boolean) {
  if (push && floor !== readFloor())
    history.pushState(null, "", floor ? "?floor=" + floor : "/atlas/");
  render(floor);
  if (floor) viewer?.setFloor(floor);
  else viewer?.reset();
}
links.forEach((link) =>
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    move(Number(link.dataset.floor), true);
  }),
);
window.addEventListener("popstate", () => move(readFloor(), false));
document.querySelector(".record-wrap")!.classList.add("enhanced");
render(readFloor());
function updateState(state: string) {
  stillView = state !== "ready";
  updatePoster();
  toolbar.hidden = state !== "ready";
  hint.textContent =
    state === "ready"
      ? "Drag to orbit"
      : state === "reduced-motion"
        ? "Still view · reduced motion"
        : "Still view";
}
mount.addEventListener("aincrad:viewer-state", (event) =>
  updateState((event as CustomEvent).detail.state),
);
mount.addEventListener("aincrad:floor-change", (event) => {
  const floor = (event as CustomEvent).detail.floor || 0;
  if (selected !== floor) {
    render(floor);
    history.pushState(null, "", floor ? "?floor=" + floor : "/atlas/");
  }
});
mount.addEventListener("aincrad:cutaway", (event) => {
  cutaway = (event as CustomEvent).detail.enabled;
  cutawayButton.setAttribute("aria-pressed", String(cutaway));
  render(selected);
});
cutawayButton.addEventListener("click", () => viewer?.setCutaway(!cutaway));
document
  .querySelectorAll<HTMLButtonElement>("[data-zoom]")
  .forEach((button) =>
    button.addEventListener("click", () =>
      viewer?.zoom(button.dataset.zoom === "1" ? 1 : -1),
    ),
  );
document
  .querySelector("[data-reset]")!
  .addEventListener("click", () => viewer?.reset());
function showRotation(enabled: boolean) {
  const label = enabled ? "Pause rotation" : "Resume rotation";
  rotating.setAttribute("aria-pressed", String(enabled));
  rotating.setAttribute("aria-label", label);
  rotating.title = label;
}
showRotation(!matchMedia("(pointer: coarse)").matches);
mount.addEventListener("aincrad:rotation", (event) =>
  showRotation((event as CustomEvent).detail.enabled),
);
rotating.addEventListener("click", () => {
  const enabled = rotating.getAttribute("aria-pressed") !== "true";
  viewer?.setRotating(enabled);
  showRotation(enabled);
});
const motion = matchMedia("(prefers-reduced-motion: reduce)");
let pending = false;
async function start() {
  if (viewer || pending) return;
  if (motion.matches) {
    updateState("reduced-motion");
    return;
  }
  pending = true;
  try {
    const { mountViewer } = await import("./viewer");
    viewer = mountViewer(mount);
    if (selected) viewer.setFloor(selected);
  } catch {
    updateState("unavailable");
  } finally {
    pending = false;
  }
}
motion.addEventListener("change", () => void start());
void start();
