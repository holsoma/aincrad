import * as THREE from "three";
import { gsap } from "gsap";
import { createIllfang } from "./illfang";
import { createIllfangHall, firstThroneStep } from "./illfang-hall";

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
const bossZ = -6;
const eyeHeight = 1.67;
const arrival = { x: -2.2, z: 5.8, pitch: 0.073, yaw: -0.09 };
const walkSpeed = 4.5;
const entryDuration = 1.7;

// The torso and equipment take up different parts of the floor. Keeping
// their footprints separate leaves a walkable route behind the tail.
const obstacles = [
  { x: 0, z: bossZ, rx: 1.67, rz: 1.39 },
  { x: -1.83, z: bossZ + 0.4, rx: 1.0, rz: 0.98 },
  { x: 1.73, z: bossZ + 0.48, rx: 1.03, rz: 1.03 },
  { x: 0.5, z: bossZ - 1.48, rx: 0.97, rz: 1.04 },
];

function pavingHeight(x: number, z: number) {
  const riseFromFront = (firstThroneStep + 0.15 - z) / 0.43;
  const riseFromSide = 1 + Math.floor((5.25 - Math.abs(x)) / 0.1);
  return 0.174 * Math.max(0, Math.min(7, riseFromFront, riseFromSide));
}

function clearAt(x: number, z: number, height: number) {
  const side = Math.abs(x);
  // The open leaves lie along the jambs. Outside them the front wall is solid.
  if (z > 12.65 && z < 16.45 && side > 2.74 && side < 3.52) return false;
  if (z > 15.45 && z < 16.9 && side >= 2.74) return false;
  if (z >= 16.9 && side > 3.56) return false;
  if (z > 26.3 && (x < -2.1 || x > 0.94)) return false;
  if (z < firstThroneStep - 2.09 && side < 1.51) return false;
  if (Math.abs(pavingHeight(x, z) - height) > 0.31) return false;
  return obstacles.every((obstacle) => {
    const dx = (x - obstacle.x) / obstacle.rx;
    const dz = (z - obstacle.z) / obstacle.rz;
    return dx * dx + dz * dz >= 1;
  });
}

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
  onLost: () => void,
  onExit?: () => void,
): RaidChamber | null {
  const canvas = document.createElement("canvas");
  const compact = matchMedia("(pointer: coarse)").matches;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const scene = new THREE.Scene();
  let renderer: THREE.WebGLRenderer;
  let hall: ReturnType<typeof createIllfangHall>;
  let boss: ReturnType<typeof createIllfang>;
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
    hall = createIllfangHall();
    scene.add(hall.group);
    boss = createIllfang();
    boss.group.position.z = bossZ;
    scene.add(boss.group);
  } catch {
    releaseModels(scene);
    renderer.dispose();
    renderer.forceContextLoss();
    return null;
  }
  const camera = new THREE.PerspectiveCamera(44.5, 1, 0.055, 110);
  camera.rotation.order = "YXZ";
  scene.fog = new THREE.Fog(0xb6b9d0, 21, 84);
  renderer.setClearColor(0x262438);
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
    "Walk through Illfang’s chamber. Use W, A, S, D or the arrow keys to move, Q and E to turn, or drag to look around.",
  );
  canvas.style.cssText =
    "display:block;width:100%;height:100%;touch-action:none;cursor:grab;";
  mount.append(canvas);

  let active = false;
  let running = false;
  let destroyed = false;
  let visible = true;
  let modalOpen = false;
  let dirty = true;
  let elapsed = 0;
  let attention = 0;
  let shadowTime = -1;
  let renderTime = 0;
  let entryTime = 0;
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
      -7.5,
      7.5,
    );
    const z = THREE.MathUtils.clamp(
      camera.position.z +
        (-Math.sin(yaw) * lateral - Math.cos(yaw) * forward) * step,
      firstThroneStep - 3.3,
      27.15,
    );
    const height = camera.position.y - eyeHeight;
    if (clearAt(x, camera.position.z, height)) camera.position.x = x;
    if (clearAt(camera.position.x, z, height)) camera.position.z = z;
    camera.position.y =
      eyeHeight + pavingHeight(camera.position.x, camera.position.z);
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
    camera.position.set(arrival.x, eyeHeight, arrival.z);
    camera.rotation.set(arrival.pitch, arrival.yaw, 0, "YXZ");
    dirty = true;
  }

  function finishEntry() {
    if (!arrived) return;
    hall.setGate(1);
    resetView();
    renderer.shadowMap.needsUpdate = true;
    const resolve = arrived;
    arrived = undefined;
    resolve();
  }

  function entry(delta: number) {
    entryTime = Math.min(entryTime + delta, entryDuration);
    const t = entryTime / entryDuration;
    const travel = THREE.MathUtils.smootherstep(t, 0, 1);
    const turnInside = THREE.MathUtils.smootherstep(t, 0.5, 1);
    hall.setGate(THREE.MathUtils.smootherstep(t, 0.025, 0.52));
    camera.position.set(
      arrival.x * turnInside,
      eyeHeight,
      THREE.MathUtils.lerp(23, arrival.z, travel),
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
  function tick(_time: number, deltaMs: number) {
    const delta = Math.min(deltaMs / 1000, 0.16);
    renderTime += delta;
    if (arrived) entry(delta);
    else if (keys.size || buttons.size) walking(Math.min(delta, 0.12));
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
    if (!motion.matches) {
      elapsed += renderTime;
      const dz = camera.position.z - bossZ;
      const distance = Math.hypot(camera.position.x, dz);
      const nearby = 1 - THREE.MathUtils.smoothstep(distance, 4, 9);
      const inSight = THREE.MathUtils.smoothstep(dz, -1.5, 1);
      const towardsVisitor = THREE.MathUtils.clamp(
        camera.position.x / 2.5,
        -1,
        1,
      );
      attention = THREE.MathUtils.damp(
        attention,
        nearby * inSight * towardsVisitor,
        2.8,
        renderTime,
      );
      boss.update(elapsed, attention);
      hall.update(elapsed);
    }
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
      ? 290000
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
      resetView();
      active = true;
      hall.setGate(1);
      let ready: Promise<void> | undefined;
      if (
        animate &&
        !motion.matches &&
        visible &&
        !document.hidden &&
        !modalOpen
      ) {
        entryTime = 0;
        camera.position.set(0, eyeHeight, 23);
        camera.rotation.set(0.015, 0, 0, "YXZ");
        hall.setGate(0);
        ready = new Promise<void>((resolve) => {
          arrived = resolve;
        });
      }
      lowResolution = Boolean(software && arrived);
      resize();
      renderer.shadowMap.needsUpdate = true;
      if (visible && !document.hidden && !modalOpen)
        renderer.render(scene, camera);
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
