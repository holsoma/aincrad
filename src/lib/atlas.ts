import { sitePath } from "./site-path";
import { floors, floorURL, type FloorRecord } from "../data/site";
import type { AincradViewer } from "./viewer";
import type { RaidChamber, WalkDirection } from "./raid-chamber";
import { bringSceneIntoView } from "./reading-scroll";

const atlas = document.querySelector<HTMLElement>(".atlas")!;
const mount = atlas.querySelector<HTMLElement>(".model-mount")!;
const poster = mount.querySelector<HTMLImageElement>(".model-poster")!;
const exteriorAlt = poster.alt;
const display = atlas.querySelector<HTMLElement>(".scene-display")!;
const artCredit = atlas.querySelector<HTMLElement>(".art-credit")!;
const studio = atlas.querySelector<HTMLElement>(".studio")!;
const chamberMount = studio.querySelector<HTMLElement>(".chamber-mount")!;
const chamberTools = studio.querySelector<HTMLElement>("[data-chamber-tools]")!;
const expand = studio.querySelector<HTMLButtonElement>(
  "[data-chamber-expand]",
)!;
const reducedEntry = atlas.querySelector<HTMLButtonElement>(
  "[data-enter-reduced]",
)!;
const recordWrap = atlas.querySelector<HTMLElement>(".record-wrap")!;
const records = [...recordWrap.querySelectorAll<HTMLElement>("[data-record]")];
const links = [...atlas.querySelectorAll<HTMLAnchorElement>("[data-floor]")];
const perspectives = [
  ...atlas.querySelectorAll<HTMLAnchorElement>("[data-perspective]"),
];
const select = atlas.querySelector<HTMLSelectElement>("[data-floor-select]")!;
const steps = [...atlas.querySelectorAll<HTMLButtonElement>("[data-step]")];
const surface = atlas.querySelector<HTMLButtonElement>("[data-surface]")!;
const surfaceText = surface.querySelector<HTMLElement>("[data-surface-text]")!;
const footer = atlas.querySelector<HTMLElement>(".studio-foot")!;
const toolbar = footer.querySelector<HTMLElement>(".model-tools")!;
const hint = footer.querySelector<HTMLElement>("[data-view-hint]")!;
const rotating = footer.querySelector<HTMLButtonElement>("[data-rotate]")!;
const cutawayButton =
  footer.querySelector<HTMLButtonElement>("[data-cutaway]")!;
const status = atlas.querySelector<HTMLElement>("[data-scene-status]")!;
const motion = matchMedia("(prefers-reduced-motion: reduce)");

const floorIndex = [0, ...floors.map((floor) => floor.number)];
function selection(number: number, asuna = false, model = false) {
  const floor = floors.find((entry) => entry.number === number);
  return {
    floor,
    number: floor?.number ?? 0,
    asuna: Boolean(floor?.asuna && asuna),
    model: !floor || model,
  };
}
type Selection = ReturnType<typeof selection>;
function readSelection() {
  const query = new URL(location.href).searchParams;
  return selection(
    Number(query.get("floor")),
    query.get("perspective") === "asuna",
    query.get("view") === "model",
  );
}

let current = readSelection();
let revision = 0;
let cutaway = false;
let viewer: AincradViewer | undefined;
let viewerModule: Promise<typeof import("./viewer")> | undefined;
let viewerState = "idle";
let activePicture: HTMLPictureElement | undefined;
let pendingPicture: HTMLPictureElement | undefined;
let dissolve: Animation | undefined;
let chamber: RaidChamber | undefined;
let chamberFloor: number | undefined;
let chamberAsuna = false;
const unavailableFloors = new Set<number>();
let reducedEntryChosen = false;

function isBossChamber(state: Selection) {
  return !state.model && hasChamber(state);
}
function hasChamber(state: Selection) {
  return state.number === 5 || (state.number === 1 && !state.asuna);
}

function syncRecord() {
  const key = !current.number && cutaway ? "section" : String(current.number);
  const version = current.asuna ? "asuna" : "story";
  for (const article of records) {
    article.hidden = article.dataset.record !== key;
    if (article.hidden) {
      article.querySelector("details")?.removeAttribute("open");
      continue;
    }
    for (const text of article.querySelectorAll<HTMLElement>(
      "[data-version]",
    )) {
      text.hidden = text.dataset.version !== version;
    }
    for (const link of article.querySelectorAll<HTMLAnchorElement>(
      "[data-perspective]",
    )) {
      if (link.dataset.perspective === version)
        link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    const line = article.querySelector<HTMLElement>("[data-section-key]");
    if (line) line.hidden = !current.model || !cutaway;
  }
}

function syncSelection() {
  atlas.dataset.floorNumber = String(current.number);
  for (const link of links) {
    if (Number(link.dataset.floor) === current.number)
      link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
  select.value = String(current.number);
  const index = floorIndex.indexOf(current.number);
  for (const button of steps) {
    button.disabled =
      floorIndex[index + Number(button.dataset.step)] === undefined;
  }
  surface.hidden = !current.floor;
  surfaceText.textContent = current.model
    ? hasChamber(current)
      ? "Enter chamber"
      : "Enter scene"
    : "Locate on castle";
  syncRecord();
}

function updateModelTools() {
  const interactive = viewerState === "ready";
  toolbar.hidden = !interactive;
  hint.textContent = interactive
    ? "Drag to rotate"
    : viewerState === "idle"
      ? "Exterior view"
      : "Still view";
  if (atlas.dataset.mode !== "model" || interactive) return;
  const number = current.model ? current.number : 0;
  const path = number
    ? sitePath(`/art/model-${number}.webp`)
    : sitePath("/art/model.webp");
  if (poster.getAttribute("src") !== path) poster.src = path;
  poster.alt = number
    ? "A gold ring marks floor " + number + " on the exterior of Aincrad."
    : exteriorAlt;
}

function showSurface(mode: "model" | "scene" | "chamber", entering = false) {
  const model = mode === "model";
  const inside = mode === "chamber";
  const leavingChamber = atlas.dataset.mode === "chamber" && !inside;
  if (!inside) {
    chamber?.stop();
    if (document.fullscreenElement === studio)
      void document.exitFullscreen().catch(() => {});
  }
  atlas.dataset.mode = mode;
  if (leavingChamber)
    document.dispatchEvent(
      new CustomEvent("aincrad:threshold", {
        detail: { inside: false, opening: false },
      }),
    );
  atlas.toggleAttribute("data-entering", entering);
  mount.inert = !model || entering;
  mount.setAttribute("aria-hidden", String(!model || entering));
  footer.hidden = !model || entering;
  footer.inert = footer.hidden;
  display.setAttribute("aria-hidden", String(mode !== "scene"));
  chamberMount.inert = !inside || entering;
  chamberMount.setAttribute("aria-hidden", String(!inside || entering));
  chamberTools.hidden = !inside || entering;
  reducedEntry.hidden = !(
    mode === "scene" &&
    !entering &&
    isBossChamber(current) &&
    motion.matches &&
    !unavailableFloors.has(current.number)
  );
  studio.setAttribute("aria-busy", String(entering));
  viewer?.setPresented(model);
  updateModelTools();
}

async function getViewer(token: number) {
  if (motion.matches) {
    viewerState = "reduced-motion";
    updateModelTools();
    return;
  }
  if (viewer) return viewer;
  try {
    const { mountViewer } = await (viewerModule ??= import("./viewer"));
    if (token !== revision || atlas.dataset.mode !== "model" || motion.matches)
      return;
    viewer ??= mountViewer(mount);
    return viewer;
  } catch {
    viewerModule = undefined;
    if (token !== revision) return;
    viewerState = "unavailable";
    updateModelTools();
  }
}

async function showModel(state: Selection, token: number, emerging: boolean) {
  showSurface("model");
  const model = await getViewer(token);
  if (token !== revision || !model) return;
  if (emerging) model.returnFromChamber(state.number);
  else if (state.number) model.setFloor(state.number);
  else model.reset();
}

function loadPicture(scene: FloorRecord["scene"]) {
  const picture = document.createElement("picture");
  const small = document.createElement("source");
  const img = document.createElement("img");
  small.media = "(max-width: 760px)";
  small.srcset = scene.art + "-small.webp";
  img.alt = scene.alt;
  img.decoding = "async";
  picture.dataset.art = scene.art;
  picture.style.opacity = "0";
  picture.setAttribute("aria-hidden", "true");
  picture.append(small, img);
  display.append(picture);
  pendingPicture = picture;
  const loaded = new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Scene image unavailable"));
  });
  img.src = scene.art + ".webp";
  const ready = loaded.then(async () => {
    if (img.decode) await img.decode();
  });
  return { picture, ready };
}

function revealPicture(picture: HTMLPictureElement, animate: boolean) {
  const previous = activePicture;
  activePicture = picture;
  pendingPicture = undefined;
  picture.style.opacity = "1";
  picture.removeAttribute("aria-hidden");
  if (previous === picture) return;
  previous?.setAttribute("aria-hidden", "true");
  if (animate && !motion.matches && picture.animate) {
    const animation = picture.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 430,
      easing: "ease-out",
    });
    dissolve = animation;
    void animation.finished.catch(() => {}).then(() => previous?.remove());
  } else previous?.remove();
}

async function flyToFloor(number: number, token: number, throughShell = false) {
  const model = await getViewer(token);
  if (token === revision && model?.available && !motion.matches)
    await model.flyToFloor(number, throughShell);
}

async function prepareChamber(state: Selection, token: number) {
  if (chamber && chamberFloor === state.number && chamberAsuna === state.asuna)
    return chamber;
  const [{ mountRaidChamber }, createRoom] = await Promise.all([
    import("./raid-chamber"),
    state.number === 5
      ? import("./fuscus-room").then((module) => module.createFuscusRoom)
      : import("./illfang-room").then((module) => module.createIllfangRoom),
  ]);
  if (token !== revision) return;
  chamber?.destroy();
  chamberFloor = state.number;
  chamberAsuna = state.asuna;
  chamber =
    mountRaidChamber(
      chamberMount,
      createRoom,
      state.asuna,
      (message) => {
        status.textContent = message;
      },
      () => {
        unavailableFloors.add(state.number);
        if (isBossChamber(current) && current.number === state.number)
          navigate(current, "replace");
      },
      () => {
        if (isBossChamber(current)) {
          navigate(selection(current.number, current.asuna, true), "push");
          surface.focus({ preventScroll: true });
        }
      },
    ) ?? undefined;
  return chamber;
}

async function showChamber(
  state: Selection,
  token: number,
  fly: boolean,
  animate: boolean,
) {
  const selectionFocus = document.activeElement;
  const sameRoom =
    atlas.dataset.mode === "chamber" && chamberFloor === state.number;
  showSurface(
    sameRoom
      ? "chamber"
      : fly || atlas.dataset.mode === "model"
        ? "model"
        : "scene",
    true,
  );
  const roomName =
    state.number === 5 ? "Fuscus’s chamber" : "Illfang’s chamber";
  status.textContent = "Entering " + roomName + ".";
  try {
    const [room] = await Promise.all([
      prepareChamber(state, token),
      fly ? flyToFloor(state.number, token, true) : Promise.resolve(),
    ]);
    if (token !== revision) return;
    if (!room) throw new Error("3D chamber unavailable");
    showSurface("chamber", true);
    const opening = animate && !motion.matches && !sameRoom;
    document.dispatchEvent(
      new CustomEvent("aincrad:threshold", {
        detail: { inside: true, opening },
      }),
    );
    await room.enter(opening);
    if (token !== revision) return;
    showSurface("chamber");
    const canvas = chamberMount.querySelector("canvas");
    canvas?.setAttribute("aria-describedby", "chamber-hint");
    if (
      (document.activeElement === selectionFocus ||
        (selectionFocus === reducedEntry &&
          document.activeElement === document.body)) &&
      (selectionFocus === document.body || atlas.contains(selectionFocus))
    ) {
      canvas?.focus({ preventScroll: true });
    }
    status.textContent =
      "Inside " +
      roomName +
      ". Walk with the arrow keys or WASD. Drag to look or use Q and E to turn.";
  } catch {
    if (token !== revision) return;
    unavailableFloors.add(state.number);
    chamber?.destroy();
    chamber = undefined;
    await showScene(state, token, false, false);
  }
}

async function showScene(
  state: Selection,
  token: number,
  fly: boolean,
  animate: boolean,
) {
  const floor = state.floor!;
  const scene = state.asuna ? floor.asuna! : floor.scene;
  if (fly) showSurface("model", true);
  else showSurface("scene");
  const { picture, ready } =
    activePicture?.dataset.art === scene.art
      ? { picture: activePicture, ready: Promise.resolve() }
      : loadPicture(scene);
  try {
    await Promise.all([
      ready,
      fly ? flyToFloor(floor.number, token) : Promise.resolve(),
    ]);
    if (token !== revision) return;
    showSurface("scene");
    artCredit.textContent = isBossChamber(state)
      ? "3D reconstruction"
      : "Original illustration";
    revealPicture(picture, animate);
    if (isBossChamber(state) && unavailableFloors.has(state.number)) {
      status.classList.remove("sr-only");
      status.textContent = "3D is unavailable. Showing a still of the chamber.";
    } else
      status.textContent = "Floor " + floor.number + ". " + scene.title + ".";
  } catch {
    if (token !== revision) return;
    navigate(selection(floor.number, state.asuna, true), "replace");
    status.classList.remove("sr-only");
    status.textContent =
      "The floor image could not be loaded. Showing its position on the castle.";
  }
}

type Change = "start" | "push" | "pop" | "replace";
function navigate(next: Selection, change: Change) {
  const url = floorURL(next.number, next.asuna, next.model);
  if (change === "push" && url !== location.pathname + location.search)
    history.pushState(null, "", url);
  if (change === "replace") history.replaceState(null, "", url);
  const animate = change === "push" && !motion.matches;
  const fly =
    animate &&
    !next.model &&
    viewerState !== "unavailable" &&
    (atlas.dataset.mode === "model" || next.number !== current.number);
  const token = ++revision;
  pendingPicture?.remove();
  pendingPicture = undefined;
  dissolve?.cancel();
  dissolve = undefined;
  if (next.number !== current.number) reducedEntryChosen = false;
  current = next;
  status.classList.add("sr-only");
  status.textContent = "";
  syncSelection();
  if (change === "push" && next.floor) bringSceneIntoView(studio);
  if (next.model)
    void showModel(
      next,
      token,
      animate &&
        next.number === chamberFloor &&
        atlas.dataset.mode === "chamber",
    );
  else if (
    isBossChamber(next) &&
    !unavailableFloors.has(next.number) &&
    (!motion.matches || reducedEntryChosen)
  )
    void showChamber(
      next,
      token,
      fly,
      animate || (change === "start" && !motion.matches),
    );
  else void showScene(next, token, fly, animate);
}

function modified(event: MouseEvent) {
  return (
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0
  );
}
for (const link of links) {
  link.addEventListener("click", (event) => {
    if (modified(event)) return;
    event.preventDefault();
    navigate(selection(Number(link.dataset.floor)), "push");
  });
}
for (const link of perspectives) {
  link.addEventListener("click", (event) => {
    if (modified(event)) return;
    event.preventDefault();
    navigate(
      selection(current.number, link.dataset.perspective === "asuna"),
      "push",
    );
  });
}
select.addEventListener("change", () =>
  navigate(selection(Number(select.value)), "push"),
);
for (const step of steps) {
  step.addEventListener("click", () => {
    const number =
      floorIndex[
        floorIndex.indexOf(current.number) + Number(step.dataset.step)
      ];
    if (number !== undefined) navigate(selection(number), "push");
  });
}
surface.addEventListener("click", () => {
  navigate(selection(current.number, current.asuna, !current.model), "push");
});
window.addEventListener("popstate", () => navigate(readSelection(), "pop"));
motion.addEventListener("change", () => {
  reducedEntryChosen = false;
  if (current.model || isBossChamber(current) || motion.matches)
    navigate(current, "pop");
});

reducedEntry.addEventListener("click", () => {
  reducedEntryChosen = true;
  navigate(current, "pop");
});
for (const button of chamberTools.querySelectorAll<HTMLButtonElement>(
  "[data-walk]",
)) {
  const direction = button.dataset.walk as WalkDirection;
  button.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    chamberMount.querySelector("canvas")?.focus({ preventScroll: true });
    button.setPointerCapture(event.pointerId);
    chamber?.move(direction, true);
  });
  const release = () => chamber?.move(direction, false);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
  button.addEventListener("click", (event) => {
    if (event.detail === 0) {
      chamber?.move(direction, true);
      release();
    }
  });
}
for (const button of chamberTools.querySelectorAll<HTMLButtonElement>(
  "[data-turn]",
)) {
  button.addEventListener("click", () =>
    chamber?.turn(button.dataset.turn === "1" ? 1 : -1),
  );
}
chamberTools
  .querySelector("[data-chamber-reset]")!
  .addEventListener("click", () => chamber?.reset());
expand.hidden = !document.fullscreenEnabled;
expand.addEventListener("click", () => {
  const change =
    document.fullscreenElement === studio
      ? document.exitFullscreen()
      : studio.requestFullscreen();
  void change.catch(() => {
    expand.hidden = true;
  });
});
document.addEventListener("fullscreenchange", () => {
  const expanded = document.fullscreenElement === studio;
  const label = expanded ? "Exit full screen" : "Expand chamber";
  expand.setAttribute("aria-pressed", String(expanded));
  expand.setAttribute("aria-label", label);
  expand.title = label;
});
window.addEventListener("pagehide", () => {
  ++revision;
  chamber?.destroy();
  chamber = undefined;
  viewer?.destroy();
  viewer = undefined;
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted) navigate(readSelection(), "pop");
});

mount.addEventListener("aincrad:viewer-state", (event) => {
  viewerState = (event as CustomEvent).detail.state;
  updateModelTools();
});
mount.addEventListener("aincrad:floor-change", (event) => {
  const number = (event as CustomEvent).detail.floor ?? 0;
  if (current.model && current.number !== number)
    navigate(selection(number, false, true), "push");
});
mount.addEventListener("aincrad:cutaway", (event) => {
  cutaway = (event as CustomEvent).detail.enabled;
  cutawayButton.setAttribute("aria-pressed", String(cutaway));
  syncRecord();
});
cutawayButton.addEventListener("click", () => viewer?.setCutaway(!cutaway));
for (const button of footer.querySelectorAll<HTMLButtonElement>(
  "[data-zoom]",
)) {
  button.addEventListener("click", () =>
    viewer?.zoom(button.dataset.zoom === "1" ? 1 : -1),
  );
}
footer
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
rotating.addEventListener("click", () =>
  viewer?.setRotating(rotating.getAttribute("aria-pressed") !== "true"),
);

recordWrap.classList.add("enhanced");
atlas.classList.add("enhanced");
navigate(current, "start");
