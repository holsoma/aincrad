const menu = document.querySelector<HTMLButtonElement>(".menu-toggle");
const header = document.querySelector<HTMLElement>(".masthead");
document.addEventListener("click", (event) => {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.shiftKey ||
    event.ctrlKey ||
    event.altKey ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
  if (
    !link ||
    link.target ||
    link.download ||
    link.origin !== location.origin ||
    link.pathname === location.pathname
  )
    return;
  event.preventDefault();
  document.body.classList.add("leaving");
  window.setTimeout(() => location.assign(link.href), 125);
});
window.addEventListener("pageshow", () =>
  document.body.classList.remove("leaving"),
);
function setMenu(open: boolean) {
  header?.classList.toggle("menu-open", open);
  menu?.setAttribute("aria-expanded", String(open));
  menu?.setAttribute(
    "aria-label",
    open ? "Close navigation" : "Open navigation",
  );
}
menu?.addEventListener("click", (event) => {
  const open = menu.getAttribute("aria-expanded") !== "true";
  setMenu(open);
  if (open && event.detail === 0) {
    header?.querySelector<HTMLAnchorElement>(".primary-nav a")?.focus();
  }
});
document.addEventListener("keydown", (event) => {
  if (
    event.key === "Escape" &&
    menu?.getAttribute("aria-expanded") === "true"
  ) {
    setMenu(false);
    menu.focus();
  }
});
document.addEventListener("click", (event) => {
  if (!header?.contains(event.target as Node)) setMenu(false);
});

// An original wind bed with a quiet open fifth. Audio starts on a deliberate gesture.
const sound = document.querySelector<HTMLButtonElement>("[data-sound]");
let context: AudioContext | undefined;
let master: GainNode | undefined;
let playing = false;
let changing = false;
function buildSound(ctx: AudioContext) {
  const output = ctx.createGain();
  output.gain.value = 0;
  output.connect(ctx.destination);
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  let previous = 0;
  for (let i = 0; i < samples.length; i++) {
    previous = (previous + (Math.random() * 2 - 1) * 0.025) / 1.025;
    samples[i] = previous * 3;
  }
  const wind = ctx.createBufferSource();
  wind.buffer = buffer;
  wind.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 680;
  wind.connect(filter).connect(output);
  wind.start();
  [110, 164.81, 220.15].forEach((frequency, i) => {
    const tone = ctx.createOscillator();
    const volume = ctx.createGain();
    tone.frequency.value = frequency;
    volume.gain.value = [0.048, 0.025, 0.012][i];
    tone.connect(volume).connect(output);
    tone.start();
  });
  return output;
}
function updateSound(enabled: boolean) {
  playing = enabled;
  sound?.setAttribute("aria-pressed", String(enabled));
  sound?.setAttribute(
    "aria-label",
    enabled
      ? "Sound on. Mute ambient sound"
      : "Sound off. Enable ambient sound",
  );
  if (sound) sound.querySelector("b")!.textContent = enabled ? "ON" : "OFF";
}
sound?.addEventListener("click", async () => {
  if (changing) return;
  changing = true;
  try {
    if (!context) {
      context = new AudioContext();
      master = buildSound(context);
    }
    if (context.state !== "running") await context.resume();
    updateSound(!playing);
    master!.gain.setTargetAtTime(playing ? 0.4 : 0, context.currentTime, 0.09);
  } catch {
    updateSound(false);
  } finally {
    changing = false;
  }
});
document.addEventListener("visibilitychange", () => {
  if (context && playing) {
    if (document.hidden) void context.suspend();
    else void context.resume().catch(() => updateSound(false));
  }
});
