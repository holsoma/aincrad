import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { gsap } from "gsap";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const dialogs = [...document.querySelectorAll("dialog")];
const town = document.querySelector<HTMLElement>(
  ".chronicle-cover .cover-image img",
);
let scroller: Lenis | undefined;
let ticking = false;
let clock = 0;

function stopClock() {
  gsap.ticker.remove(frame);
  ticking = false;
}

function frame(_time: number, delta: number) {
  if (!scroller || scroller.isScrolling !== "smooth") {
    stopClock();
    return;
  }
  clock += Math.min(delta, 50);
  scroller.raf(clock);
}

function startClock() {
  if (!ticking && scroller?.isScrolling === "smooth") {
    ticking = true;
    gsap.ticker.add(frame);
  }
}

function syncTown() {
  if (town && scroller) {
    const offset = Math.min(56, Math.max(0, scroller.scroll) * 0.1);
    town.style.translate = "0 " + offset.toFixed(1) + "px";
  }
}

function dispose() {
  stopClock();
  scroller?.destroy();
  scroller = undefined;
  town?.style.removeProperty("translate");
}

function sync() {
  if (reduced.matches) {
    dispose();
    return;
  }
  if (!scroller) {
    scroller = new Lenis({
      lerp: 0.115,
      syncTouch: false,
      stopInertiaOnNavigate: true,
    });
    // Lenis receives the gesture before it decides whether this surface owns it.
    scroller.on("virtual-scroll", () => queueMicrotask(startClock));
    if (town) scroller.on("scroll", syncTown);
    syncTown();
  }
  if (
    document.hidden ||
    document.fullscreenElement ||
    dialogs.some((dialog) => dialog.open)
  ) {
    scroller.stop();
    stopClock();
  } else scroller.start();
}

function cancelTravel() {
  if (scroller?.isScrolling !== "smooth") return;
  scroller.stop();
  scroller.start();
  stopClock();
}

function travelTo(target: HTMLElement) {
  if (!scroller || scroller.isStopped) {
    target.scrollIntoView({ block: "start", behavior: "instant" });
    return;
  }
  // Native jumps can move the page before Lenis receives the scroll event.
  if (Math.abs(scroller.actualScroll - scroller.animatedScroll) > 1) {
    scroller.stop();
    scroller.start();
  }
  scroller.scrollTo(target, { duration: 0.62 });
  startClock();
}

export function bringSceneIntoView(studio: HTMLElement) {
  if (document.fullscreenElement) return;
  const view = studio.getBoundingClientRect();
  if (
    view.bottom < Math.min(view.height, innerHeight) * 0.6 ||
    view.top > innerHeight * 0.7
  )
    travelTo(studio);
}

let yearLink: HTMLAnchorElement | undefined;
document.querySelectorAll<HTMLAnchorElement>(".year-nav a").forEach((link) => {
  link.addEventListener("click", (event) => {
    if (
      !scroller ||
      event.defaultPrevented ||
      event.button ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    cancelTravel();
    yearLink = link;
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    target.focus({ preventScroll: true });
    travelTo(target);
  });
});
document
  .querySelector(".studio")
  ?.addEventListener("pointerdown", cancelTravel, { capture: true });
window.addEventListener("popstate", () => {
  cancelTravel();
  if (!yearLink) return;
  const section = document.getElementById(location.hash.slice(1));
  (section?.matches(".year-group") ? section : yearLink).focus({
    preventScroll: true,
  });
});
window.addEventListener("keydown", (event) => {
  if (
    [
      "Tab",
      "Home",
      "End",
      "PageUp",
      "PageDown",
      "ArrowUp",
      "ArrowDown",
      " ",
    ].includes(event.key)
  )
    cancelTravel();
});
const modalChanges = new MutationObserver(sync);
for (const dialog of dialogs)
  modalChanges.observe(dialog, { attributes: true, attributeFilter: ["open"] });
document.addEventListener("fullscreenchange", sync);
document.addEventListener("visibilitychange", sync);
reduced.addEventListener("change", sync);
window.addEventListener("pagehide", dispose);
window.addEventListener("pageshow", sync);
sync();
