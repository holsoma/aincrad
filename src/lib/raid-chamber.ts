import * as THREE from "three";
import { gsap } from "gsap";

export type WalkDirection = "forward" | "back" | "left" | "right";

export interface RaidChamber {
  enter(animate: boolean): Promise<void>;
  stop(): void;
  destroy(): void;
  move(direction: WalkDirection, pressed: boolean): void;
  turn(direction: -1 | 1): void;
  reset(): void;
}

const keyDirections: Record<string, WalkDirection | undefined> = {
  KeyW: "forward",
  ArrowUp: "forward",
  KeyS: "back",
  ArrowDown: "back",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
};
export interface ChamberWorld {
  name: string;
  eyeHeight: number;
  arrival: { x: number; z: number; pitch: number; yaw: number };
  halfWidth: number;
  minHorizontalFov?: number;
  back: number;
  ground(x: number, z: number): number;
  clearAt(x: number, z: number, height: number): boolean;
  setGate(progress: number): void;
  update(
    elapsed: number,
    camera: THREE.PerspectiveCamera,
    delta: number,
    reduced: boolean,
    canExplore: boolean,
  ): void;
  reset?(): void;
}

export type ChamberFactory = (
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  asuna: boolean,
  events: { announce(message: string): void; redraw(): void },
) => ChamberWorld;
const walkSpeed = 4.5;
const entryDuration = 1.7;

function releaseModels(scene: THREE.Scene) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    if (mesh.material) {
      for (const material of [mesh.material].flat()) materials.add(material);
    }
    if (object instanceof THREE.InstancedMesh) object.dispose();
    if (object instanceof THREE.Light && "shadow" in object) {
      (object.shadow as THREE.LightShadow | undefined)?.dispose();
    }
  });
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value instanceof THREE.Texture) textures.add(value);
    }
    material.dispose();
  }
  for (const texture of textures) texture.dispose();
  for (const geometry of geometries) geometry.dispose();
  scene.clear();
}

export function mountRaidChamber(
  mount: HTMLElement,
  createRoom: ChamberFactory,
  asuna: boolean,
  announce: (message: string) => void,
  onLost: () => void,
  onExit?: () => void,
): RaidChamber | null {
  const canvas = document.createElement("canvas");
  const compact = matchMedia("(pointer: coarse)").matches;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const scene = new THREE.Scene();
  let renderer: THREE.WebGLRenderer;
  const camera = new THREE.PerspectiveCamera(44.5, 1, 0.055, 110);
  let world: ChamberWorld;
  let dirty = true;
  const gl = canvas.getContext("webgl2", {
    antialias: !compact,
    alpha: false,
    powerPreference: "high-performance",
  });
  if (!gl) return null;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      context: gl,
      antialias: !compact,
    });
  } catch {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return null;
  }
  try {
    world = createRoom(scene, camera, asuna, {
      announce,
      redraw() {
        dirty = true;
        renderer.shadowMap.needsUpdate = true;
      },
    });
  } catch {
    releaseModels(scene);
    renderer.dispose();
    renderer.forceContextLoss();
    return null;
  }
  const { eyeHeight, arrival, clearAt } = world;
  camera.rotation.order = "YXZ";
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  canvas.tabIndex = 0;
  canvas.setAttribute("role", "group");
  canvas.setAttribute(
    "aria-label",
    `Walk through ${world.name}. Use W, A, S, D or the arrow keys to move, Q and E to turn, or drag to look around.`,
  );
  canvas.style.cssText =
    "display:block;width:100%;height:100%;touch-action:none;cursor:grab;";
  mount.append(canvas);

  let active = false;
  let running = false;
  let destroyed = false;
  let visible = true;
  let modalOpen = false;
  let elapsed = 0;
  let shadowTime = -1;
  let renderTime = 0;
  let lastFrame = performance.now();
  let entryStarted = 0;
  let entryDeadline: number | undefined;
  let arrived: (() => void) | undefined;
  let pointer: { id: number; x: number; y: number } | undefined;
  const keys = new Set<string>();
  const buttons = new Map<WalkDirection, { travelled: number }>();
  const abort = new AbortController();
  const { signal } = abort;

  function releaseInputs() {
    keys.clear();
    buttons.clear();
    if (pointer && canvas.hasPointerCapture(pointer.id))
      canvas.releasePointerCapture(pointer.id);
    pointer = undefined;
    canvas.style.cursor = "grab";
  }

  function applyStep(lateral: number, forward: number, distance: number) {
    const length = Math.hypot(lateral, forward);
    if (!length) return;
    const yaw = camera.rotation.y;
    const step = distance / length;
    const x = THREE.MathUtils.clamp(
      camera.position.x +
        (Math.cos(yaw) * lateral - Math.sin(yaw) * forward) * step,
      -world.halfWidth,
      world.halfWidth,
    );
    const z = THREE.MathUtils.clamp(
      camera.position.z +
        (-Math.sin(yaw) * lateral - Math.cos(yaw) * forward) * step,
      world.back,
      27.15,
    );
    const height = camera.position.y - eyeHeight;
    if (clearAt(x, camera.position.z, height)) camera.position.x = x;
    if (clearAt(camera.position.x, z, height)) camera.position.z = z;
    camera.position.y =
      eyeHeight + world.ground(camera.position.x, camera.position.z);
    mount.toggleAttribute("data-at-exit", camera.position.z > 21);
    if (camera.position.z >= 27.05) onExit?.();
    dirty = true;
  }

  function walking(delta: number) {
    const held = new Set(buttons.keys());
    for (const key of keys) {
      const direction = keyDirections[key];
      if (direction) held.add(direction);
    }
    const turn = Number(keys.has("KeyQ")) - Number(keys.has("KeyE"));
    if (turn) {
      camera.rotation.y += turn * 1.65 * delta;
      dirty = true;
    }
    const distance = delta * walkSpeed;
    for (const button of buttons.values()) button.travelled += distance;
    applyStep(
      Number(held.has("right")) - Number(held.has("left")),
      Number(held.has("forward")) - Number(held.has("back")),
      distance,
    );
  }

  function resetView() {
    mount.removeAttribute("data-at-exit");
    camera.position.set(
      arrival.x,
      eyeHeight + world.ground(arrival.x, arrival.z),
      arrival.z,
    );
    camera.rotation.set(arrival.pitch, arrival.yaw, 0, "YXZ");
    dirty = true;
  }

  function finishEntry() {
    if (!arrived) return;
    window.clearTimeout(entryDeadline);
    world.setGate(1);
    resetView();
    renderer.shadowMap.needsUpdate = true;
    const resolve = arrived;
    arrived = undefined;
    resolve();
  }

  function entry() {
    const t = Math.min(
      1,
      (performance.now() - entryStarted) / (1000 * entryDuration),
    );
    const travel = THREE.MathUtils.smootherstep(t, 0, 1);
    const turnInside = THREE.MathUtils.smootherstep(t, 0.5, 1);
    world.setGate(THREE.MathUtils.smootherstep(t, 0.025, 0.52));
    const z = THREE.MathUtils.lerp(23, arrival.z, travel);
    camera.position.set(
      arrival.x * turnInside,
      eyeHeight + world.ground(arrival.x * turnInside, z),
      z,
    );
    camera.rotation.set(
      THREE.MathUtils.lerp(0.015, arrival.pitch, travel),
      arrival.yaw * turnInside,
      0,
      "YXZ",
    );
    dirty = true;
    if (t >= 1) finishEntry();
  }

  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  const software =
    debug &&
    /swiftshader|llvmpipe|softpipe|software rasterizer|basic render/i.test(
      String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)),
    );
  const interval = compact || software ? 1 / 30 : 1 / 60;
  let lowResolution = false;
  function tick() {
    const now = performance.now();
    const delta = Math.min((now - lastFrame) / 1000, 0.4);
    lastFrame = now;
    renderTime += delta;
    if (arrived) entry();
    else if (keys.size || buttons.size) {
      // Preserve walking speed on a slow frame while checking walls and
      // individual stair risers at short intervals.
      const steps = Math.max(1, Math.ceil(delta / 0.06));
      for (let step = 0; step < steps && running; step++) walking(delta / steps);
    }
    if (software) {
      const travelling = Boolean(
        arrived || keys.size || buttons.size || pointer,
      );
      if (travelling !== lowResolution) {
        lowResolution = travelling;
        resize();
      }
    }
    if (renderTime + 0.001 < interval || (motion.matches && !dirty)) return;
    if (!motion.matches) elapsed += renderTime;
    world.update(elapsed, camera, renderTime, motion.matches, !arrived);
    // Static architectural shadows are reused between small changes in pose.
    if (!motion.matches && elapsed - shadowTime >= (arrived ? 0.14 : 1)) {
      renderer.shadowMap.needsUpdate = true;
      shadowTime = elapsed;
    }
    renderTime = 0;
    renderer.render(scene, camera);
    dirty = false;
  }

  function syncClock() {
    const shouldRun =
      active && visible && !document.hidden && !modalOpen && !destroyed;
    if (shouldRun === running) return;
    running = shouldRun;
    if (running) {
      dirty = true;
      lastFrame = performance.now();
      gsap.ticker.add(tick);
    } else {
      gsap.ticker.remove(tick);
      releaseInputs();
      finishEntry();
    }
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = mount;
    if (destroyed || !width || !height) return;
    const pixelBudget = lowResolution
      ? 130000
      : compact || software
        ? 560000
        : 1350000;
    const ratio = Math.min(
      devicePixelRatio || 1,
      compact ? 1.3 : 1.6,
      Math.sqrt(pixelBudget / (width * height)),
    );
    if (
      canvas.width === Math.floor(width * ratio) &&
      canvas.height === Math.floor(height * ratio) &&
      camera.aspect === width / height
    )
      return;
    renderer.setDrawingBufferSize(width, height, ratio);
    camera.aspect = width / height;
    if (world.minHorizontalFov) {
      const halfAngle = THREE.MathUtils.degToRad(world.minHorizontalFov * 0.5);
      camera.fov = THREE.MathUtils.clamp(
        2 *
          THREE.MathUtils.radToDeg(
            Math.atan(Math.tan(halfAngle) / camera.aspect),
          ),
        44.5,
        68,
      );
    }
    camera.updateProjectionMatrix();
    dirty = true;
  }
  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(mount);
  const viewObserver = new IntersectionObserver(([state]) => {
    visible = state.isIntersecting;
    syncClock();
  });
  viewObserver.observe(mount);
  function watchDialog() {
    modalOpen = Boolean(document.querySelector("dialog[open]"));
    syncClock();
  }
  const dialogObserver = new MutationObserver(watchDialog);
  for (const dialog of document.querySelectorAll("dialog"))
    dialogObserver.observe(dialog, {
      attributes: true,
      attributeFilter: ["open"],
    });
  watchDialog();
  document.addEventListener("visibilitychange", syncClock, { signal });
  window.addEventListener("blur", releaseInputs, { signal });
  motion.addEventListener(
    "change",
    () => {
      if (motion.matches) finishEntry();
      dirty = true;
    },
    { signal },
  );
  canvas.addEventListener("blur", releaseInputs, { signal });
  canvas.addEventListener(
    "keydown",
    (event) => {
      if (!running || arrived || event.altKey || event.metaKey || event.ctrlKey)
        return;
      if (
        keyDirections[event.code] ||
        event.code === "KeyQ" ||
        event.code === "KeyE"
      ) {
        // A quick key tap can start and finish between two frames.
        const firstPress = keys.size === 0;
        keys.add(event.code);
        if (firstPress) walking(1 / 30);
        event.preventDefault();
      }
    },
    { signal },
  );
  canvas.addEventListener("keyup", (event) => keys.delete(event.code), {
    signal,
  });
  canvas.addEventListener(
    "pointerdown",
    (event) => {
      if (!running || arrived || pointer || event.button !== 0) return;
      canvas.focus({ preventScroll: true });
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = "grabbing";
    },
    { signal },
  );
  canvas.addEventListener(
    "pointermove",
    (event) => {
      if (pointer?.id !== event.pointerId || !pointer) return;
      const scale = 1.65 / Math.max(240, canvas.clientHeight);
      camera.rotation.y -= (event.clientX - pointer.x) * scale;
      camera.rotation.x = THREE.MathUtils.clamp(
        camera.rotation.x - (event.clientY - pointer.y) * scale,
        -1.1,
        1.15,
      );
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      dirty = true;
    },
    { signal },
  );
  canvas.addEventListener(
    "lostpointercapture",
    (event) => {
      if (event.pointerId === pointer?.id) {
        pointer = undefined;
        canvas.style.cursor = "grab";
      }
    },
    { signal },
  );

  function stop() {
    active = false;
    finishEntry();
    releaseInputs();
    syncClock();
  }
  canvas.addEventListener(
    "webglcontextlost",
    () => {
      if (destroyed) return;
      stop();
      onLost();
    },
    { signal },
  );
  resize();
  resetView();
  // Start linking during the approach to the castle. Let the driver compile
  // in parallel without a polling timer that could outlive this context.
  if (gl.getExtension("KHR_parallel_shader_compile"))
    renderer.compile(scene, camera);

  return {
    async enter(animate) {
      if (destroyed || gl.isContextLost()) return;
      finishEntry();
      releaseInputs();
      world.reset?.();
      resetView();
      active = true;
      world.setGate(1);
      let ready: Promise<void> | undefined;
      if (
        animate &&
        !motion.matches &&
        visible &&
        !document.hidden &&
        !modalOpen
      ) {
        entryStarted = performance.now();
        camera.position.set(0, eyeHeight + world.ground(0, 23), 23);
        camera.rotation.set(0.015, 0, 0, "YXZ");
        world.setGate(0);
        ready = new Promise<void>((resolve) => {
          arrived = resolve;
        });
      }
      lowResolution = Boolean(software && arrived);
      resize();
      renderer.shadowMap.needsUpdate = true;
      world.update(elapsed, camera, 0, motion.matches, false);
      if (visible && !document.hidden && !modalOpen)
        renderer.render(scene, camera);
      if (ready) {
        entryStarted = performance.now();
        entryDeadline = window.setTimeout(
          finishEntry,
          entryDuration * 1000 + 100,
        );
      }
      syncClock();
      await ready;
    },
    stop,
    move(direction, pressed) {
      if (!running || arrived) return;
      if (pressed) {
        if (!buttons.has(direction)) buttons.set(direction, { travelled: 0 });
      } else {
        const button = buttons.get(direction);
        buttons.delete(direction);
        if (button && button.travelled < 0.42) {
          applyStep(
            Number(direction === "right") - Number(direction === "left"),
            Number(direction === "forward") - Number(direction === "back"),
            0.42 - button.travelled,
          );
        }
      }
    },
    turn(direction) {
      if (!running || arrived) return;
      camera.rotation.y -= (direction * Math.PI) / 8;
      dirty = true;
    },
    reset() {
      if (!active) return;
      releaseInputs();
      finishEntry();
      world.reset?.();
      resetView();
    },
    destroy() {
      if (destroyed) return;
      stop();
      destroyed = true;
      abort.abort();
      sizeObserver.disconnect();
      viewObserver.disconnect();
      dialogObserver.disconnect();
      releaseModels(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
