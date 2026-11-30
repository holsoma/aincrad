import * as THREE from "three";
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js";
import { illfangCel } from "./illfang-material";

type Point = [number, number, number];
const size = 76;
const span = 6.6;
const origin: Point = [-3.3, -0.55, -3.3];
const step = span / size;

// Paint on the front of the hide. Coordinates below are also the coordinates
// of the sculpture. The unmarked edges of the atlas wrap round the back.
function hidePaint() {
  const canvas = document.createElement("canvas");
  canvas.width = 1536;
  canvas.height = 768;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#a24044";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.translate(384, 768);
  c.scale(768 / span, -768 / span);
  c.translate(0, 0.55);
  let seed = 1729;
  function sample() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  // Broken strokes follow the lay of the short coat. The back occupies the
  // other half of the atlas so the abdominal markings never project through it.
  for (let i = 0; i < 7500; i++) {
    const x = (sample() * 2 - 0.5) * span,
      y = sample() * span - 0.55;
    const localX = x > span / 2 ? x - span : x;
    const length = 0.012 + sample() * 0.045;
    c.strokeStyle =
      sample() > 0.52 ? "rgba(236,145,115,.07)" : "rgba(51,26,43,.09)";
    c.lineWidth = 0.003 + sample() * 0.007;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + length * 0.7 * Math.sin(localX * 1.8 + y * 0.7), y - length);
    c.stroke();
  }
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    // The flank stays in the arm's shadow in the braced pose. Leave narrow
    // red planes along the ribs and a clear edge above the belly marking.
    c.fillStyle = "#542637";
    c.beginPath();
    c.moveTo(0.1, 3.31);
    c.bezierCurveTo(0.41, 3.13, 0.87, 3.14, 1.12, 3.43);
    c.lineTo(1.24, 3.37);
    c.lineTo(1.1, 2.93);
    c.lineTo(0.76, 2.47);
    c.lineTo(0.63, 2.35);
    c.lineTo(0.68, 2.65);
    c.lineTo(0.52, 2.83);
    c.lineTo(0.77, 2.73);
    c.lineTo(0.84, 2.8);
    c.lineTo(0.53, 2.96);
    c.lineTo(0.84, 2.86);
    c.lineTo(0.91, 2.97);
    c.lineTo(0.6, 3.07);
    c.quadraticCurveTo(0.32, 3.09, 0.1, 3.31);
    c.fill();
    c.beginPath();
    c.moveTo(1.31, 3.54);
    c.bezierCurveTo(1.5, 3.19, 1.68, 2.9, 1.97, 2.85);
    c.lineTo(2.02, 2.7);
    c.lineTo(1.81, 2.65);
    c.quadraticCurveTo(1.38, 2.94, 1.31, 3.54);
    c.fill();
    // Broad, broken contours under the chest and thigh, as in the raid close-up.
    c.fillStyle = "rgba(60,21,37,.64)";
    c.beginPath();
    c.moveTo(0.055, 3.42);
    c.bezierCurveTo(0.31, 3.26, 0.74, 3.2, 1.15, 3.42);
    c.bezierCurveTo(0.88, 3.13, 0.5, 3.12, 0.21, 3.23);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(0.51, 1.6);
    c.bezierCurveTo(0.75, 1.38, 0.98, 1.36, 1.25, 1.42);
    c.quadraticCurveTo(1.07, 1.22, 0.87, 1.27);
    c.closePath();
    c.fill();
    // Small painted folds join the pectoral, obliques and quadriceps.
    c.fillStyle = "rgba(62,22,39,.46)";
    for (const [x, y, w, h] of [
      [0.07, 3.29, 0.72, 0.09],
      [0.7, 2.75, 0.24, 0.18],
      [1.17, 1.25, 0.28, 0.1],
      [1.56, 3.13, 0.23, 0.08],
    ]) {
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + w * 0.53, y - 0.065, x + w, y + h);
      c.quadraticCurveTo(x + w * 0.42, y - 0.11, x, y);
      c.fill();
    }
    // Fine creases sit at the lower edge of the sculpted rib cage.
    c.strokeStyle = "#803642";
    c.lineWidth = 0.016;
    for (let i = 0; i < 3; i++) {
      const y = 3.09 - i * 0.13;
      c.beginPath();
      c.moveTo(0.75, y);
      c.quadraticCurveTo(0.89, y + 0.013, 1.04 - i * 0.055, y + 0.15);
      c.stroke();
    }
    // Two broken teal shapes curl around the red diamond on his abdomen.
    c.fillStyle = "#34656d";
    c.beginPath();
    c.moveTo(0.042, 2.92);
    c.bezierCurveTo(0.21, 2.86, 0.6, 2.78, 0.66, 2.55);
    c.quadraticCurveTo(0.69, 2.43, 0.6, 2.36);
    c.lineTo(0.39, 2.2);
    c.lineTo(0.17, 2.16);
    c.quadraticCurveTo(0.33, 2.39, 0.37, 2.54);
    c.quadraticCurveTo(0.28, 2.72, 0.042, 2.92);
    c.fill();
    c.fillStyle = "#284e66";
    c.beginPath();
    c.moveTo(0.018, 2.84);
    c.lineTo(0.18, 2.53);
    c.lineTo(0.035, 2.33);
    c.lineTo(0.066, 2.53);
    c.fill();
    c.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 2;
  return map;
}

/** Blend the muscle volumes before triangulating, so a shoulder and upper arm
 * share the same surface and continuous normals where they meet. */
export function createIllfangAnatomy() {
  const material = illfangCel(hidePaint());
  const surface = new MarchingCubes(size, material, false, false, 42000);
  surface.isolation = 0;
  surface.field.fill(-1);
  function muscle(
    a: Point,
    b: Point,
    width: number,
    depth: number,
    blend = 0.12,
    power = 2,
  ) {
    const pole = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const length = pole.length() / 2;
    pole.normalize();
    const across = new THREE.Vector3(1, 0, 0);
    if (Math.abs(pole.x) > 0.94) across.set(0, 0, 1);
    across.addScaledVector(pole, -across.dot(pole)).normalize();
    const front = across.clone().cross(pole);
    const mid = a.map((v, i) => (v + b[i]) / 2);
    const reach = [0, 1, 2].map(
      (i) =>
        Math.sqrt(
          (pole.getComponent(i) * length) ** 2 +
            (across.getComponent(i) * width) ** 2 +
            (front.getComponent(i) * depth) ** 2,
        ) +
        blend +
        2 * step,
    );
    const lo = mid.map((v, i) =>
      Math.max(1, Math.floor((v - reach[i] - origin[i]) / step)),
    );
    const hi = mid.map((v, i) =>
      Math.min(size - 2, Math.ceil((v + reach[i] - origin[i]) / step)),
    );
    const radius = Math.min(length, width, depth);
    for (let k = lo[2]; k <= hi[2]; k++)
      for (let j = lo[1]; j <= hi[1]; j++)
        for (let i = lo[0]; i <= hi[0]; i++) {
          const x = origin[0] + i * step - mid[0],
            y = origin[1] + j * step - mid[1],
            z = origin[2] + k * step - mid[2];
          const u = (pole.x * x + pole.y * y + pole.z * z) / length;
          const v = (across.x * x + across.y * y + across.z * z) / width;
          const w = (front.x * x + front.y * y + front.z * z) / depth;
          const section =
            power === 2
              ? Math.hypot(u, v, w)
              : (Math.abs(u) ** power +
                  Math.abs(v) ** power +
                  Math.abs(w) ** power) **
                (1 / power);
          const d = (1 - section) * radius;
          const index = i + size * (j + size * k),
            previous = surface.field[index];
          const overlap = Math.max(blend - Math.abs(d - previous), 0);
          surface.field[index] =
            Math.max(d, previous) + (overlap * overlap) / (4 * blend);
        }
  }
  function bake(torso: boolean) {
    surface.update();
    const geom = new THREE.BufferGeometry();
    const positions = surface.geometry
      .getAttribute("position")
      .array.slice(0, surface.count * 3);
    const normals = surface.geometry
      .getAttribute("normal")
      .array.slice(0, surface.count * 3);
    const uv = new Float32Array(surface.count * 2),
      colors = new Float32Array(surface.count * 3);
    for (let i = 0; i < surface.count; i++) {
      const p = i * 3;
      for (let j = 0; j < 3; j++)
        positions[p + j] = ((positions[p + j] + 1) * span) / 2 + origin[j];
      const x = positions[p],
        y = positions[p + 1],
        z = positions[p + 2];
      const face = Math.floor(i / 3) * 9;
      const front =
        normals[face + 2] + normals[face + 5] + normals[face + 8] > 0;
      uv[2 * i] = (x / span + 0.5) * 0.5 + (front ? 0 : 0.5);
      uv[2 * i + 1] = (y - origin[1]) / span;
      // Violet-brown undercoat along the hocks, inner limbs and rib cage.
      const underside = Math.max(
        0,
        -normals[p + 1] /
          (Math.hypot(normals[p], normals[p + 1], normals[p + 2]) || 1),
      );
      const forearm = THREE.MathUtils.smoothstep(Math.abs(x), 1.86, 2.13);
      const soot = torso
        ? 0.13 * Math.max(0, -z) + 0.2 * underside + 0.56 * forearm
        : 0.8 * (1 - THREE.MathUtils.smoothstep(y, 0.5, 1.54)) +
          0.14 * underside;
      const tint = 1 - soot;
      colors.set([tint, tint * (1 - 0.1 * soot), tint * (1 + 0.16 * soot)], p);
    }
    geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geom.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    geom.normalizeNormals();
    geom.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geom.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geom.computeBoundingSphere();
    surface.field.fill(-1);
    surface.normal_cache.fill(0);
    const mesh = new THREE.Mesh(geom, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  // Weight on a bent lead leg. Thighs turn out and hocks turn back in.
  muscle([0, 1.48, -0.16], [0, 2.31, -0.08], 0.84, 0.51);
  for (const s of [-1, 1]) {
    const lead = s < 0 ? 0.48 : -0.18;
    muscle(
      [s * 0.67, 2.03, 0.02 + lead * 0.5],
      [s * 1.31, 1.2, 0.39 + lead],
      0.235,
      0.262,
      0.065,
      2.5,
    );
    muscle(
      [s * 0.28, 2.18, -0.17],
      [s * 1.38, 1.02, 0.24 + lead],
      0.44,
      0.45,
      0.15,
    );
    muscle(
      [s * 0.55, 2.04, 0.06],
      [s * 1.39, 1.15, 0.34 + lead],
      0.37,
      0.35,
      0.11,
    );
    muscle(
      [s * 1.27, 1.47, 0.33 + lead],
      [s * 1.48, 0.9, 0.26 + lead],
      0.3,
      0.31,
    );
    muscle(
      [s * 1.36, 1.35, 0.3 + lead],
      [s * 1.52, 0.38, -0.19 + lead],
      0.25,
      0.22,
    );
    muscle(
      [s * 1.43, 1.02, 0.13 + lead],
      [s * 1.54, 0.52, -0.25 + lead],
      0.26,
      0.23,
    );
    muscle(
      [s * 1.51, 0.7, -0.16 + lead],
      [s * 1.57, 0.11, 0.12 + lead],
      0.17,
      0.19,
    );
    muscle(
      [s * 1.55, 0.18, -0.07 + lead],
      [s * 1.6, 0.15, 0.6 + lead],
      0.29,
      0.15,
    );
    for (let toe = -1; toe <= 1; toe++) {
      const x = s * 1.6 + toe * 0.17,
        z = lead + 0.45 - Math.abs(toe) * 0.05;
      muscle(
        [x - toe * 0.04, 0.16, z - 0.17],
        [x, 0.13, z + 0.17],
        0.11,
        0.1,
        0.065,
      );
    }
  }
  const legs = bake(false);
  muscle([0, 1.75, -0.12], [0, 3.31, 0.06], 0.82, 0.57, 0.2);
  muscle([0, 2.64, 0.04], [0, 4.08, -0.11], 1.16, 0.63, 0.21);
  muscle([0, 3.46, -0.17], [0, 4.39, 0.13], 0.54, 0.4, 0.19);
  for (const s of [-1, 1]) {
    muscle([s * 0.53, 3.19, 0.4], [s * 0.7, 3.88, 0.27], 0.64, 0.45, 0.15, 2.8); // pectoral
    muscle([s * 0.2, 3.74, 0.31], [s * 1.22, 3.72, 0.13], 0.185, 0.25, 0.14);
    muscle(
      [s * 0.24, 2.64, 0.48],
      [s * 0.29, 3.16, 0.48],
      0.267,
      0.205,
      0.065,
      2.55,
    );
    muscle(
      [s * 0.24, 2.31, 0.43],
      [s * 0.27, 2.69, 0.5],
      0.256,
      0.18,
      0.066,
      2.55,
    );
    muscle([s * 0.66, 2.58, -0.15], [s * 1.17, 3.64, -0.26], 0.35, 0.47, 0.15); // latissimus
    muscle([s * 0.19, 4.08, -0.16], [s * 1.27, 3.7, -0.14], 0.26, 0.41, 0.12);
    muscle([s * 0.99, 3.82, -0.15], [s * 1.65, 3.55, 0.13], 0.46, 0.45, 0.1); // deltoid
    const lift = s < 0 ? 0 : 0.13;
    muscle([s * 1.26, 3.55, 0], [s * 1.95, 2.79 + lift, 0.2], 0.37, 0.36);
    muscle(
      [s * 1.42, 3.42, 0.15],
      [s * 1.91, 2.84 + lift, 0.34],
      0.3,
      0.32,
      0.09,
    );
    muscle(
      [s * 1.32, 3.49, -0.21],
      [s * 1.99, 2.72 + lift, 0.03],
      0.24,
      0.27,
      0.1,
    );
    muscle(
      [s * 1.87, 2.61 + lift, 0.06],
      [s * 2.18, 3.13 + lift, 0.66],
      0.28,
      0.3,
      0.16,
    ); // flexed forearm
    muscle(
      [s * 1.96, 2.78 + lift, 0.19],
      [s * 2.2, 3.18 + lift, 0.71],
      0.23,
      0.24,
      0.09,
    );
    for (let rib = 0; rib < 3; rib++)
      muscle(
        [s * 0.54, 3.04 - rib * 0.14, 0.38],
        [s * 0.94, 3.26 - rib * 0.135, 0.12],
        0.095,
        0.13,
        0.065,
      );
  }
  const torso = bake(true);
  surface.geometry.dispose();
  return { torso, legs };
}
