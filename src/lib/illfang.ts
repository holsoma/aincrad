import * as THREE from "three";
import { createIllfangAnatomy } from "./illfang-anatomy";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type Point = [number, number, number];
type Section = [x: number, y: number, z: number, width: number, depth: number];
type Surface = "hide" | "metal" | "eye";

const red = 0x9e3e46;
const darkRed = 0x642d39;
const binding = 0x271e25;
const brass = 0xb1914b;
const bone = 0xebd598;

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
      emissive: 0xed3f43,
      emissiveIntensity: 0.65,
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
    const skin = colour === red || colour === darkRed || colour === 0xa94146;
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

  const anatomy = createIllfangAnatomy();
  group.add(anatomy.legs);
  for (const side of [-1, 1]) {
    const lead = side < 0 ? 0.48 : -0.18;
    for (let t = -1; t <= 1; t++) {
      const x = side * 1.6 + t * 0.17,
        toeZ = lead + 0.45 - Math.abs(t) * 0.05;

      form(
        group,
        bone,
        [
          [x, 0.148, toeZ + 0.07, 0.077, 0.08],
          [x, 0.12, toeZ + 0.19, 0.056, 0.052],
          [x + t * 0.025, 0.035, toeZ + 0.31, 0.005, 0.005],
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
  spine.add(anatomy.torso);
  // The sash gathers into two long, overlapping folds between the spread legs.
  for (const face of [-1, 1]) {
    const positions: number[] = [],
      indices: number[] = [];
    for (let j = 0; j <= 6; j++)
      for (let i = 0; i <= 10; i++) {
        const u = i / 5 - 1,
          v = j / 6,
          width = 0.61 - 0.25 * v;
        const x = u * width - 0.16 * v * v;
        const y = 2.18 - v * (1.22 - 0.39 * u * u + 0.07 * Math.sin(4.8 * u));
        const z =
          face *
            (0.6 +
              0.075 * v +
              0.072 * Math.cos(u * 11 + 0.5 * v) * v -
              0.14 * u * u) +
          0.07 * v;
        positions.push(x, y, z);
        if (j && i) {
          const k = j * 11 + i;
          indices.push(k - 12, k - 1, k - 11, k - 11, k - 1, k);
        }
      }
    const cloth = new THREE.BufferGeometry();
    cloth.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    cloth.setIndex(indices);
    cloth.computeVertexNormals();
    add(group, cloth, 0x392538);
  }
  form(
    group,
    0x332235,
    [
      [0, 1.92, -0.07, 0.85, 0.56],
      [0, 2.0, -0.07, 0.9, 0.6],
      [0, 2.12, -0.07, 0.86, 0.59],
      [0, 2.18, -0.07, 0.82, 0.56],
    ],
    32,
  );
  for (const side of [-1, 1])
    strap(
      group,
      [
        [side * 0.81, 2.14, 0.04],
        [side * 0.65, 2.06, 0.34],
        [side * 0.39, 2.03, 0.5],
        [side * 0.06, 1.96, 0.55],
      ],
      0.045,
      0x584151,
    );
  const head = joint(spine, "Head", [0, 3.98, 0.15]);
  head.scale.set(1.08, 1.12, 1.35);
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
        [s * 0.48, 0.78, -0.206, 0.1, 0.069],
        [s * 0.55, 0.88, -0.29, 0.034, 0.034],
        [s * 0.595, 0.96, -0.34, 0.005, 0.008],
      ],
      10,
    );
    form(
      head,
      0x803f44,
      [
        [s * 0.32, 0.65, -0.058, 0.085, 0.027],
        [s * 0.383, 0.8, -0.086, 0.082, 0.022],
        [s * 0.49, 0.84, -0.21, 0.032, 0.013],
        [s * 0.54, 0.9, -0.27, 0.003, 0.003],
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
      0xf15a42,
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
    0xa94146,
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
    0x482c35,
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
      const size = z > 0.5 ? 0.243 : 0.127;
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
  for (const x of [-0.14, -0.054, 0.054, 0.14]) {
    const z = 0.703 - Math.abs(x) * 0.18;
    form(
      head,
      bone,
      [
        [x, 0.273, z, 0.048, 0.052],
        [x, 0.226, z + 0.007, 0.044, 0.039],
        [x * 0.95, 0.164 + Math.abs(x) * 0.1, z - 0.008, 0.011, 0.016],
      ],
      9,
    );
    form(
      jaw,
      bone,
      [
        [x, 0.151, z - 0.02, 0.034, 0.035],
        [x, 0.19, z - 0.014, 0.03, 0.026],
        [x * 0.97, 0.217, z - 0.013, 0.006, 0.01],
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

  // Folded, overhanging locks break the outline from the nape to the shoulder blades.
  function furLock(
    root: Point,
    tip: Point,
    width: number,
    thick: number,
    shade: number,
  ) {
    const [x, y, z] = root,
      [tx, ty, tz] = tip;
    const angle = Math.atan2(x, z + 0.15);
    const dx = Math.cos(angle),
      dz = -Math.sin(angle);
    const ox = Math.sin(angle),
      oz = Math.cos(angle);
    const vertices: number[] = [],
      indices: number[] = [];
    for (const [t, w] of [
      [0, 0.55],
      [0.29, 1],
      [0.64, 0.79],
      [0.84, 0.4],
      [1, 0.012],
    ]) {
      const bend = Math.sin(t * Math.PI);
      const cx = x + (tx - x) * t + ox * bend * 0.066,
        cy = y + (ty - y) * t + bend * 0.085,
        cz = z + (tz - z) * t + oz * bend * 0.06;
      for (const [across, ridge] of [
        [-1, 0],
        [-0.17, 0.92],
        [1, 0.03],
        [0.1, -0.28],
      ]) {
        vertices.push(
          cx + width * w * across * dx + ox * thick * ridge * w,
          cy + 0.018 * across * w,
          cz + width * w * across * dz + oz * thick * ridge * w,
        );
      }
    }
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 4; k++) {
        const a = j * 4 + k,
          b = j * 4 + ((k + 1) % 4);
        indices.push(a, b, b + 4, a, b + 4, a + 4);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    g.setIndex(indices);
    const planes = g.toNonIndexed();
    planes.computeVertexNormals();
    g.dispose();
    add(head, planes, shade);
  }
  const coat = [0x37362b, 0x55522f, 0x716e3e, 0x392f28, 0x79743e, 0x5b4e30];
  form(
    head,
    0x45402c,
    [
      [0, 0.79, -0.26, 0.26, 0.22],
      [0, 0.64, -0.28, 0.46, 0.37],
      [0, 0.39, -0.27, 0.56, 0.41],
      [0, 0.1, -0.34, 0.65, 0.41],
      [0, -0.22, -0.41, 0.68, 0.34],
      [0, -0.49, -0.51, 0.44, 0.16],
    ],
    20,
  );
  for (let tier = 0; tier < 3; tier++)
    for (let i = 0; i <= 14; i++) {
      const a =
        0.98 +
        ((Math.PI * 2 - 1.96) * i) / 14 +
        0.045 * Math.sin(i * 4.7 + tier);
      const rx = Math.sin(a),
        rz = Math.cos(a),
        n = Math.sin(i * 19.41 + tier * 4.8);
      const y = 0.51 - tier * 0.27,
        spread = 0.78 + tier * 0.147;
      if (tier > 0 && rz > 0.13) continue;
      furLock(
        [rx * 0.32, y, rz * 0.24 - 0.09],
        [
          rx * (spread + 0.11 * n),
          y - 0.63 - 0.14 * n,
          rz * (0.65 + tier * 0.15) - 0.3 - tier * 0.12,
        ],
        0.19 + 0.028 * n,
        0.09,
        coat[(i + 2 * tier) % coat.length],
      );
    }
  for (let j = 0; j < 2; j++)
    for (let i = -5; i <= 5; i++) {
      const u = i / 5,
        lift = 1 - Math.abs(u) * 0.44;
      furLock(
        [u * 0.36, 0.44 + j * 0.11, -0.085 - j * 0.11],
        [
          u * (0.81 + 0.09 * j),
          0.63 + 0.52 * lift - 0.17 * j + 0.046 * Math.cos(i * 4.3),
          -0.71 - 0.15 * j - 0.17 * lift,
        ],
        0.17,
        0.108,
        coat[(i + 5 + 3 * j) % 6],
      );
    }
  // A tapering forehead blaze runs between the eyes, under the darker fur line.
  form(
    head,
    0x30303a,
    [
      [0, 0.32, 0.4, 0.038, 0.035],
      [0, 0.43, 0.338, 0.16, 0.06],
      [0, 0.55, 0.248, 0.25, 0.075],
      [0, 0.68, 0.09, 0.26, 0.1],
      [0, 0.73, -0.08, 0.19, 0.065],
    ],
    14,
  );
  for (const side of [-1, 1]) {
    form(
      head,
      0x393739,
      [
        [side * 0.1, 0.46, 0.34, 0.043, 0.043],
        [side * 0.27, 0.51, 0.271, 0.062, 0.06],
        [side * 0.4, 0.53, 0.125, 0.055, 0.049],
        [side * 0.45, 0.5, 0.035, 0.017, 0.026],
      ],
      10,
    );
    for (let i = 0; i < 4; i++)
      furLock(
        [side * (0.28 + i * 0.027), 0.41 - i * 0.08, 0.14],
        [side * (0.52 + i * 0.038), 0.16 - i * 0.16, -0.12 - i * 0.038],
        0.088,
        0.06,
        coat[(i + 2) % 6],
      );
  }

  const wrists: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const lift = side < 0 ? 0 : 0.13;
    form(
      spine,
      0x382830,
      [
        [side * 1.97, 2.79 + lift, 0.23, 0.285, 0.255],
        [side * 2.05, 2.91 + lift, 0.4, 0.27, 0.24],
        [side * 2.18, 3.1 + lift, 0.64, 0.202, 0.19],
      ],
      16,
    );
    form(
      spine,
      0x38566a,
      [
        [side * 2.14, 3.05 + lift, 0.57, 0.225, 0.205],
        [side * 2.21, 3.15 + lift, 0.68, 0.202, 0.19],
      ],
      16,
      "metal",
    );
    const hand = joint(spine, side < 0 ? "Axe grip" : "Buckler grip", [
      side * 2.2,
      3.17 + lift,
      0.69,
    ]);
    wrists.push(hand);
    oval(
      hand,
      darkRed,
      [0, 0.015, 0.03],
      [0.215, 0.253, 0.204],
      [-0.26, 0, side * 0.1],
    );
    for (let f = 0; f < 4; f++) {
      const y = -0.143 + f * 0.09;
      form(
        hand,
        red,
        [
          [side * 0.12, y, -0.02, 0.066, 0.066],
          [side * 0.156, y + 0.005, 0.105, 0.073, 0.074],
          [side * 0.086, y + 0.027, 0.202, 0.068, 0.07],
          [-side * 0.032, y + 0.026, 0.207, 0.055, 0.056],
          [-side * 0.08, y + 0.019, 0.157, 0.038, 0.043],
        ],
        9,
      );
    }
    form(
      hand,
      darkRed,
      [
        [-side * 0.12, 0.18, 0.016, 0.082, 0.085],
        [-side * 0.17, 0.151, 0.122, 0.082, 0.07],
        [-side * 0.092, 0.082, 0.222, 0.065, 0.064],
        [side * 0.066, 0.092, 0.233, 0.048, 0.05],
      ],
      10,
    );
  }
  // Single upswept gold pauldron on the buckler side.
  const guard = joint(spine, "Gilded pauldron", [1.34, 3.66, -0.045]);
  guard.rotation.z = -0.23;
  // Horizontal sections keep the burnished lower lip level while the outer
  // corner curls up. This is a single beaten plate with an exposed dark lining.
  const armourRows = [
    [-0.14, -0.04, 0.52, 0.5],
    [-0.08, -0.015, 0.625, 0.568],
    [-0.014, 0, 0.633, 0.577],
    [0.032, 0.014, 0.595, 0.55],
    [0.145, 0.09, 0.515, 0.49],
    [0.265, 0.17, 0.387, 0.36],
    [0.355, 0.268, 0.273, 0.252],
    [0.455, 0.359, 0.163, 0.145],
    [0.575, 0.408, 0.078, 0.067],
    [0.687, 0.425, 0.009, 0.012],
  ];
  const pauldronPositions: number[] = [],
    pauldronColors: number[] = [];
  function platePoint(row: number, a: number) {
    const [y, x, w, d] = armourRows[row];
    return [
      x + w * Math.cos(a),
      y + 0.07 * Math.cos(a),
      -0.22 * Math.max(0, y) + d * Math.sin(a),
    ];
  }
  for (let j = 1; j < armourRows.length; j++)
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16,
        b = ((i + 1) * Math.PI) / 16;
      const tl = platePoint(j, a),
        tr = platePoint(j, b),
        bl = platePoint(j - 1, a),
        br = platePoint(j - 1, b);
      const paint =
        j === 1
          ? 0x574226
          : j === 2
            ? 0xddbc6b
            : j === 3
              ? 0x87692e
              : j === 4
                ? 0xc8a347
                : 0xd1ad55;
      const tint = new THREE.Color(paint).multiplyScalar(
        0.85 + 0.15 * Math.cos(a + 0.7),
      );
      for (const v of [bl, tl, br, br, tl, tr]) {
        pauldronPositions.push(...v);
        pauldronColors.push(tint.r, tint.g, tint.b);
      }
    }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(pauldronPositions, 3),
  );
  shell.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(pauldronColors, 3),
  );
  shell.computeVertexNormals();
  const armour = new THREE.Mesh(shell, surfaces.metal);
  armour.castShadow = armour.receiveShadow = true;
  guard.add(armour);
  const axe = joint(wrists[0], "Raised bone axe", [0, -0.05, 0.075]);
  axe.rotation.set(-0.14, -0.51, 0.4);
  axe.scale.set(-1.19, 1.7, 1.12);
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
  // The broad blade is knapped around a raised ridge. The edge, the ochre
  // back and the bruised facets turn independently in the chamber light.
  const boundary = [
    [-0.19, 0.8],
    [-0.02, 0.71],
    [0.18, 0.6],
    [0.37, 0.42],
    [0.52, 0.3],
    [0.64, 0.5],
    [0.7, 0.78],
    [0.68, 1.03],
    [0.6, 1.28],
    [0.46, 1.53],
    [0.28, 1.76],
    [0.225, 1.5],
    [0.14, 1.3],
    [0.017, 1.16],
    [-0.19, 1.05],
    [-0.245, 0.96],
  ];
  for (const face of [-1, 1]) {
    const positions: number[] = [],
      colours: number[] = [];
    const ridge = new THREE.Vector3(0.23, 1.01, face * 0.145);
    for (let i = 0; i < boundary.length; i++) {
      const [x, y] = boundary[i],
        [nx, ny] = boundary[(i + 1) % boundary.length];
      const e = new THREE.Vector3(x, y, face * 0.013),
        n = new THREE.Vector3(nx, ny, face * 0.013);
      const inner = e.clone().lerp(ridge, 0.215 + 0.11 * Math.sin(i * 3.03));
      const next = n
        .clone()
        .lerp(
          ridge,
          0.215 + 0.11 * Math.sin(((i + 1) % boundary.length) * 3.03),
        );
      inner.z = face * 0.087;
      next.z = face * 0.087;
      const sharp = i >= 3 && i <= 10;
      for (const [points, paint] of [
        [[e, n, next], sharp ? 0xd9caa0 : 0x827562],
        [[e, next, inner], sharp ? 0xc7bc99 : 0x716958],
        [[inner, next, ridge], i % 3 ? 0x857961 : 0x95866b],
      ] as const) {
        const tint = new THREE.Color(paint);
        for (const pt of points) {
          positions.push(pt.x, pt.y, pt.z);
          colours.push(tint.r, tint.g, tint.b);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    g.computeVertexNormals();
    const blade = new THREE.Mesh(g, surfaces.hide);
    blade.castShadow = true;
    blade.receiveShadow = true;
    axe.add(blade);
  }
  for (const z of [-0.105, 0.105])
    oval(
      axe,
      0x584d43,
      [0.01, 0.971, z],
      [0.11, 0.143, 0.03],
      [0, 0, -0.14],
      "metal",
    );

  const shield = joint(wrists[1], "Round buckler", [0.28, -0.035, 0.37]);
  shield.rotation.set(-0.26, 0.7, -0.2);
  shield.scale.setScalar(0.89);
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
    0x425b70,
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
    0x253947,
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

  // The long, upswept scabbard is visible behind the hips in the first phase.
  form(
    spine,
    0x23272e,
    [
      [2.34, 2.38, -0.58, 0.018, 0.024],
      [2.15, 2.27, -0.63, 0.097, 0.075],
      [1.53, 2.13, -0.69, 0.117, 0.081],
      [0.78, 2.05, -0.7, 0.122, 0.085],
      [0, 2.02, -0.64, 0.117, 0.086],
      [-0.87, 2.08, -0.56, 0.117, 0.086],
      [-1.43, 2.18, -0.5, 0.115, 0.08],
    ],
    12,
  );
  form(
    spine,
    brass,
    [
      [-1.39, 2.18, -0.5, 0.165, 0.13],
      [-1.46, 2.2, -0.495, 0.174, 0.142],
      [-1.5, 2.21, -0.49, 0.115, 0.09],
    ],
    12,
    "metal",
  );
  form(
    spine,
    0x413735,
    [
      [-1.47, 2.2, -0.49, 0.08, 0.075],
      [-1.9, 2.37, -0.49, 0.07, 0.069],
      [-2.01, 2.45, -0.5, 0.067, 0.07],
    ],
    12,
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
    spine.position.y = 0.019 * breath;
    spine.position.z = -0.22;
    spine.rotation.set(
      0.085 + 0.008 * breath,
      -0.19 + 0.026 * Math.sin(elapsed * 0.47) + 0.065 * look,
      -0.059,
    );
    const roar = Math.pow(Math.max(0, Math.cos(elapsed * 0.67)), 6);
    head.rotation.y = -0.42 + 0.075 * Math.sin(elapsed * 0.46) + 0.38 * look;
    head.rotation.x = 0.14 - 0.76 * roar - 0.016 * breath;
    jaw.rotation.x = 0.22 + 0.41 * roar + 0.024 * breath;
    wrists[0].rotation.z = 0.023 * breath;
    wrists[1].rotation.x = 0.024 * Math.sin(elapsed * 0.77);
    tail.rotation.y = 0.14 * Math.sin(elapsed * 0.79);
    tail.rotation.x = 0.043 * Math.sin(elapsed * 0.79 - 0.7);
  }
  update(0);
  return { group, update };
}
