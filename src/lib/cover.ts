import { gsap } from "gsap";
import Lenis from "lenis";
import { plates } from "../data/plates";

const cover = document.querySelector<HTMLElement>(".cover")!;
const image = cover.querySelector<HTMLImageElement>(".image-bed img")!;
const bed = cover.querySelector<HTMLElement>(".image-bed")!;
const copy = cover.querySelector<HTMLElement>(".cover-copy")!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let active = 0;
let switchId = 0;
const two = (number: number) => String(number).padStart(2, "0");
async function change(delta: number) {
  active = (active + delta + plates.length) % plates.length;
  const index = active;
  const id = ++switchId;
  const plate = plates[index];
  const next = new Image();
  const mobileSource = "/art/" + plate.file + "-small.webp";
  next.sizes = "100vw";
  next.srcset =
    "/art/" +
    plate.file +
    "-small.webp 720w, /art/" +
    plate.file +
    ".webp 1672w";
  if (matchMedia("(max-width: 760px)").matches) next.srcset = mobileSource;
  next.src = "/art/" + plate.file + ".webp";
  try {
    await next.decode();
  } catch {
    /* Browser can still render the image using src. */
  }
  if (id !== switchId) return;
  gsap.killTweensOf([bed, copy]);
  cover.querySelector("picture source")!.setAttribute("srcset", mobileSource);
  image.srcset = mobileSource + " 720w, /art/" + plate.file + ".webp 1672w";
  image.alt = plate.alt;
  image.src = next.src;
  cover.dataset.plate = String(index);
  cover.querySelector("[data-cover-title]")!.textContent = plate.title;
  cover.querySelector("[data-cover-ja]")!.textContent = plate.japanese;
  cover.querySelector("[data-cover-desc]")!.textContent = plate.description;
  cover.querySelector("[data-plate-number]")!.textContent = two(index + 1);
  cover.querySelector("[data-plate-count]")!.textContent = two(index + 1);
  cover.querySelector("[data-plate-name]")!.textContent = plate.name;
  cover.querySelector("[data-announcement]")!.textContent =
    "Scene " + (index + 1) + " of 3. " + plate.name;
  const cta = cover.querySelector<HTMLAnchorElement>("[data-cover-cta]")!;
  cta.href = plate.floor ? "/atlas/?floor=" + plate.floor : "/atlas/";
  cta.querySelector("span")!.textContent = plate.floor
    ? "Explore floor " + two(plate.floor)
    : "Explore in 3D";
  cover
    .querySelectorAll(".scene-tracks i")
    .forEach((track, i) => track.classList.toggle("current", i === index));
  if (!reduced.matches) {
    gsap.fromTo(
      bed,
      { opacity: 0.45 },
      { opacity: 1, duration: 0.65, ease: "power2.out", clearProps: "opacity" },
    );
    gsap.fromTo(
      copy,
      { y: 7, opacity: 0.65 },
      {
        y: 0,
        opacity: 1,
        duration: 0.48,
        ease: "power2.out",
        clearProps: "transform,opacity",
      },
    );
  }
}
cover
  .querySelector("[data-prev]")!
  .addEventListener("click", () => void change(-1));
cover
  .querySelector("[data-next]")!
  .addEventListener("click", () => void change(1));
const drift = gsap.to(image, {
  scale: 1.016,
  duration: 16,
  repeat: -1,
  yoyo: true,
  ease: "sine.inOut",
  paused: true,
  transformOrigin: "74% 54%",
});
let visible = true;
function motion() {
  if (reduced.matches) {
    drift.pause(0);
    return;
  }
  drift.paused(!visible || document.hidden);
}
new IntersectionObserver((entries) => {
  visible = entries[0].isIntersecting;
  motion();
}).observe(cover);
reduced.addEventListener("change", motion);
document.addEventListener("visibilitychange", motion);

// Tie smooth wheel scrolling to the same clock as the photographic plates.
let scroll: Lenis | undefined;
const tick = (time: number) => scroll?.raf(time * 1000);
function setupScroll() {
  gsap.ticker.remove(tick);
  scroll?.destroy();
  scroll = undefined;
  if (reduced.matches || !matchMedia("(pointer: fine)").matches) return;
  scroll = new Lenis({ autoRaf: false, anchors: true, lerp: 0.16 });
  gsap.ticker.add(tick);
}
setupScroll();
reduced.addEventListener("change", setupScroll);
