import * as THREE from "three";
import type { ChamberWorld } from "./raid-chamber";
import { createFuscus } from "./fuscus";
import { StoneBatch, stoneMap, inlay, type Point } from "./fuscus-stone";

type FloorPoint = [number, number];
const centreZ = -3,
  radius = 18.8,
  bays = 16,
  front = centreZ + radius;
const stairs = (z: number) =>
  0.19 * Math.min(5, Math.max(0, Math.floor((z - 11.8) / 0.81) + 1));
const paths: FloorPoint[][] = [];
// The two sides of the floor meet at a staggered central seam. These same
// paths drive both the painted inlay and the player's contact with it.
for (const s of [-1, 1]) {
  for (let i = 0; i < 4; i++) {
    const k = i * 2.55;
    paths.push([
      [s * (1.2 + k), 14],
      [s * (1.2 + k), 5.2 + k * 0.48],
      [s * (3.6 + k), 2.8 + k * 0.48],
      [s * (3.6 + k), -2.6],
      [s * (6.3 + k), -5.3],
      [s * (6.3 + k), -11.1],
      [s * (2.1 + k), -15.3],
      [s * (2.1 + k), -20.4],
    ]);
  }
}
paths.push([
  [-9, 5.45],
  [-4.45, 5.45],
  [-2.2, 3.2],
  [2.2, 3.2],
  [4.45, 5.45],
  [9, 5.45],
]);

// This branch crosses the open paving in front of the rapier, so the next
// active seam is visible even in the narrow phone viewport.
paths.push([
  [-9, -3.4],
  [-5.8, -3.4],
  [-3.8, -1.4],
  [0.1, -1.4],
  [1.35, -0.15],
  [5.15, -0.15],
  [7.15, -2.15],
  [9.7, -2.15],
]);

function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return element.getContext("2d")!;
}
function texture(c: CanvasRenderingContext2D) {
  const map = new THREE.CanvasTexture(c.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function paving() {
  const c = canvas(1280, 1536),
    light = canvas(1280, 1536);
  for (const ctx of [c, light]) {
    ctx.scale(1280 / 40, 1536 / 52);
    ctx.translate(20, 24);
  }
  c.fillStyle = "#222a3e";
  c.fillRect(-20, -24, 40, 52);
  let seed = 507;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let row = 0; row < 28; row++)
    for (let col = -1; col < 15; col++) {
      const x = -20 + col * 3.04 + (row % 2) * 1.26,
        z = -24 + row * 1.95,
        v = Math.floor(random() * 15);
      c.fillStyle = `rgb(${62 + v},${70 + v},${87 + v})`;
      c.fillRect(x + 0.016, z + 0.015, 3.006, 1.923);
      c.fillStyle = "rgba(177,186,210,.36)";
      c.fillRect(x + 0.03, z + 0.03, 2.98, 0.02);
      if (random() < 0.61) {
        const start = x + random() * 2.5;
        c.strokeStyle = "rgba(13,18,30,.54)";
        c.lineWidth = 0.015;
        c.beginPath();
        c.moveTo(start, z + 0.01);
        c.lineTo(start - 0.14, z + 0.28);
        c.lineTo(start + 0.13, z + 0.48);
        c.lineTo(start + 0.06, z + 0.65);
        c.lineTo(start + 0.4, z + 1.02);
        c.stroke();
      }
    }
  for (let i = 0; i < 14000; i++) {
    c.fillStyle =
      random() > 0.42 ? "rgba(15,18,32,.12)" : "rgba(219,223,233,.16)";
    c.fillRect(
      random() * 40 - 20,
      random() * 52 - 24,
      0.01 + random() * 0.15,
      0.012 + random() * 0.017,
    );
  }
  function pool(x: number, z: number, rx: number, rz: number, paint: string) {
    c.save();
    c.translate(x, z);
    c.scale(rx, rz);
    const wash = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    wash.addColorStop(0, paint);
    wash.addColorStop(1, "transparent");
    c.fillStyle = wash;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    pool(
      Math.sin(a) * 16.1,
      centreZ + Math.cos(a) * 16.1,
      2.8,
      2.1,
      "rgba(101,145,251,.5)",
    );
  }
  pool(1, -6, 4.1, 2.3, "rgba(16,22,44,.89)");
  pool(-5, -5, 2.9, 1.8, "rgba(12,17,29,.95)");
  light.fillStyle = "black";
  light.fillRect(-20, -24, 40, 52);
  // Light reflected from the flutes breaks into short strokes on the slate.
  for (let i = 0; i < 1440; i++) {
    const a = random() * Math.PI * 2,
      r = 12.3 + random() * 5.5;
    const x = r * Math.sin(a),
      z = centreZ + r * Math.cos(a);
    light.fillStyle = `rgba(43,75,167,${0.07 + random() * 0.32})`;
    light.fillRect(x, z, 0.035 + random() * 0.28, 0.014 + random() * 0.05);
  }
  for (let i = 0; i < 14; i++) {
    const a = i * 2.399,
      x = -5 + Math.sin(a) * 1.12,
      z = -3.95 + Math.cos(a) * 0.91,
      end = 1.28 + (i % 4) * 0.22;
    c.strokeStyle = i % 3 ? "#20283b" : "#111e36";
    c.lineWidth = 0.025 + 0.015 * (i % 3);
    c.beginPath();
    c.moveTo(x, z);
    c.lineTo(x + Math.sin(a) * 0.63, z + Math.cos(a) * 0.72);
    c.lineTo(x + Math.sin(a + 0.26) * end, z + Math.cos(a + 0.26) * end);
    c.stroke();
  }
  for (const path of paths) {
    for (const [ctx, width, colour] of [
      [c, 0.16, "#222c42"],
      [light, 0.2, "#0b234b"],
      [light, 0.105, "#1469bf"],
      [light, 0.042, "#69dffb"],
    ] as const) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.lineJoin = "bevel";
      ctx.beginPath();
      path.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z)));
      ctx.stroke();
    }
  }
  return { map: texture(c), emissiveMap: texture(light) };
}

function crossing(x: number, z: number) {
  if (z > 11.5 || z < -19) return false;
  for (const path of paths)
    for (let i = 1; i < path.length; i++) {
      const [bx, bz] = path[i];
      const [ax, az] = path[i - 1],
        dx = bx - ax,
        dz = bz - az;
      const t = THREE.MathUtils.clamp(
        ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz),
        0,
        1,
      );
      if ((x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2 < 0.22 ** 2)
        return true;
    }
  return false;
}
function halo() {
  const ctx = canvas(128, 128),
    g = ctx.createRadialGradient(64, 64, 1, 64, 64, 63);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.17, "rgba(255,255,255,.74)");
  g.addColorStop(0.5, "rgba(255,255,255,.17)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return texture(ctx);
}
function rapier(camera: THREE.PerspectiveCamera) {
  const grip = new THREE.Group();
  camera.add(grip);
  const blade = new THREE.MeshStandardMaterial({
    color: 0xabcbea,
    metalness: 0.52,
    roughness: 0.22,
    emissive: 0x17273d,
  });
  const guard = new THREE.MeshStandardMaterial({
    color: 0xbac0cf,
    metalness: 0.42,
    roughness: 0.3,
  });
  const glove = new THREE.MeshStandardMaterial({
    color: 0x412e38,
    roughness: 0.91,
  });
  const cuff = new THREE.MeshStandardMaterial({
    color: 0x91363d,
    roughness: 0.85,
  });
  const metal = new StoneBatch();
  metal.loft(
    blade,
    [
      [0.02, 0.021, 0.012],
      [0.13, 0.018, 0.011],
      [0.52, 0.011, 0.007],
      [0.86, 0.0005, 0.0005],
    ],
    4,
    0,
  );
  metal.loft(
    guard,
    [
      [-0.026, 0.045, 0.032],
      [-0.012, 0.071, 0.055],
      [0.01, 0.046, 0.035],
      [0.037, 0.018, 0.015],
    ],
    12,
  );
  inlay(
    metal,
    guard,
    [
      [-0.057, 0, 0],
      [-0.086, -0.034, 0.008],
      [-0.098, -0.108, 0.01],
      [-0.065, -0.165, 0],
      [-0.012, -0.184, 0],
    ],
    0.006,
  );
  metal.loft(
    glove,
    [
      [-0.19, 0.022, 0.018],
      [-0.15, 0.043, 0.034],
      [-0.05, 0.044, 0.035],
      [-0.028, 0.029, 0.026],
    ],
    9,
  );
  metal.loft(
    cuff,
    [
      [-0.41, 0.093, 0.066, -0.015, 0.024],
      [-0.23, 0.057, 0.048],
      [-0.157, 0.047, 0.04],
    ],
    8,
  );
  metal.finish(grip, false);
  grip.scale.setScalar(0.86);
  return grip;
}

export function createFuscusRoom(
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  asuna: boolean,
  events: { announce(message: string): void; redraw(): void },
): ChamberWorld {
  scene.background = new THREE.Color(0x0a1026);
  scene.fog = new THREE.FogExp2(0x17264b, 0.025);
  scene.add(camera);
  const grain = stoneMap(events.redraw);
  const stone = (colour: number, emissive: number = 0x02040a) =>
    new THREE.MeshStandardMaterial({
      map: grain,
      color: colour,
      roughness: 0.78,
      metalness: 0.15,
      emissive,
      side: THREE.DoubleSide,
    });
  const slate = stone(0x444c68),
    iron = stone(0x282e49),
    edge = stone(0x637493),
    doorstone = stone(0x514657),
    bronze = stone(0x826855);
  const basic = (colour: number) =>
    new THREE.MeshBasicMaterial({
      color: colour,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
  const indigo = basic(0x3447a8),
    blue = basic(0x557fed),
    ice = basic(0x82d9ff);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 52),
    new THREE.MeshStandardMaterial({
      ...paving(),
      emissive: 0xffffff,
      emissiveIntensity: 1.25,
      bumpMap: grain,
      bumpScale: 0.055,
      roughness: 0.66,
      metalness: 0.2,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const vault = new StoneBatch();
  const bloom = canvas(64, 4);
  const softness = bloom.createLinearGradient(0, 0, 64, 0);
  for (const [t, a] of [
    [0, 0],
    [0.25, 0.05],
    [0.42, 0.31],
    [0.5, 0.62],
    [0.58, 0.31],
    [0.75, 0.05],
    [1, 0],
  ])
    softness.addColorStop(t, `rgba(72,119,255,${a})`);
  bloom.fillStyle = softness;
  bloom.fillRect(0, 0, 64, 4);
  const spill = new THREE.MeshBasicMaterial({
    map: texture(bloom),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  function lightRibbon(curve: Point[], dx: number, dz: number) {
    const verts: number[] = [],
      uv: number[] = [],
      indices: number[] = [];
    curve.forEach(([x, y, z], i) => {
      verts.push(x - dx, y, z - dz, x + dx, y, z + dz);
      uv.push(0, 0, 1, 0);
      if (i) {
        const n = 2 * i;
        indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    vault.add(spill, g);
    g.dispose();
  }
  const width = 2 * radius * Math.tan(Math.PI / bays);
  // A ring of fluted wall bays. The ribs break inwards at the shoulder and
  // continue across the soffit, as seen behind the raiders in the blue phase.
  for (let i = 0; i < bays; i++) {
    const angle = (i * Math.PI * 2) / bays,
      s = Math.sin(angle),
      c = Math.cos(angle);
    const point = (u: number, y: number, r: number): Point => [
      s * r + c * u,
      y,
      centreZ + c * r - s * u,
    ];
    const block = (
      m: THREE.Material,
      u: number,
      y: number,
      r: number,
      w: number,
      h: number,
      d: number,
    ) => vault.box(m, point(u, y, r), [w, h, d], [0, angle, 0]);
    if (i !== 0) {
      block(iron, 0, 4.9, radius + 0.34, width + 0.19, 9.8, 0.77);
      block(edge, 0, 0.19, radius - 0.13, width + 0.16, 0.38, 0.51);
      block(slate, 0, 4.34, radius - 0.1, width + 0.1, 0.34, 0.55);
    } else {
      for (const side of [-1, 1])
        block(
          iron,
          side * (width / 4 + 1.46),
          3.1,
          radius + 0.22,
          width / 2 - 2.92,
          6.2,
          0.78,
        );
    }
    block(iron, 0, 8.72, radius - 0.1, width + 0.15, 4.72, 1.13);
    for (let j = 0; j < 13; j++) {
      const u = ((j + 0.5) / 13 - 0.5) * width;
      const bottom = i === 0 && Math.abs(u) < 3.1 ? 6.55 : 0.32;
      const seg: Point[] = [
        point(u, bottom, radius - 0.3),
        point(u, Math.max(4.0, bottom + 0.06), radius - 0.3),
        point(u, Math.max(4.62, bottom + 0.3), radius - 0.66),
        point(u, 8.72, radius - 0.66),
        point(u, 10.42, radius - 2.05),
        point(u * 0.94, 10.43, radius - 3.33),
        point(u * 0.82, 10.84, radius - 4.85),
      ];
      inlay(vault, slate, seg, 0.115);
      const conduit = seg.map(([x, y, z]): Point => [
        x - 0.14 * s,
        y,
        z - 0.14 * c,
      ]);
      inlay(vault, blue, conduit, 0.047);
      inlay(
        vault,
        j % 5 === 0 ? ice : blue,
        conduit.map(([x, y, z]) => [x - 0.051 * s, y, z - 0.051 * c]),
        0.021,
      );
      lightRibbon(
        conduit.map(([x, y, z]) => [x - 0.083 * s, y - 0.014, z - 0.083 * c]),
        c * 0.23,
        -s * 0.23,
      );
    }
    block(slate, 0, 10.82, radius - 2.9, width * 0.87, 0.55, 2.5);
    if (i % 2 === 0 && i !== 0)
      block(edge, 0, 0.49, radius - 0.23, width * 0.81, 0.15, 0.57);
  }
  for (let arm = 0; arm < 8; arm++)
    for (let lane = 0; lane < 4; lane++) {
      const theta = (arm * Math.PI) / 4,
        c = Math.cos(theta),
        s = Math.sin(theta),
        l = 0.28 + lane * 0.52;
      const path: Point[] = [
        [l, 3.3],
        [l, 6.4],
        [l + 1.32, 7.72],
        [l + 1.32, 11.5],
        [l + 2.07, 12.25],
        [l + 2.07, 14.0],
      ].map(([x, z]) => [x * c + z * s, 10.96, z * c - x * s + centreZ]);
      inlay(vault, blue, path, 0.028);
    }
  // Paired stepped bands above the mask turn into the overhead network.
  for (const side of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const x = 0.9 + i * 0.83,
        h = 5.2 + i * 0.64,
        z = -20.62;
      const groove: Point[] = [
        [side * (x + 0.62), 1.16, z],
        [side * x, 2.15, z],
        [side * x, h, z],
        [side * (x + 0.86), h + 1.22, z],
        [side * (x + 3.65), h + 1.22, z],
        [side * (x + 5.25), h + 2.7, z + 1.15],
        [side * (x + 5.25), 10.68, z + 4.0],
        [side * (x + 3.2), 11.13, -9.4],
        [side * (x + 0.07), 11.13, -6.4],
      ];
      inlay(vault, iron, groove, 0.137);
      inlay(
        vault,
        blue,
        groove.map(([a, b, d]) => [a, b - 0.04, d + 0.11]),
        0.037,
      );
    }
  const roof = new THREE.Mesh(
    new THREE.CylinderGeometry(19.9, 19.9, 0.51, bays),
    iron,
  );
  roof.position.set(0, 11.57, centreZ);
  scene.add(roof);
  // The approach is a raised stone passage with an actual doorway and steps.
  for (let i = 0; i < 5; i++) {
    const z = 11.8 + i * 0.81,
      h = 0.19 * (i + 1);
    vault.box(i % 2 ? slate : edge, [0, h / 2, z + 0.405], [6.24, h, 0.81]);
  }
  vault.box(slate, [0, 0.45, 21.95], [6.35, 0.99, 12.25]);
  for (const side of [-1, 1]) {
    vault.box(doorstone, [side * 3.47, 3.82, 21.9], [0.81, 6.3, 12.9]);
    for (let j = 0; j < 5; j++) {
      const z = 15.85 + j * 2.68;
      vault.box(slate, [side * 3.15, 3.1, z], [0.53, 4.7, 0.57]);
      vault.box(bronze, [side * 3.08, 5.33, z], [0.73, 0.29, 0.76]);
      vault.box(iron, [side * 3.08, 0.99, z], [0.76, 0.47, 0.75]);
    }
    vault.box(edge, [side * 3.04, 3.34, front], [0.59, 5.9, 1.03]);
    vault.box(
      iron,
      [side * 2.91, 6.12, front],
      [0.77, 0.52, 1.1],
      [0, 0, side * 0.24],
    );
  }
  vault.box(slate, [0, 6.45, front], [6.7, 0.7, 1.16]);
  vault.box(iron, [0, 6.95, 22], [7.48, 0.47, 13]);
  const doors: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const leaf = new THREE.Group();
    leaf.position.set(side * 2.87, 0.95, front + 0.12);
    const door = new StoneBatch(),
      cx = -side * 1.43;
    door.box(iron, [cx, 2.61, 0], [2.85, 5.21, 0.34]);
    door.box(doorstone, [cx, 2.61, 0.18], [2.55, 4.89, 0.13]);
    for (const x of [0.15, 2.68])
      door.box(bronze, [-side * x, 2.63, 0.27], [0.064, 4.73, 0.08]);
    for (const y of [0.42, 4.83])
      door.box(bronze, [cx, y, 0.25], [2.63, 0.064, 0.075]);
    inlay(
      door,
      indigo,
      [
        [cx, 1.1, 0.27],
        [cx - side * 0.64, 2.42, 0.27],
        [cx, 3.9, 0.27],
        [cx + side * 0.64, 2.42, 0.27],
        [cx, 1.1, 0.27],
      ],
      0.031,
    );
    door.finish(leaf);
    scene.add(leaf);
    doors.push(leaf);
  }
  vault.finish(scene);

  const { head, hand } = createFuscus(grain);
  const headX = 1.0,
    headZ = -7.6,
    handX = -5,
    handZ = -3.95;
  head.position.set(headX, 4.15, headZ);
  head.scale.setScalar(1.66);
  head.rotation.y = -0.15;
  hand.position.set(handX, 2.32, handZ);
  hand.rotation.set(-0.33, 0.38, -0.33);
  hand.scale.setScalar(1.21);
  scene.add(head, hand);
  const auraMap = halo();
  // Low, uneven dust at the breach. It fades on all four sides so the visitor
  // can walk around the plume without ever seeing the edge of a card.
  const vapour = canvas(192, 96),
    cloudPixels = vapour.createImageData(192, 96);
  for (let y = 0; y < 96; y++)
    for (let x = 0; x < 192; x++) {
      const u = (x - 96) / 96,
        v = (y - 53) / 44;
      const density =
        Math.exp(-3.7 * u * u - 3.6 * v * v) *
        Math.min(1, (1 - Math.abs(u)) * 5);
      const curl =
        0.53 +
        0.21 * Math.sin(x * 0.092 + 1.9 * Math.sin(y * 0.11)) +
        0.13 * Math.sin(y * 0.15 + x * 0.061) +
        0.08 * Math.cos(x * 0.25 - y * 0.22);
      cloudPixels.data.set(
        [145, 169, 216, Math.round(255 * density * curl)],
        4 * (y * 192 + x),
      );
    }
  vapour.putImageData(cloudPixels, 0, 0);
  const smoke = new THREE.SpriteMaterial({
    map: texture(vapour),
    color: 0x9fbcee,
    opacity: 0.65,
    transparent: true,
    depthWrite: false,
  });
  for (const [x, y, z, w, h] of [
    [handX, 0.37, handZ + 0.52, 5.7, 1.75],
    [handX - 0.84, 0.76, handZ - 0.15, 3.8, 2.65],
    [5, 0.54, -12, 8.3, 1.86],
    [-8, 0.36, -14, 6.1, 1.55],
  ]) {
    const plume = new THREE.Sprite(smoke);
    plume.position.set(x, y, z);
    plume.scale.set(w, h, 1);
    scene.add(plume);
  }
  function glow(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    colour: number,
    opacity: number,
  ) {
    const mat = new THREE.SpriteMaterial({
      map: auraMap,
      color: colour,
      opacity,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(w, h, 1);
    scene.add(sprite);
    return sprite;
  }
  glow(headX, 3.85, headZ - 0.85, 8.2, 7, 0x275bd3, 0.25);
  const bridgeGlow = glow(0, 0, 0, 1.06, 0.9, 0x149eff, 0.86);
  head.add(bridgeGlow);
  bridgeGlow.position.set(0, -0.025, 1.34);
  for (const s of [-1, 1]) {
    const eyeGlow = glow(0, 0, 0, 0.58, 0.43, 0xff209d, 0.47);
    head.add(eyeGlow);
    eyeGlow.position.set(s * 0.63, 0.18, 0.998);
  }
  for (const [x, z] of [
    [-11, -12],
    [11, -13],
    [-13, 4],
    [12, 5],
    [1, -17],
  ])
    glow(x, 0.53, z, 6.5, 1.48, 0x486ed6, 0.24);
  const shaft = new THREE.PointLight(0x6ca1ff, 126, 25, 2);
  shaft.position.set(-4, 7, 2);
  const sideLight = new THREE.PointLight(0x6671ff, 159, 25, 2);
  sideLight.position.set(7.6, 6.4, -9.6);
  const porch = new THREE.PointLight(0xffbd88, 80, 17, 2);
  porch.position.set(-1.5, 4.6, 20.1);
  const sun = new THREE.DirectionalLight(0xc6d6ff, 2.04);
  sun.position.set(-8, 11, 4);
  sun.target.position.set(0, 1, -6);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -13,
    right: 13,
    top: 12,
    bottom: -12,
    near: 0.5,
    far: 38,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.035;
  scene.add(
    new THREE.HemisphereLight(0xb0c9ff, 0x665375, 1.1),
    shaft,
    sideLight,
    porch,
    sun,
    sun.target,
  );

  // A crossing fixes the warning to that tile. One fist answers after a short
  // delay, allowing the visitor to move away and see it from another angle.
  const target = new THREE.Group(),
    mark = new StoneBatch();
  const ring = new THREE.RingGeometry(0.95, 1.015, 64),
    band = new THREE.RingGeometry(1.2, 1.23, 64);
  mark.add(ice, ring, [0, 0.032, 0], [1, 1, 1], [-Math.PI / 2, 0, 0]);
  mark.add(blue, band, [0, 0.031, 0], [1, 1, 1], [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    mark.box(
      ice,
      [Math.sin(a) * 1.1, 0.031, Math.cos(a) * 1.1],
      [0.051, 0.018, 0.14],
      [0, a, 0],
    );
  }
  ring.dispose();
  band.dispose();
  mark.finish(target, false);
  scene.add(target);
  target.visible = false;
  const strike = hand.clone();
  strike.visible = false;
  strike.scale.setScalar(0.78);
  strike.rotation.set(-0.15, -0.5, 0.18);
  scene.add(strike);
  const scree = new StoneBatch(),
    shard = new THREE.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 28; i++) {
    const a = i * 2.399,
      r = 1.12 + (i % 7) * 0.23,
      sz = 0.075 + (i % 6) * 0.062;
    scree.add(
      i % 3 ? slate : edge,
      shard,
      [handX + Math.sin(a) * r, sz * 0.25, handZ + Math.cos(a) * r],
      [sz * 1.35, sz * 0.61, sz],
      [i * 0.7, a, i * 0.37],
    );
  }
  const dust = new THREE.Group(),
    fragments = new StoneBatch();
  for (let i = 0; i < 17; i++) {
    const a = i * 2.399,
      r = 0.92 + (i % 5) * 0.11,
      sz = 0.041 + (i % 4) * 0.021;
    fragments.add(
      i % 4 ? edge : blue,
      shard,
      [Math.sin(a) * r, 0.17 + (i % 8) * 0.164, Math.cos(a) * r],
      [sz * 0.9, sz * 1.3, sz],
      [a, i * 0.62, 0.31 * i],
    );
  }
  shard.dispose();
  scree.finish(scene);
  fragments.finish(dust, false);
  scene.add(dust);
  dust.position.set(handX, 0, handZ);
  const rapierGrip = asuna ? rapier(camera) : undefined;
  const arrival = asuna
    ? { x: 2.6, z: 5.3, pitch: 0.118, yaw: 0.134 }
    : { x: -1.95, z: 7.35, pitch: 0.117, yaw: -0.136 };
  let contact = false,
    armed = false,
    released = false,
    age = 0,
    cooldown = 0,
    walkedX = arrival.x,
    walkedZ = arrival.z;
  function reset() {
    target.visible = false;
    strike.visible = false;
    armed = false;
    released = false;
    age = 0;
    contact = false;
    cooldown = 0;
    walkedX = arrival.x;
    walkedZ = arrival.z;
    hand.position.set(handX, 2.32, handZ);
  }
  const ground = (x: number, z: number) =>
    Math.abs(x) <= 3.12 ? stairs(z) : 0;
  function clearAt(x: number, z: number, height: number) {
    if (z > front - 0.55 && Math.abs(x) > 2.63) return false;
    if (Math.abs(ground(x, z) - height) > 0.3) return false;
    if (z <= front - 0.98 || Math.abs(x) > 2.63) {
      for (let i = 0; i < bays; i++) {
        const a = (i * 2 * Math.PI) / bays;
        if (x * Math.sin(a) + (z - centreZ) * Math.cos(a) > radius - 0.96)
          return false;
      }
    }
    if (Math.hypot(x - handX, z - handZ) < 1.83) return false;
    if (
      strike.visible &&
      Math.hypot(x - strike.position.x, z - strike.position.z) < 1.29
    )
      return false;
    return true;
  }
  function update(
    time: number,
    view: THREE.PerspectiveCamera,
    dt: number,
    reduced: boolean,
    canExplore: boolean,
  ) {
    const { x, z } = view.position;
    const moved = Math.hypot(walkedX - x, walkedZ - z) > 0.01;
    const crossed = moved ? crossing(x, z) : contact;
    cooldown = Math.max(0, cooldown - dt);
    if (
      canExplore &&
      moved &&
      !contact &&
      !armed &&
      cooldown === 0 &&
      (crossed || crossing((x + walkedX) / 2, (z + walkedZ) / 2))
    ) {
      target.position.set(x, 0, z);
      events.announce("A blue circle marks the stone underfoot. Step aside.");
      target.visible = true;
      armed = true;
      released = false;
      age = 0;
    }
    contact = crossed;
    walkedX = x;
    walkedZ = z;
    if (armed) {
      const distance = Math.hypot(x - target.position.x, z - target.position.z);
      if (!released && distance > 1.67) {
        released = true;
        events.announce("A stone fist rises from the marked tile.");
        age = 0;
      }
      age += dt;
      target.scale.setScalar(
        reduced ? 1 : 1 + 0.08 * Math.sin(Math.min(1, age / 0.8) * Math.PI),
      );
      if (released && (reduced ? distance > 5.5 : age > 3.75)) {
        armed = false;
        released = false;
        target.visible = false;
        cooldown = 0.45;
      }
    }
    const rise =
      armed && released
        ? reduced
          ? 1
          : THREE.MathUtils.smootherstep(age, 0, 0.6) *
            (1 - THREE.MathUtils.smootherstep(age, 2.3, 3.6))
        : 0;
    if (strike.visible !== rise > 0.04) events.redraw();
    strike.visible = rise > 0.04;
    strike.position.set(
      target.position.x,
      -1.85 + rise * 3.05,
      target.position.z,
    );
    // Enter an apparently empty vault. The mask and knuckles clear the tiles
    // as the visitor descends the steps. A still or manual entry starts here.
    const reveal =
      canExplore || reduced
        ? 1
        : THREE.MathUtils.smootherstep(18.5 - z, 0, 18.5 - arrival.z);
    hand.position.y = THREE.MathUtils.lerp(-2.8, 2.32, reveal) + rise * 0.23;
    dust.position.y = reduced ? 0 : 0.047 * Math.sin(time * 1.23);
    hand.rotation.z = -0.33 + 0.045 * rise;
    head.position.y =
      THREE.MathUtils.lerp(-2.65, 4.15, reveal) +
      (reduced ? 0 : 0.091 * Math.sin(time * 0.78));
    head.rotation.y = -0.15 + (reduced ? 0 : 0.09 * Math.sin(time * 0.37));
    if (rapierGrip) {
      const halfHeight =
        Math.tan(THREE.MathUtils.degToRad(view.fov / 2)) * 0.62;
      rapierGrip.position.set(
        halfHeight * view.aspect * 0.75,
        -halfHeight * 0.77,
        -0.62,
      );
      rapierGrip.rotation.set(-1.25, 0, 0.29);
    }
  }
  return {
    name: "Fuscus’s chamber",
    eyeHeight: 1.58,
    arrival,
    halfWidth: radius - 0.75,
    minHorizontalFov: 70,
    back: centreZ - radius + 1.02,
    ground,
    clearAt,
    update,
    reset,
    setGate(t) {
      doors[0].rotation.y = t * Math.PI * 0.51;
      doors[1].rotation.y = -t * Math.PI * 0.51;
    },
  };
}
