import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { gsap } from "gsap";
import { createAincrad, floorHeight, floorRadius } from "./aincrad-model";

export interface AincradViewer {
  readonly available: boolean;
  setFloor(floor: number | null): void;
  flyToFloor(floor: number, throughShell?: boolean): Promise<void>;
  returnFromChamber(floor: number): void;
  setPresented(visible: boolean): void;
  zoom(direction: 1 | -1): void;
  setRotating(enabled: boolean): void;
  setCutaway(enabled: boolean): void;
  reset(): void;
  destroy(): void;
}

type ViewState = "ready" | "reduced-motion" | "unavailable";
type Actions = Omit<AincradViewer, "available">;
const overviewHeight = 1.76;
const initialAzimuth = 0.19;
const initialPolar = Math.PI / 2 - 0.075;

function startRenderer(
  container: HTMLElement,
  canvas: HTMLCanvasElement,
  gl: WebGL2RenderingContext,
  onReset: () => void,
  autoOrbit: boolean,
): Actions {
  const compact = matchMedia("(pointer: coarse)").matches;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const software = Boolean(
    info &&
    /swiftshader|llvmpipe|softpipe|software rasterizer|basic render/i.test(
      String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)),
    ),
  );
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context: gl,
    antialias: !compact,
    alpha: true,
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.12, 220);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.11;
  controls.enablePan = false;
  controls.rotateSpeed = 0.62;
  controls.zoomSpeed = 0.7;
  controls.minPolarAngle = 0.22;
  controls.maxPolarAngle = Math.PI - 0.24;
  controls.minDistance = 4.7;
  controls.autoRotateSpeed = 0.43;
  controls.autoRotate = autoOrbit;

  const model = createAincrad(compact || software);
  scene.add(model.group);
  const skylight = new THREE.HemisphereLight("#d3e1ee", "#777c83", 1.4);
  const sun = new THREE.DirectionalLight("#fff0d9", 2.6);
  sun.position.set(-14, 16, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(
    compact || software ? 512 : container.clientWidth >= 640 ? 2048 : 1024,
  );
  Object.assign(sun.shadow.camera, {
    left: -13,
    right: 13,
    top: 14,
    bottom: -13,
    near: 1,
    far: 52,
  });
  sun.shadow.bias = -0.00014;
  sun.shadow.normalBias = 0.014;
  const rim = new THREE.DirectionalLight("#b7d3ec", 1.8);
  rim.position.set(8, 6, -8);
  const cloudLight = new THREE.DirectionalLight("#b5c7d7", 0.82);
  cloudLight.position.set(-3, -6, 8);
  scene.add(skylight, sun, rim, cloudLight);

  const ringGeometry = new THREE.TorusGeometry(1, 0.0027, 6, 144);
  const ringMaterial = new THREE.MeshBasicMaterial({
    color: "#ffcf85",
    toneMapped: false,
  });
  const marker = new THREE.Mesh(ringGeometry, ringMaterial);
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;
  scene.add(marker);

  let currentFloor: number | null = null;
  let homeDistance = 40;
  let visible = true;
  let rotating = autoOrbit;
  let zoomFactor = 1;
  let viewportWidth = 0;
  let viewportHeight = 0;
  let moving: gsap.core.Tween | undefined;
  let needsRender = true;
  let dampingPending = false;
  let home = true;
  let cutaway = false;
  const section = { progress: 0 };
  let opening: gsap.core.Tween | undefined;
  let previousScroll = window.scrollY;
  let lastScrollTime = -1;
  const spherical = new THREE.Spherical();
  const offset = new THREE.Vector3();

  function pose(radius: number, phi: number, theta: number, y: number) {
    controls.target.set(0, y, 0);
    spherical.set(radius, phi, theta);
    offset.setFromSpherical(spherical);
    camera.position.copy(controls.target).add(offset);
    camera.lookAt(controls.target);
    needsRender = true;
  }

  function distanceFor(floor: number | null) {
    if (floor === null) return homeDistance * (cutaway ? 1.6 : 1);
    const radius = floorRadius(floor);
    const distance = Math.max(
      8.4,
      radius * 2.8 + 4.4,
      (radius + 0.8) / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect),
    );
    return distance * (cutaway ? 2.1 : 1);
  }

  function targetHeight(floor: number | null) {
    return floor === null
      ? cutaway
        ? 3.64
        : overviewHeight
      : floorHeight(floor) + (floor === 100 ? 0.75 : 0.12);
  }

  function travel(
    radius: number,
    phi: number,
    theta: number,
    y: number,
    entering = false,
    arrived?: () => void,
    throughShell = false,
  ) {
    moving?.kill();
    const current = new THREE.Spherical().setFromVector3(
      offset.copy(camera.position).sub(controls.target),
    );
    // Taking the shortest arc also handles cameras on either side of the seam.
    const shortest = Math.atan2(
      Math.sin(theta - current.theta),
      Math.cos(theta - current.theta),
    );
    const view = {
      radius: current.radius,
      phi: current.phi,
      theta: current.theta,
      y: controls.target.y,
      zoom: camera.zoom,
    };
    moving = gsap.to(view, {
      radius,
      phi,
      theta: current.theta + shortest,
      y,
      zoom: entering ? 1.5 : cutaway ? 2.1 : 1,
      duration: throughShell ? 1.3 : entering ? 0.85 : 0.78,
      ease: throughShell ? "power2.inOut" : "power3.inOut",
      onUpdate: () => {
        if (camera.zoom !== view.zoom) {
          camera.zoom = view.zoom;
          camera.updateProjectionMatrix();
        }
        pose(view.radius, view.phi, view.theta, view.y);
      },
      onComplete: () => {
        moving = undefined;
        needsRender = true;
        arrived?.();
      },
      onInterrupt: arrived,
    });
  }

  function setFloor(
    floor: number | null,
    entering = false,
    arrived?: () => void,
    throughShell = false,
  ) {
    zoomFactor = 1;
    currentFloor = floor;
    home = floor === null;
    model.markFloor(floor);
    marker.visible = floor !== null && !cutaway && !throughShell;
    if (floor !== null) {
      const r = floorRadius(floor) + 0.33;
      marker.scale.setScalar(r);
      marker.position.y = floorHeight(floor) + 0.044;
    }
    const angle = cutaway
      ? 0.29
      : floor === null
        ? initialAzimuth
        : controls.getAzimuthalAngle();
    travel(
      throughShell && floor !== null
        ? floorRadius(floor) + 0.17
        : entering && floor !== null
          ? Math.max(controls.minDistance + 0.4, floorRadius(floor) + 3)
          : distanceFor(floor),
      throughShell
        ? Math.PI / 2
        : cutaway
          ? Math.PI / 2 - 0.025
          : floor === null
            ? initialPolar
            : Math.PI / 2 - 0.11,
      angle,
      throughShell && floor !== null
        ? floorHeight(floor) + 0.053
        : targetHeight(floor),
      entering,
      arrived,
      throughShell,
    );
  }

  function setCutaway(enabled: boolean) {
    if (enabled === cutaway) return;
    cutaway = enabled;
    opening?.kill();
    opening = gsap.to(section, {
      progress: enabled ? 1 : 0,
      duration: 0.52,
      ease: "power2.inOut",
      onUpdate: () => {
        model.sectionAmount(section.progress);
        needsRender = true;
      },
      onComplete: () => {
        opening = undefined;
        renderer.shadowMap.needsUpdate = true;
        needsRender = true;
      },
    });
    setFloor(currentFloor);
  }

  function zoom(direction: 1 | -1) {
    home = false;
    const distance = THREE.MathUtils.clamp(
      controls.getDistance() * (direction > 0 ? 0.78 : 1.28),
      controls.minDistance,
      controls.maxDistance,
    );
    zoomFactor = distance / distanceFor(currentFloor);
    travel(
      distance,
      controls.getPolarAngle(),
      controls.getAzimuthalAngle(),
      controls.target.y,
    );
  }

  function interrupted() {
    moving?.kill();
    moving = undefined;
    home = false;
    needsRender = true;
  }
  function changed() {
    needsRender = true;
  }
  controls.addEventListener("start", interrupted);
  controls.addEventListener("change", changed);

  function handleKey(event: KeyboardEvent) {
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowRight":
      case "ArrowUp":
      case "ArrowDown": {
        const dx =
          event.key === "ArrowLeft"
            ? -0.18
            : event.key === "ArrowRight"
              ? 0.18
              : 0;
        const dy =
          event.key === "ArrowUp"
            ? -0.12
            : event.key === "ArrowDown"
              ? 0.12
              : 0;
        const phi = THREE.MathUtils.clamp(
          controls.getPolarAngle() + dy,
          controls.minPolarAngle,
          controls.maxPolarAngle,
        );
        interrupted();
        pose(
          controls.getDistance(),
          phi,
          controls.getAzimuthalAngle() + dx,
          controls.target.y,
        );
        break;
      }
      case "+":
      case "=":
        zoom(1);
        break;
      case "-":
      case "_":
        zoom(-1);
        break;
      case "Home":
        onReset();
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  function resize() {
    const width = Math.max(1, container.clientWidth),
      height = Math.max(1, container.clientHeight);
    if (width === viewportWidth && height === viewportHeight) return;
    const firstSize = viewportWidth === 0;
    viewportWidth = width;
    viewportHeight = height;
    moving?.kill();
    moving = undefined;
    camera.aspect = width / height;
    const halfAngle = Math.tan((camera.fov * Math.PI) / 360);
    homeDistance = Math.max(
      10.8 / halfAngle,
      11.75 / (halfAngle * camera.aspect),
    );
    controls.maxDistance = Math.max(84, homeDistance * 2.75);
    camera.zoom = cutaway ? 2.1 : 1;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      software
        ? Math.min(1, Math.sqrt(230000 / (width * height)))
        : compact
          ? 1
          : Math.min(window.devicePixelRatio || 1, width < 640 ? 1.5 : 1.75),
    );
    renderer.setSize(width, height, false);
    if (home || firstSize) {
      pose(
        distanceFor(null),
        firstSize ? initialPolar : controls.getPolarAngle(),
        firstSize ? initialAzimuth : controls.getAzimuthalAngle(),
        targetHeight(null),
      );
    } else if (currentFloor !== null) {
      pose(
        distanceFor(currentFloor) * zoomFactor,
        controls.getPolarAngle(),
        controls.getAzimuthalAngle(),
        targetHeight(currentFloor),
      );
    }
    controls.update();
    needsRender = true;
  }

  const observer = new ResizeObserver(resize);
  observer.observe(container);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    needsRender = true;
  });
  intersection.observe(container);
  canvas.addEventListener("keydown", handleKey);
  canvas.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab;";
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "group");
  canvas.setAttribute(
    "aria-label",
    "3D model of Aincrad. Use the arrow keys to orbit, plus and minus to zoom, and Home to reset.",
  );
  container.append(canvas);
  resize();
  renderer.render(scene, camera);

  function tick(_time: number, delta: number) {
    if (!visible || document.hidden) return;
    if (!rotating && !moving && !opening && !needsRender && !dampingPending)
      return;
    if (window.scrollY !== previousScroll) {
      previousScroll = window.scrollY;
      lastScrollTime = _time;
    }
    if (_time - lastScrollTime < 0.16) return;
    controls.autoRotate = rotating && !moving;
    if (!moving) dampingPending = controls.update(Math.min(delta / 1000, 0.06));
    if (!needsRender) return;
    renderer.render(scene, camera);
    needsRender = false;
  }
  gsap.ticker.add(tick);
  return {
    setFloor,
    returnFromChamber(floor) {
      camera.zoom = 1.5;
      camera.updateProjectionMatrix();
      pose(
        floorRadius(floor) + 0.17,
        Math.PI / 2,
        controls.getAzimuthalAngle(),
        floorHeight(floor) + 0.053,
      );
      setFloor(floor);
    },
    flyToFloor(floor, throughShell) {
      return new Promise<void>((resolve) => {
        // A heavily throttled frame clock can stretch a GSAP tween. Finish
        // the flight at its destination so it cannot hold the doorway shut.
        let deadline: number | undefined;
        setFloor(
          floor,
          true,
          () => {
            window.clearTimeout(deadline);
            resolve();
          },
          throughShell,
        );
        const flight = moving;
        if (flight)
          deadline = window.setTimeout(
            () => flight.progress(1),
            flight.duration() * 1000 + 100,
          );
      });
    },
    setPresented(enabled) {
      controls.enabled = enabled;
      gsap.ticker.remove(tick);
      if (enabled) {
        // Leave room to see the next approach, even if the floors are adjacent.
        if (currentFloor !== null && !cutaway && camera.zoom > 1) {
          camera.zoom = 1;
          camera.updateProjectionMatrix();
          pose(
            distanceFor(currentFloor),
            controls.getPolarAngle(),
            controls.getAzimuthalAngle(),
            targetHeight(currentFloor),
          );
        }
        needsRender = true;
        gsap.ticker.add(tick);
      }
    },
    zoom,
    setCutaway,
    reset: () => {
      setCutaway(false);
      setFloor(null);
    },
    setRotating(enabled) {
      rotating = enabled;
      needsRender = true;
    },
    destroy() {
      gsap.ticker.remove(tick);
      moving?.kill();
      opening?.kill();
      observer.disconnect();
      intersection.disconnect();
      canvas.removeEventListener("keydown", handleKey);
      controls.removeEventListener("start", interrupted);
      controls.removeEventListener("change", changed);
      controls.dispose();
      ringGeometry.dispose();
      ringMaterial.dispose();
      sun.shadow.dispose();
      model.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

export function mountViewer(container: HTMLElement): AincradViewer {
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  let active: Actions | undefined;
  let selected: number | null = null;
  let rotating = !matchMedia("(pointer: coarse)").matches;
  let orbitChosen = false;
  let cutaway = false;
  let presented = true;
  let cleanupCanvas: (() => void) | undefined;

  function announce(state: ViewState) {
    container.dataset.viewerState = state;
    container.dispatchEvent(
      new CustomEvent("aincrad:viewer-state", {
        bubbles: true,
        detail: { state },
      }),
    );
  }
  function setFloor(floor: number | null) {
    selected =
      floor === null || !Number.isFinite(floor)
        ? null
        : Math.max(1, Math.min(100, Math.round(floor)));
    active?.setFloor(selected);
    container.dispatchEvent(
      new CustomEvent("aincrad:floor-change", {
        bubbles: true,
        detail: { floor: selected },
      }),
    );
  }
  function setCutaway(enabled: boolean) {
    if (cutaway === enabled) return;
    cutaway = enabled;
    active?.setCutaway(enabled);
    container.dispatchEvent(
      new CustomEvent("aincrad:cutaway", {
        bubbles: true,
        detail: { enabled },
      }),
    );
  }
  function reset() {
    setCutaway(false);
    setFloor(null);
  }
  function release() {
    cleanupCanvas?.();
    cleanupCanvas = undefined;
    active?.destroy();
    active = undefined;
  }
  function refresh() {
    release();
    setCutaway(false);
    if (preference.matches) {
      announce("reduced-motion");
      return;
    }
    if (!presented) return;
    const canvas = document.createElement("canvas");
    try {
      const gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: !matchMedia("(pointer: coarse)").matches,
        powerPreference: "high-performance",
      });
      if (!gl) {
        announce("unavailable");
        return;
      }
      const debug = gl.getExtension("WEBGL_debug_renderer_info");
      const device = debug
        ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
        : "";
      if (!orbitChosen)
        rotating =
          !matchMedia("(pointer: coarse)").matches &&
          !/swiftshader|llvmpipe|softpipe|basic render driver|software rasterizer/i.test(
            device,
          );
      active = startRenderer(container, canvas, gl, reset, rotating);
      container.dispatchEvent(
        new CustomEvent("aincrad:rotation", {
          bubbles: true,
          detail: { enabled: rotating },
        }),
      );
    } catch {
      canvas.remove();
      announce("unavailable");
      return;
    }
    const lost = () => {
      release();
      setCutaway(false);
      announce("unavailable");
    };
    canvas.addEventListener("webglcontextlost", lost);
    cleanupCanvas = () => canvas.removeEventListener("webglcontextlost", lost);
    active.setRotating(rotating);
    if (selected !== null) active.setFloor(selected);
    announce("ready");
  }
  preference.addEventListener("change", refresh);
  refresh();
  return {
    get available() {
      return Boolean(active);
    },
    setFloor,
    setCutaway,
    returnFromChamber(floor) {
      setCutaway(false);
      selected = floor;
      active?.returnFromChamber(floor);
    },
    flyToFloor(floor, throughShell) {
      setCutaway(false);
      selected = floor;
      return active?.flyToFloor(floor, throughShell) ?? Promise.resolve();
    },
    setPresented(enabled) {
      if (enabled === presented) return;
      presented = enabled;
      if (active) active.setPresented(enabled);
      else if (enabled && !preference.matches) refresh();
    },
    reset,
    zoom: (direction) => active?.zoom(direction),
    setRotating(enabled) {
      orbitChosen = true;
      rotating = enabled;
      active?.setRotating(enabled);
    },
    destroy() {
      preference.removeEventListener("change", refresh);
      release();
      delete container.dataset.viewerState;
    },
  };
}
