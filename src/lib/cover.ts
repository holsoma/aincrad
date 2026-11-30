import { sitePath } from "./site-path";
import { gsap } from "gsap";
import {
  plates,
  floorLink,
  portraitMedia,
  landscapeMedia,
} from "../data/plates";

const arrival = document.querySelector<HTMLElement>(".arrival")!;
const stage = arrival.querySelector<HTMLElement>(".scene")!;
const pan = stage.querySelector<HTMLElement>(".scene-pan")!;
const foreground = stage.querySelector<SVGElement>(".scene-foreground")!;
const copy = stage.querySelector<HTMLElement>(".scene-copy")!;
const entrance = stage.querySelector<HTMLAnchorElement>("[data-enter]")!;
const choices = [
  ...arrival.querySelectorAll<HTMLAnchorElement>("[data-location]"),
];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const wide = matchMedia(landscapeMedia);
let current = 0;
let revision = 0;
let sceneImage = pan.querySelector<HTMLPictureElement>("picture")!;

function updateMatte() {
  const art = foreground.querySelector("[data-matte-art]")!;
  if (wide.matches) art.setAttribute("href", sitePath("/art/dusk-exterior.webp"));
  else art.removeAttribute("href");
}
updateMatte();
wide.addEventListener("change", updateMatte);

function makePicture(index: number) {
  const scene = plates[index];
  const picture = document.createElement("picture");
  picture.className = "scene-image";
  const source = document.createElement("source");
  source.media = portraitMedia;
  source.srcset = sitePath(`/art/${scene.file}-small.webp`);
  const image = new Image();
  image.alt = scene.alt;
  image.decoding = "async";
  picture.append(source, image);
  image.src = sitePath(`/art/${scene.file}.webp`);
  return { picture, image };
}

async function show(index: number, remember: boolean) {
  const request = ++revision;
  if (index === current) return;
  const place = plates[index];
  const { picture, image } = makePicture(index);
  // Attach the picture before decoding so the browser chooses its phone source.
  picture.style.opacity = "0";
  pan.append(picture);
  try {
    await image.decode();
  } catch {
    picture.remove();
    if (request === revision)
      arrival.querySelector("[data-announcement]")!.textContent =
        "This view could not be loaded. Please try again.";
    return;
  }
  if (request !== revision) {
    picture.remove();
    return;
  }
  const previous = sceneImage;
  current = index;
  sceneImage = picture;
  arrival.dataset.place = place.id;
  copy.querySelector("[data-title]")!.textContent = place.title;
  copy.querySelector("[data-place-title]")!.textContent =
    index === 0 ? "" : place.title;
  copy.querySelector("[data-action]")!.textContent = place.action;
  entrance.href = floorLink(place.floor);
  choices.forEach((link, i) => {
    link.toggleAttribute("data-active", i === index);
    if (i === index) link.dataset.active = "true";
    link.setAttribute("aria-pressed", String(i === index));
  });
  if (remember)
    history.pushState(
      null,
      "",
      index === 0 ? location.pathname : "#" + place.id,
    );
  arrival.querySelector("[data-announcement]")!.textContent = place.name;
  const finish = () => previous.remove();
  if (reduced.matches) {
    picture.style.opacity = "1";
    finish();
    return;
  }
  gsap.to(picture, {
    opacity: 1,
    duration: 0.7,
    ease: "sine.inOut",
    onComplete: finish,
  });
  gsap.fromTo(
    copy,
    { opacity: 0.4, y: 8 },
    {
      opacity: 1,
      y: 0,
      duration: 0.52,
      ease: "power2.out",
      overwrite: true,
      clearProps: "transform,opacity",
    },
  );
}
choices.forEach((choice, index) => {
  choice.setAttribute("role", "button");
  choice.setAttribute("aria-pressed", String(index === 0));
  choice.addEventListener("click", (event) => {
    if (
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    void show(index, true);
  });
  choice.addEventListener("keydown", (event) => {
    const step =
      event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (step) {
      event.preventDefault();
      const next = (index + step + choices.length) % choices.length;
      choices[next].focus();
      void show(next, true);
    } else if (event.key === " ") {
      event.preventDefault();
      void show(index, true);
    }
  });
});
function restoreLocation() {
  const at = plates.findIndex((p) => "#" + p.id === location.hash);
  void show(Math.max(0, at), false);
}
window.addEventListener("popstate", restoreLocation);
restoreLocation();

const shiftX = gsap.quickSetter([pan, foreground], "x", "px");
const shiftY = gsap.quickSetter([pan, foreground], "y", "px");
let aimX = 0,
  aimY = 0,
  x = 0,
  y = 0;
stage.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse") return;
  const rect = stage.getBoundingClientRect();
  aimX = (0.5 - (event.clientX - rect.left) / rect.width) * 8;
  aimY = (0.5 - (event.clientY - rect.top) / rect.height) * 4;
});
stage.addEventListener("pointerleave", () => {
  aimX = 0;
  aimY = 0;
});
function project(time: number, delta: number) {
  const step = 1 - Math.exp(-Math.min(delta, 64) / 210);
  x += (aimX + Math.sin(time * 0.13) * 1.6 - x) * step;
  y += (aimY + Math.sin(time * 0.1) * 0.7 - y) * step;
  shiftX(x);
  shiftY(y);
}
function setMotion() {
  gsap.ticker.remove(project);
  if (
    !reduced.matches &&
    !document.hidden &&
    !document.querySelector("dialog[open]")
  )
    gsap.ticker.add(project);
  else {
    shiftX(0);
    shiftY(0);
  }
}
document.addEventListener("visibilitychange", setMotion);
document.addEventListener("aincrad:menu", setMotion);
reduced.addEventListener("change", setMotion);
setMotion();

// Enter from the angle already on screen, then hand over to the model.
let approach: gsap.core.Timeline | undefined;
const layers = [
  stage.querySelector(".scene-window"),
  stage.querySelector(".foreground-window"),
];
entrance.addEventListener("click", (event) => {
  if (
    reduced.matches ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  event.preventDefault();
  if (approach) return;
  const href = entrance.href;
  const origin =
    current === 0 ? "65% 43%" : current === 1 ? "78% 58%" : "71% 55%";
  approach = gsap.timeline({ onComplete: () => location.assign(href) });
  approach.to(
    layers,
    {
      scale: 1.075,
      transformOrigin: origin,
      duration: 0.48,
      ease: "power2.in",
    },
    0,
  );
  approach.to(copy, { opacity: 0, y: 5, duration: 0.25 }, 0);
  approach.call(() => document.body.classList.add("leaving"), [], 0.32);
});
window.addEventListener("pageshow", (event) => {
  if (!event.persisted || !approach) return;
  approach.kill();
  approach = undefined;
  gsap.set([...layers, copy], {
    clearProps: "transform,transformOrigin,opacity",
  });
});
