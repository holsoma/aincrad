const menu = document.querySelector<HTMLButtonElement>(".menu-toggle");
const room = document.querySelector<HTMLDialogElement>(".menu-room");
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
window.addEventListener("pageshow", () => {
  document.body.classList.remove("leaving");
  if (room?.open) room.close();
});
menu?.addEventListener("click", () => {
  if (!room || room.open) return;
  room.showModal();
  menu.setAttribute("aria-expanded", "true");
  document.body.classList.add("menu-open");
  room.querySelector<HTMLButtonElement>(".menu-close")?.focus();
  document.dispatchEvent(new Event("aincrad:menu"));
});
room
  ?.querySelector(".menu-close")
  ?.addEventListener("click", () => room.close());
room?.querySelector(".primary-nav")?.addEventListener("click", (event) => {
  const link = (event.target as Element).closest("a");
  if (link?.pathname === location.pathname && link.search === location.search)
    room.close();
});
room?.addEventListener("close", () => {
  menu?.setAttribute("aria-expanded", "false");
  document.body.classList.remove("menu-open");
  menu?.focus({ preventScroll: true });
  document.dispatchEvent(new Event("aincrad:menu"));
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
  filter.frequency.value = document.querySelector('.atlas[data-mode="chamber"]')
    ? 195
    : 680;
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
  document.addEventListener("aincrad:threshold", (event) => {
    const { inside, opening } = (
      event as CustomEvent<{ inside: boolean; opening: boolean }>
    ).detail;
    filter.frequency.setTargetAtTime(inside ? 195 : 680, ctx.currentTime, 0.32);
    if (!opening || !playing || ctx.state !== "running") return;
    // A short low scrape as the two leaves swing free of the threshold.
    const scrape = ctx.createBufferSource();
    const resonance = ctx.createBiquadFilter();
    const envelope = ctx.createGain();
    scrape.buffer = buffer;
    scrape.playbackRate.value = 0.45;
    resonance.type = "bandpass";
    resonance.frequency.setValueAtTime(190, ctx.currentTime);
    resonance.frequency.exponentialRampToValueAtTime(
      82,
      ctx.currentTime + 0.92,
    );
    resonance.Q.value = 2.2;
    envelope.gain.setValueAtTime(0.001, ctx.currentTime);
    envelope.gain.exponentialRampToValueAtTime(0.85, ctx.currentTime + 0.18);
    envelope.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1);
    scrape.connect(resonance).connect(envelope).connect(output);
    scrape.start();
    scrape.stop(ctx.currentTime + 1.03);
    scrape.onended = () => {
      scrape.disconnect();
      resonance.disconnect();
      envelope.disconnect();
    };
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
  if (sound) sound.querySelector("b")!.textContent = enabled ? "on" : "off";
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
