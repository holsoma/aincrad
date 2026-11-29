import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type Point = [number, number, number];
type Section = [x: number, y: number, z: number, width: number, depth: number];
type Surface = "hide" | "metal" | "eye";

const red = 0x963f32;
const darkRed = 0x74342f;
const leather = 0x49332f;
const binding = 0x271e25;
const brass = 0xbb9162;
const bone = 0xead3a1;

/** Elliptical sections follow the spine of a limb. Coordinates are in metres. */
function sweep(sections: Section[], sides = 12) {
  const positions: number[] = [];
  const indices: number[] = [];
  const tangent = new THREE.Vector3();
  const across = new THREE.Vector3();
  const depth = new THREE.Vector3();
  sections.forEach(([x, y, z, width, thick], ring) => {
    const a = sections[Math.max(0, ring - 1)];
    const b = sections[Math.min(sections.length - 1, ring + 1)];
    tangent.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    if (ring === 0 || Math.abs(across.dot(tangent)) > 0.995)
      across.set(
        Math.abs(tangent.x) > 0.93 ? 0 : 1,
        0,
        Math.abs(tangent.x) > 0.93 ? 1 : 0,
      );
    across.addScaledVector(tangent, -across.dot(tangent)).normalize();
    depth.crossVectors(across, tangent);
    for (let i = 0; i < sides; i++) {
      const angle = (i / sides) * Math.PI * 2;
      const r = width * Math.cos(angle);
      const h = thick * Math.sin(angle);
      positions.push(
        x + across.x * r + depth.x * h,
        y + across.y * r + depth.y * h,
        z + across.z * r + depth.z * h,
      );
      if (ring === 0) continue;
      const upper = ring * sides + i;
      const next = ring * sides + ((i + 1) % sides);
      indices.push(
        upper - sides,
        upper,
        next - sides,
        next - sides,
        upper,
        next,
      );
    }
  });
  const last = (sections.length - 1) * sides;
  for (let i = 1; i < sides - 1; i++)
    indices.push(0, i, i + 1, last, last + i + 1, last + i);
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

function bladeProfile(points: number[][], thickness: number, bevel: number) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  const result = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelThickness: bevel,
    bevelSize: bevel,
    curveSegments: 1,
  });
  return result.translate(0, 0, -thickness / 2);
}

/** Build a posed figure with separate moving parts. Geometry is batched by material per joint. */
export function createIllfang() {
  const group = new THREE.Group();
  group.name = "Illfang the Kobold Lord";
  const surfaces = {
    hide: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.87,
      side: THREE.DoubleSide,
    }),
    metal: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.46,
      metalness: 0.53,
      side: THREE.DoubleSide,
    }),
    eye: new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: 0xff8a19,
      emissiveIntensity: 0.9,
      roughness: 0.32,
    }),
  };
  const batches = new Map<THREE.Group, Map<Surface, THREE.BufferGeometry[]>>();
  function joint(
    parent: THREE.Group,
    name: string,
    position: Point = [0, 0, 0],
  ) {
    const part = new THREE.Group();
    part.name = name;
    part.position.set(...position);
    parent.add(part);
    return part;
  }
  function add(
    parent: THREE.Group,
    geo: THREE.BufferGeometry,
    colour: number,
    surface: Surface = "hide",
  ) {
    const geometry = geo.index ? geo.toNonIndexed() : geo;
    if (geometry !== geo) geo.dispose();
    geometry.deleteAttribute("uv");
    geometry.clearGroups();
    const positions = geometry.getAttribute("position");
    const normals = geometry.getAttribute("normal");
    const colours: number[] = [];
    const tint = new THREE.Color(colour);
    const skin = colour === red || colour === darkRed || colour === 0xbd573d;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i),
        y = positions.getY(i),
        z = positions.getZ(i);
      const grain =
        0.033 * Math.sin(6.7 * y + 3.3 * z) +
        0.025 * Math.sin(11 * x + 7.9 * z);
      const flank = skin
        ? 0.18 * Math.abs(normals.getX(i)) +
          0.28 * Math.max(0, -normals.getY(i))
        : 0;
      const value = 0.98 + grain - flank;
      colours.push(
        tint.r * value,
        tint.g * (value + 0.06 * flank),
        tint.b * (value + 0.62 * flank),
      );
    }
    geometry.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(colours, 3),
    );
    if (!batches.has(parent)) batches.set(parent, new Map());
    const bySurface = batches.get(parent)!;
    if (!bySurface.has(surface)) bySurface.set(surface, []);
    bySurface.get(surface)!.push(geometry);
  }
  function form(
    parent: THREE.Group,
    colour: number,
    sections: Section[],
    sides = 12,
    surface: Surface = "hide",
  ) {
    add(parent, sweep(sections, sides), colour, surface);
  }
  function oval(
    parent: THREE.Group,
    colour: number,
    p: Point,
    scale: Point,
    rotation: Point = [0, 0, 0],
    surface: Surface = "hide",
  ) {
    const geo = new THREE.SphereGeometry(1, 16, 10);
    geo
      .scale(...scale)
      .applyQuaternion(
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
      )
      .translate(...p);
    add(parent, geo, colour, surface);
  }
  function plate(
    parent: THREE.Group,
    colour: number,
    points: number[][],
    z: number,
    thick: number,
    surface: Surface = "metal",
  ) {
    add(
      parent,
      bladeProfile(points, thick, 0.012).translate(0, 0, z),
      colour,
      surface,
    );
  }
  function strap(
    parent: THREE.Group,
    points: Point[],
    width: number,
    colour: number,
  ) {
    const pos: number[] = [],
      indices: number[] = [];
    points.forEach(([x, y, z], i) => {
      const a = points[Math.max(0, i - 1)],
        b = points[Math.min(points.length - 1, i + 1)];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const dx = ((b[1] - a[1]) * width) / (2 * len),
        dy = ((a[0] - b[0]) * width) / (2 * len);
      pos.push(x - dx, y - dy, z, x + dx, y + dy, z);
      if (i)
        indices.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    add(parent, geo, colour);
  }

  // Bent knees and raised hocks keep the feet planted under the weight of the chest.
  for (const side of [-1, 1]) {
    const z = side < 0 ? 0.29 : -0.2;
    form(
      group,
      red,
      [
        [side * 0.46, 2.31, -0.03, 0.35, 0.36],
        [side * 0.65, 1.99, 0.02, 0.45, 0.44],
        [side * 0.83, 1.64, 0.14 + z, 0.4, 0.37],
        [side * 0.94, 1.31, 0.22 + z, 0.26, 0.26],
        [side * 0.98, 1.06, 0.03 + z, 0.28, 0.26],
        [side * 1.01, 0.72, -0.16 + z, 0.19, 0.2],
        [side * 1.04, 0.38, -0.06 + z, 0.17, 0.18],
        [side * 1.09, 0.19, 0.1 + z, 0.23, 0.19],
      ],
      16,
    );
    form(group, leather, [
      [side * 1.01, 0.69, -0.16 + z, 0.207, 0.213],
      [side * 1.04, 0.4, -0.07 + z, 0.201, 0.204],
    ]);
    for (const dy of [0, 0.18])
      form(group, binding, [
        [side * 1.03, 0.43 + dy, -0.07 + z - dy * 0.3, 0.211, 0.211],
        [side * 1.03, 0.48 + dy, -0.085 + z - dy * 0.3, 0.21, 0.214],
      ]);
    oval(group, red, [side * 1.09, 0.19, z + 0.16], [0.295, 0.19, 0.39]);
    for (let t = -1; t <= 1; t++) {
      const x = side * 1.09 + t * 0.178,
        toeZ = z + 0.41 - Math.abs(t) * 0.055;
      oval(group, darkRed, [x, 0.128, toeZ], [0.123, 0.118, 0.215]);
      form(
        group,
        bone,
        [
          [x, 0.14, toeZ + 0.1, 0.083, 0.081],
          [x, 0.115, toeZ + 0.2, 0.069, 0.055],
          [x + t * 0.026, 0.046, toeZ + 0.32, 0.006, 0.006],
        ],
        9,
      );
    }
  }
  const tail = joint(group, "Tail", [0, 2.01, -0.32]);
  form(
    tail,
    red,
    [
      [0, 0, 0, 0.3, 0.29],
      [0.08, -0.15, -0.35, 0.29, 0.25],
      [0.22, -0.43, -0.72, 0.24, 0.21],
      [0.42, -0.66, -1.06, 0.18, 0.17],
      [0.73, -0.78, -1.38, 0.131, 0.13],
      [1.01, -0.73, -1.62, 0.086, 0.088],
      [1.22, -0.58, -1.8, 0.045, 0.05],
      [1.34, -0.43, -1.96, 0.005, 0.01],
    ],
    14,
  );
  const spine = joint(group, "Chest");
  const trunkSections: Section[] = [
    [0, 1.86, -0.065, 0.54, 0.43],
    [0, 2.13, -0.04, 0.69, 0.5],
    [0, 2.39, -0.015, 0.75, 0.56],
    [0, 2.67, 0.025, 0.8, 0.61],
    [0, 2.94, 0.045, 0.85, 0.62],
    [0, 3.14, 0.03, 0.97, 0.6],
    [0, 3.27, 0.02, 1.06, 0.57],
    [0, 3.38, 0.02, 1.14, 0.64],
    [0, 3.53, 0.0, 1.22, 0.665],
    [0, 3.69, -0.015, 1.21, 0.64],
    [0, 3.88, -0.045, 1.03, 0.54],
    [0, 4.02, -0.075, 0.72, 0.42],
    [0, 4.19, -0.035, 0.4, 0.34],
  ];
  const trunk = sweep(trunkSections, 40);
  const vertices = trunk.getAttribute("position");
  function muscleDepth(x: number, y: number) {
    const px = (Math.abs(x) - 0.44) / 0.33,
      py = (y - 3.54) / 0.22;
    const belly = (y - 2.72) / 0.32;
    return (
      0.148 * Math.exp(-px * px - py * py) +
      0.052 * Math.exp(-x * x * 5 - belly * belly)
    );
  }
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i);
    if (z > 0.1)
      vertices.setZ(i, z + muscleDepth(x, y) * Math.min(1, (z - 0.1) * 5));
    if (z < -0.2)
      vertices.setZ(
        i,
        z -
          0.107 *
            Math.exp(
              -((Math.abs(x) - 0.48) ** 2) / 0.18 - (y - 3.65) ** 2 / 0.17,
            ),
      );
  }
  trunk.computeVertexNormals();
  add(spine, trunk, red);
  function chestFront(x: number, y: number) {
    const hi = trunkSections.findIndex((section) => section[1] >= y);
    const a = trunkSections[Math.max(0, hi - 1)],
      b = trunkSections[Math.max(0, hi)];
    const t = a === b ? 0 : (y - a[1]) / (b[1] - a[1]);
    const r = THREE.MathUtils.lerp(a[3], b[3], t),
      d = THREE.MathUtils.lerp(a[4], b[4], t);
    const z =
      THREE.MathUtils.lerp(a[2], b[2], t) +
      d * Math.sqrt(Math.max(0, 1 - (x / r) ** 2));
    return (
      z + muscleDepth(x, y) * Math.min(1, Math.max(0, (z - 0.1) * 5)) + 0.043
    );
  }
  for (const s of [-1, 1]) {
    const cross: Point[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20,
        x = s * (0.72 - 1.48 * t),
        y = 3.91 - 1.11 * t;
      cross.push([x, y, chestFront(x, y) + (s > 0 ? 0.012 : 0)]);
    }
    strap(spine, cross, 0.205, leather);
    strap(
      spine,
      cross.map(([x, y, z]) => [x + s * 0.039, y - 0.027, z + 0.01]),
      0.014,
      0x906d53,
    );
    strap(
      spine,
      [
        [s * 0.72, 3.91, chestFront(s * 0.72, 3.91)],
        [s * 0.71, 3.985, 0.09],
        [s * 0.68, 3.99, -0.17],
        [s * 0.56, 3.81, -0.52],
        [s * 0.35, 3.64, -0.61],
        [s * 0.15, 3.46, -0.635],
        [s * -0.3, 3.14, -0.58],
        [s * -0.65, 2.9, -0.4],
        [s * -0.76, 2.8, 0],
      ],
      0.198,
      leather,
    );
    for (const i of [2, 5, 8]) {
      const [x, y, z] = cross[i];
      oval(
        spine,
        brass,
        [x, y, z + 0.014],
        [0.032, 0.032, 0.018],
        [0, 0, 0],
        "metal",
      );
    }
  }
  const bossZ = chestFront(0, 3.37) + 0.026;
  oval(
    spine,
    brass,
    [0, 3.37, bossZ],
    [0.225, 0.224, 0.062],
    [0, 0, 0],
    "metal",
  );
  oval(
    spine,
    0x534c4c,
    [0, 3.37, bossZ + 0.045],
    [0.169, 0.168, 0.046],
    [0, 0, 0],
    "metal",
  );
  oval(
    spine,
    brass,
    [0, 3.37, bossZ + 0.086],
    [0.044, 0.044, 0.022],
    [0, 0, 0],
    "metal",
  );

  // Sewn panels overlap at the waist. Each hem has a different cut and folded edge.
  const skirtPanels = 12;
  for (let panel = 0; panel < skirtPanels; panel++) {
    const angle = (panel / skirtPanels) * Math.PI * 2;
    const front = Math.max(0, Math.cos(angle));
    const yHem = 1.31 - 0.4 * front + 0.16 * Math.sin(panel * 1.8);
    const pos: number[] = [],
      index: number[] = [];
    for (let row = 0; row < 3; row++)
      for (let j = 0; j < 5; j++) {
        const a = angle + (j - 2) * 0.142;
        const fold = [0.01, 0.054, -0.034, 0.045, 0.007][j] * (row / 2);
        const width = [0.68, 0.79, 0.91][row] + fold;
        const deep = [0.53, 0.59, 0.66][row] + fold;
        const rag = [0.13, 0.13, 0, 0.1, 0.05][j];
        pos.push(
          Math.sin(a) * width,
          [2.25, 1.76, yHem + rag][row],
          Math.cos(a) * deep,
        );
        if (row && j) {
          const k = row * 5 + j;
          index.push(k - 6, k - 1, k - 5, k - 5, k - 1, k);
        }
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    add(group, geo, [0x553553, 0x482c48, 0x623e5d, 0x493047][panel % 4]);
  }
  form(
    spine,
    leather,
    [
      [0, 2.12, 0, 0.733, 0.566],
      [0, 2.18, 0, 0.746, 0.587],
      [0, 2.34, 0, 0.745, 0.58],
      [0, 2.37, 0, 0.728, 0.564],
    ],
    24,
  );
  for (const s of [-1, 1]) {
    oval(
      spine,
      brass,
      [s * 0.5, 2.24, 0.438],
      [0.103, 0.111, 0.045],
      [0, s * 0.55, 0],
      "metal",
    );
    oval(
      spine,
      binding,
      [s * 0.5, 2.24, 0.464],
      [0.059, 0.066, 0.038],
      [0, s * 0.55, 0],
      "metal",
    );
  }
  oval(
    spine,
    brass,
    [0, 2.25, 0.58],
    [0.143, 0.135, 0.043],
    [0, 0, 0],
    "metal",
  );
  oval(spine, leather, [0, 2.25, 0.609], [0.091, 0.087, 0.03]);

  const head = joint(spine, "Head", [0, 4.07, 0.1]);
  head.scale.set(1.13, 1.1, 1.15);
  form(
    head,
    red,
    [
      [0, -0.17, -0.075, 0.35, 0.32],
      [0, 0.11, -0.06, 0.42, 0.42],
      [0, 0.29, -0.045, 0.47, 0.4],
      [0, 0.48, -0.07, 0.445, 0.355],
      [0, 0.66, -0.075, 0.33, 0.255],
      [0, 0.75, -0.09, 0.16, 0.15],
    ],
    18,
  );
  for (const s of [-1, 1]) {
    form(
      head,
      darkRed,
      [
        [s * 0.28, 0.53, -0.12, 0.156, 0.128],
        [s * 0.35, 0.7, -0.17, 0.162, 0.102],
        [s * 0.414, 0.9, -0.198, 0.1, 0.069],
        [s * 0.48, 1.1, -0.24, 0.034, 0.034],
        [s * 0.492, 1.17, -0.26, 0.005, 0.008],
      ],
      10,
    );
    form(
      head,
      0xd27664,
      [
        [s * 0.32, 0.65, -0.058, 0.085, 0.027],
        [s * 0.383, 0.8, -0.086, 0.082, 0.022],
        [s * 0.437, 0.98, -0.152, 0.032, 0.013],
        [s * 0.465, 1.07, -0.2, 0.003, 0.003],
      ],
      8,
    );
    for (let i = 0; i < 3; i++) {
      const h = 0.47 - i * 0.16;
      form(
        head,
        i === 1 ? darkRed : 0x883529,
        [
          [s * 0.23, h, 0, 0.16, 0.21],
          [s * 0.36, h - 0.065, -0.06, 0.143, 0.165],
          [s * (0.575 - i * 0.03), h - 0.225, -0.19, 0.006, 0.009],
        ],
        9,
      );
    }
    oval(
      head,
      binding,
      [s * 0.309, 0.427, 0.215],
      [0.16, 0.072, 0.077],
      [0, s * 0.6, s * 0.17],
    );
    oval(
      head,
      0xffc64e,
      [s * 0.322, 0.425, 0.259],
      [0.137, 0.055, 0.063],
      [0, s * 0.68, s * 0.18],
      "eye",
    );
    oval(
      head,
      0x25191a,
      [s * 0.335, 0.427, 0.308],
      [0.024, 0.05, 0.018],
      [0, s * 0.65, 0],
    );
    form(
      head,
      darkRed,
      [
        [s * 0.108, 0.438, 0.33, 0.068, 0.057],
        [s * 0.253, 0.484, 0.3, 0.097, 0.097],
        [s * 0.397, 0.515, 0.18, 0.086, 0.095],
        [s * 0.45, 0.492, 0.08, 0.035, 0.045],
      ],
      10,
    );
  }
  // A separate jaw leaves a real opening beneath the muzzle and behind the fangs.
  const jaw = joint(head, "Lower jaw");
  oval(head, 0x35232a, [0, 0.166, 0.3], [0.246, 0.165, 0.13]);
  form(
    jaw,
    darkRed,
    [
      [0, 0.1, -0.02, 0.33, 0.185],
      [0, 0.08, 0.18, 0.31, 0.162],
      [0, 0.061, 0.4, 0.285, 0.117],
      [0, 0.085, 0.6, 0.251, 0.09],
      [0, 0.118, 0.716, 0.157, 0.055],
    ],
    16,
  );
  form(
    jaw,
    0x44232a,
    [
      [0, 0.17, 0.17, 0.3, 0.12],
      [0, 0.151, 0.41, 0.28, 0.067],
      [0, 0.143, 0.6, 0.219, 0.038],
      [0, 0.154, 0.68, 0.137, 0.02],
    ],
    14,
  );
  oval(jaw, 0x925259, [0, 0.174, 0.434], [0.163, 0.042, 0.203]);
  form(
    head,
    0xbd573d,
    [
      [0, 0.381, 0.14, 0.336, 0.2],
      [0, 0.345, 0.32, 0.305, 0.17],
      [0, 0.321, 0.49, 0.268, 0.131],
      [0, 0.309, 0.66, 0.236, 0.107],
      [0, 0.321, 0.761, 0.174, 0.079],
    ],
    16,
  );
  form(
    head,
    0x49312e,
    [
      [0, 0.361, 0.682, 0.153, 0.062],
      [0, 0.363, 0.731, 0.178, 0.07],
      [0, 0.342, 0.775, 0.15, 0.058],
      [0, 0.339, 0.793, 0.11, 0.035],
    ],
    12,
  );
  for (const s of [-1, 1]) {
    oval(
      head,
      0x261d21,
      [s * 0.093, 0.371, 0.767],
      [0.038, 0.019, 0.014],
      [0, s * 0.3, s * 0.22],
    );
    for (const z of [0.34, 0.452, 0.595]) {
      const x = s * (0.3 - (z - 0.34) * 0.25);
      const size = z > 0.5 ? 0.195 : 0.094;
      form(
        head,
        bone,
        [
          [x, 0.252, z, 0.041, 0.044],
          [x + s * 0.007, 0.21, z + 0.007, 0.04, 0.039],
          [x - s * 0.01, 0.252 - size, z - 0.018, 0.003, 0.004],
        ],
        8,
      );
    }
    form(
      jaw,
      bone,
      [
        [s * 0.22, 0.137, 0.629, 0.035, 0.037],
        [s * 0.23, 0.2, 0.64, 0.028, 0.027],
        [s * 0.21, 0.248, 0.625, 0.003, 0.004],
      ],
      8,
    );
  }
  for (let i = 0; i < 6; i++) {
    const y = 0.62 - i * 0.113,
      z = -0.21 - i * 0.022;
    form(
      head,
      0x562c32,
      [
        [0, y, z, 0.12, 0.11],
        [0, y + 0.07, z - 0.09, 0.099, 0.07],
        [0, y + 0.13, z - 0.27, 0.005, 0.006],
      ],
      8,
    );
  }

  const shoulders: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const arm = joint(spine, s < 0 ? "Axe arm" : "Shield arm", [
      s * 0.91,
      3.72,
      0,
    ]);
    shoulders.push(arm);
    const elbowZ = s < 0 ? 0.05 : -0.05,
      handZ = s < 0 ? 0.4 : 0.55;
    form(
      arm,
      red,
      [
        [s * -0.23, 0.03, -0.025, 0.25, 0.28],
        [s * -0.09, 0.09, -0.018, 0.32, 0.335],
        [s * 0.035, 0.076, -0.011, 0.37, 0.36],
        [s * 0.15, -0.036, -0.004, 0.366, 0.355],
        [s * 0.25, -0.25, 0.01, 0.31, 0.29],
        [s * 0.34, -0.47, 0.055, 0.29, 0.285],
        [s * 0.42, -0.68, elbowZ, 0.228, 0.21],
        [s * 0.48, -0.85, 0.11, 0.253, 0.25],
        [s * 0.55, -1.1, handZ - 0.16, 0.205, 0.205],
        [s * 0.61, -1.35, handZ - 0.04, 0.139, 0.141],
      ],
      14,
    );
    form(arm, leather, [
      [s * 0.49, -0.87, 0.14, 0.266, 0.246],
      [s * 0.53, -1.025, handZ - 0.2, 0.238, 0.233],
      [s * 0.6, -1.31, handZ - 0.066, 0.176, 0.17],
    ]);
    for (const t of [0, 1]) {
      const x = s * (0.493 + t * 0.101),
        y = -0.892 - t * 0.368,
        z = 0.148 + t * (handZ - 0.217);
      form(
        arm,
        brass,
        [
          [x, y, z, 0.266 - t * 0.073, 0.246 - t * 0.065],
          [
            x + s * 0.014,
            y - 0.048,
            z + 0.019,
            0.263 - t * 0.073,
            0.247 - t * 0.067,
          ],
        ],
        12,
        "metal",
      );
    }
    oval(arm, darkRed, [s * 0.63, -1.427, handZ], [0.196, 0.214, 0.18]);
    for (let f = 0; f < 4; f++)
      oval(
        arm,
        red,
        [s * (0.49 + 0.084 * f), -1.46 + f * 0.014, handZ + 0.115],
        [0.057, 0.117, 0.072],
        [0, s * 0.16, s * 0.14],
      );
  }

  // The right hand carries the axe. Its bone edge has a separate bevel and binding.
  const axe = joint(shoulders[0], "Bone axe", [-0.63, -1.42, 0.375]);
  axe.rotation.set(-0.1, 0.08, 2.14);
  axe.scale.set(-1.43, 1.16, 1.1);
  form(
    axe,
    0x674839,
    [
      [0, -0.34, 0, 0.077, 0.077],
      [0, -0.28, 0, 0.073, 0.072],
      [0, 0.38, 0, 0.068, 0.068],
      [0, 0.84, 0, 0.08, 0.082],
      [0, 1.13, 0, 0.091, 0.09],
    ],
    12,
  );
  for (let i = 0; i < 6; i++) {
    const y = 0.27 + i * 0.097;
    form(
      axe,
      i % 2 ? 0x88644b : 0xa78458,
      [
        [0, y, 0, 0.086, 0.086],
        [0, y + 0.063, 0, 0.085, 0.085],
      ],
      10,
    );
  }
  plate(
    axe,
    0x95826b,
    [
      [-0.28, 0.85],
      [-0.1, 0.86],
      [0.02, 0.91],
      [0.2, 0.84],
      [0.4, 0.67],
      [0.55, 0.47],
      [0.63, 0.59],
      [0.69, 0.79],
      [0.7, 1.07],
      [0.67, 1.28],
      [0.55, 1.49],
      [0.43, 1.57],
      [0.34, 1.35],
      [0.17, 1.22],
      [-0.07, 1.19],
      [-0.24, 1.22],
      [-0.34, 1.32],
      [-0.37, 1.2],
      [-0.33, 1.05],
    ],
    0,
    0.13,
    "hide",
  );
  plate(
    axe,
    bone,
    [
      [0.53, 0.52],
      [0.624, 0.63],
      [0.68, 0.8],
      [0.69, 1.06],
      [0.66, 1.27],
      [0.55, 1.47],
      [0.435, 1.55],
      [0.505, 1.34],
      [0.53, 1.21],
      [0.565, 1.15],
      [0.55, 1.1],
      [0.571, 0.98],
      [0.55, 0.88],
      [0.574, 0.84],
    ],
    0,
    0.143,
    "hide",
  );
  for (const z of [-0.085, 0.085])
    oval(axe, 0x504342, [0, 1.054, z], [0.14, 0.16, 0.035], [0, 0, 0], "metal");

  const shield = joint(shoulders[1], "Round buckler", [0.62, -1.01, 0.83]);
  shield.rotation.set(0.04, 0.37, -0.11);
  form(
    shield,
    0x6b5444,
    [
      [0, 0, -0.14, 0.69, 0.69],
      [0, 0, -0.08, 0.8, 0.8],
      [0, 0, -0.01, 0.82, 0.82],
      [0, 0, 0.07, 0.785, 0.785],
    ],
    36,
  );
  form(
    shield,
    0x7e7774,
    [
      [0, 0, -0.071, 0.804, 0.804],
      [0, 0, -0.02, 0.834, 0.834],
      [0, 0, 0.074, 0.819, 0.819],
      [0, 0, 0.102, 0.746, 0.746],
    ],
    36,
    "metal",
  );
  form(
    shield,
    0x3d444d,
    [
      [0, 0, 0.104, 0.751, 0.751],
      [0, 0, 0.134, 0.63, 0.63],
      [0, 0, 0.169, 0.39, 0.39],
      [0, 0, 0.18, 0.2, 0.2],
    ],
    32,
    "metal",
  );
  form(
    shield,
    brass,
    [
      [0, 0, 0.179, 0.263, 0.263],
      [0, 0, 0.215, 0.268, 0.268],
      [0, 0, 0.235, 0.213, 0.213],
    ],
    14,
    "metal",
  );
  form(
    shield,
    0x777576,
    [
      [0, 0, 0.233, 0.218, 0.218],
      [0, 0, 0.312, 0.197, 0.197],
      [0, 0, 0.407, 0.083, 0.083],
      [0, 0, 0.424, 0.02, 0.02],
    ],
    12,
    "metal",
  );
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 + 0.048;
    oval(
      shield,
      i % 2 ? 0xa59a83 : brass,
      [Math.cos(a) * 0.783, Math.sin(a) * 0.783, 0.086],
      [0.025, 0.025, 0.017],
      [0, 0, 0],
      "metal",
    );
  }
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + i * 1.33,
      c = Math.cos(a),
      h = Math.sin(a);
    strap(
      shield,
      [
        [c * 0.64, h * 0.64, 0.136],
        [c * 0.54 + 0.025, h * 0.54, 0.149],
        [c * 0.5 - 0.005, h * 0.5 + 0.015, 0.155],
        [c * 0.4, h * 0.4, 0.165],
      ],
      0.011,
      0x9b9a94,
    );
  }

  const sheath = joint(spine, "Sheathed blade", [0.06, 2.5, -0.52]);
  sheath.rotation.z = -1.17;
  form(
    sheath,
    binding,
    [
      [0, -1.25, 0, 0.035, 0.042],
      [-0.025, -1.13, 0, 0.088, 0.059],
      [-0.05, -0.57, 0, 0.105, 0.065],
      [0, 0.0, 0, 0.108, 0.075],
      [0.042, 0.63, 0, 0.108, 0.075],
    ],
    10,
  );
  oval(
    sheath,
    brass,
    [0.04, 0.65, 0],
    [0.187, 0.051, 0.123],
    [0, 0, 0],
    "metal",
  );
  form(
    sheath,
    leather,
    [
      [0.04, 0.68, 0, 0.076, 0.064],
      [0.08, 1.17, 0, 0.073, 0.064],
    ],
    10,
  );
  for (let i = 0; i < 4; i++)
    form(
      sheath,
      brass,
      [
        [0.047 + i * 0.008, 0.73 + i * 0.112, 0, 0.078, 0.069],
        [0.05 + i * 0.008, 0.76 + i * 0.112, 0, 0.079, 0.07],
      ],
      10,
      "metal",
    );

  for (const [part, materials] of batches)
    for (const [surface, geometries] of materials) {
      const merged = mergeGeometries(geometries)!;
      geometries.forEach((geometry) => geometry.dispose());
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, surfaces[surface]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      part.add(mesh);
    }
  function update(elapsed: number, attention = 0) {
    const breath = Math.sin(elapsed * 1.31);
    const look = THREE.MathUtils.clamp(attention, -1, 1);
    spine.position.y = 0.025 * breath;
    spine.position.z = -0.17;
    spine.rotation.y = -0.23 + 0.026 * Math.sin(elapsed * 0.57) + 0.08 * look;
    spine.rotation.x = 0.102 + 0.009 * breath;
    spine.rotation.z = -0.036;
    head.rotation.y =
      -0.5 + 0.086 * Math.sin(elapsed * 0.47 + 0.8) + 0.33 * look;
    head.rotation.x = 0.13 - 0.02 * breath;
    jaw.rotation.x = 0.2 + 0.028 * breath;
    shoulders[0].rotation.x = -0.09;
    shoulders[0].rotation.z = -0.13 - 0.017 * breath;
    shoulders[1].rotation.x = -0.13;
    shoulders[1].rotation.z = 0.24 + 0.015 * breath;
    tail.rotation.y = 0.14 * Math.sin(elapsed * 0.79);
    tail.rotation.x = 0.043 * Math.sin(elapsed * 0.79 - 0.7);
  }
  update(0);
  return { group, update };
}
