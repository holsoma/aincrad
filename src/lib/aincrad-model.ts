import * as THREE from "three";

const TAU = Math.PI * 2;
const floorRise = 0.089;
type Point = [number, number, number];
type ProfilePoint = [radius: number, height: number, colour: string];
const steel = [
  "#949590",
  "#838985",
  "#ada79c",
  "#8b8b87",
  "#aaa59a",
  "#7b8384",
];
const stone = [
  "#585d60",
  "#687073",
  "#464d56",
  "#737570",
  "#4a5257",
  "#5e605b",
];
const colours = new Map<string, THREE.Color>();

function colour(value: string) {
  if (!colours.has(value)) colours.set(value, new THREE.Color(value));
  return colours.get(value)!;
}

function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function polar(radius: number, angle: number, y: number): Point {
  return [Math.sin(angle) * radius, y, Math.cos(angle) * radius];
}

export function floorHeight(floor: number) {
  return (floor - 1) * floorRise;
}

// Multiple floors are enclosed by each projecting iron belt. Setbacks follow the
// anime exterior, while each of the hundred floor slabs has its own elevation.
export function floorRadius(floor: number) {
  const t = (floor - 1) / 99;
  return 0.74 + 3.54 * Math.pow(1 - t, 0.83) + 0.08 * Math.floor((1 - t) * 4);
}

class Surface {
  constructor(private resolution = 96) {}
  private positions: number[] = [];
  private normals: number[] = [];
  private tints: number[] = [];
  private uvs: number[] = [];
  private indices: number[] = [];
  private n = new THREE.Vector3();
  private tangent = new THREE.Vector3();

  face(points: Point[], paint: string, uv?: number[]) {
    const [a, b, c] = points;
    this.n.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    this.tangent.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    this.n.cross(this.tangent).normalize();
    const tint = colour(paint);
    const offset = this.positions.length / 3;
    points.forEach((p, i) => {
      this.positions.push(...p);
      this.normals.push(this.n.x, this.n.y, this.n.z);
      this.tints.push(tint.r, tint.g, tint.b);
      this.uvs.push(uv?.[i * 2] ?? p[0] * 0.5, uv?.[i * 2 + 1] ?? p[2] * 0.5);
    });
    this.indices.push(offset, offset + 1, offset + 2);
    if (points.length === 4) this.indices.push(offset, offset + 2, offset + 3);
  }

  profile(
    points: ProfilePoint[],
    segments = 80,
    start = 0,
    arc = TAU,
    textureBand = false,
  ) {
    segments = Math.min(
      segments,
      Math.max(2, Math.ceil((this.resolution * arc) / TAU)),
    );
    for (let j = 1; j < points.length; j++) {
      const [r0, y0] = points[j - 1];
      const [r1, y1, paint] = points[j];
      const repeat = textureBand ? Math.max(4, Math.round(r1 * 3.6)) : 6;
      for (let i = 0; i < segments; i++) {
        const a = start + (arc * i) / segments,
          b = start + (arc * (i + 1)) / segments;
        const u0 = (a / TAU) * repeat,
          u1 = (b / TAU) * repeat;
        const low = textureBand ? 0 : y0 * 0.77,
          high = textureBand ? 1 : y1 * 0.77;
        this.face(
          [
            polar(r0, a, y0),
            polar(r0, b, y0),
            polar(r1, b, y1),
            polar(r1, a, y1),
          ],
          paint,
          [u0, low, u1, low, u1, high, u0, high],
        );
      }
    }
  }

  mesh(material: THREE.Material, smoothing = 0) {
    const geometry = new THREE.BufferGeometry();
    if (smoothing) {
      // The rock keeps its ledges, with softened edges where neighbouring
      // triangles form the same strata. The metal plating stays sharp.
      const averaged = new Map<string, THREE.Vector3>();
      const keys: string[] = [];
      for (let i = 0; i < this.positions.length; i += 3) {
        const key = this.positions.slice(i, i + 3).join(",");
        const normal = averaged.get(key) ?? new THREE.Vector3();
        normal.x += this.normals[i];
        normal.y += this.normals[i + 1];
        normal.z += this.normals[i + 2];
        averaged.set(key, normal);
        keys.push(key);
      }
      for (const normal of averaged.values()) normal.normalize();
      for (let i = 0; i < keys.length; i++) {
        this.n
          .fromArray(this.normals, i * 3)
          .lerp(averaged.get(keys[i])!, smoothing)
          .normalize();
        this.n.toArray(this.normals, i * 3);
      }
    }
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(this.positions, 3),
    );
    geometry.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(this.normals, 3),
    );
    geometry.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(this.tints, 3),
    );
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(this.uvs, 2));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    return new THREE.Mesh(geometry, material);
  }
}

// Texture coordinates are shared by all the metal belts. Fine grooves and oxide
// streaks remain legible when a floor is inspected from close range.
function plateTexture(engraved: boolean, random: () => number) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const field = ctx.createImageData(canvas.width, canvas.height);
  for (let i = 0; i < field.data.length; i += 4) {
    const x = (i / 4) % 512;
    const y = Math.floor(i / 2048);
    const v =
      212 + 10 * Math.sin(x * 0.017 + Math.sin(y * 0.086)) + random() * 28;
    field.data.set([v, v, v, 255], i);
  }
  ctx.putImageData(field, 0, 0);
  for (let i = 0; i < 260; i++) {
    const x = random() * 512,
      y = random() * 128;
    ctx.fillStyle = `rgba(53,43,36,${random() * 0.16})`;
    ctx.fillRect(x, y, 0.5 + random() * 1.2, 4 + random() * 24);
  }
  for (let x = 0; x < 512; x += 128) {
    ctx.fillStyle = "rgba(42,43,40,0.48)";
    ctx.fillRect(x, 0, 2, 128);
    ctx.fillStyle = "rgba(255,251,235,0.48)";
    ctx.fillRect(x + 2, 0, 1, 128);
    for (const side of [6, 121]) {
      for (const y of [7, 119]) {
        ctx.fillStyle = "#65635b";
        ctx.fillRect(x + side, y, 3, 3);
        ctx.fillStyle = "#dad6c9";
        ctx.fillRect(x + side, y, 2, 1);
      }
    }
  }
  if (engraved) {
    // Interlaced curves recall the pale ornament painted across the anime shell.
    for (const offset of [-256, 0, 256, 512]) {
      ctx.save();
      ctx.translate(offset, 0);
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass ? "rgba(255,246,214,.81)" : "rgba(61,63,61,.7)";
        ctx.lineWidth = pass ? 3 : 6;
        ctx.beginPath();
        ctx.moveTo(-8, 100);
        ctx.bezierCurveTo(41, 110, 92, 14, 163, 25);
        ctx.bezierCurveTo(228, 37, 183, 101, 148, 81);
        ctx.bezierCurveTo(119, 63, 148, 39, 160, 55);
        ctx.moveTo(27, 91);
        ctx.bezierCurveTo(84, 51, 110, 101, 95, 103);
        ctx.bezierCurveTo(76, 113, 60, 78, 99, 64);
        ctx.moveTo(171, 80);
        ctx.bezierCurveTo(220, 93, 241, 100, 265, 99);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.fillStyle = "#bcad8e";
    ctx.fillRect(0, 8, 512, 2);
    ctx.fillRect(0, 119, 512, 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 2;
  return map;
}

function rockTexture(random: () => number) {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const pixels = ctx.createImageData(size, size);
  const lattices = [4, 8, 16, 32, 64].map((n) => ({
    n,
    values: Float32Array.from({ length: n * n }, random),
  }));
  function noise(x: number, y: number, octave: number) {
    const { n, values } = lattices[octave];
    const xx = (x * n + n * 32) % n,
      yy = (y * n + n * 32) % n;
    const ix = Math.floor(xx),
      iy = Math.floor(yy),
      fx = xx - ix,
      fy = yy - iy;
    const top = THREE.MathUtils.lerp(
      values[iy * n + ix],
      values[iy * n + ((ix + 1) % n)],
      fx,
    );
    const bottom = THREE.MathUtils.lerp(
      values[((iy + 1) % n) * n + ix],
      values[((iy + 1) % n) * n + ((ix + 1) % n)],
      fx,
    );
    return THREE.MathUtils.lerp(top, bottom, fy);
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size;
      const distortion = noise(u, v, 0) * 0.2 + noise(u, v, 2) * 0.044;
      const vein = Math.pow(
        1 - Math.abs(Math.sin((u * 3 - v + distortion) * Math.PI * 5)),
        6,
      );
      const grain =
        126 +
        32 * noise(u + distortion, v, 0) +
        27 * noise(u * 2 + distortion, v, 1) +
        22 * noise(u + distortion, v, 3) +
        21 * noise(u, v, 4) +
        29 * vein +
        12 * random();
      pixels.data.set([grain, grain + 1, grain, 255], (y * size + x) * 4);
    }
  ctx.putImageData(pixels, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 2;
  return map;
}

class Instances {
  private transforms: THREE.Matrix4[] = [];
  private paints: string[] = [];
  private pivot = new THREE.Object3D();
  add(p: Point, size: Point, paint: string, yaw = 0, tilt = 0) {
    this.pivot.position.set(...p);
    this.pivot.scale.set(...size);
    this.pivot.rotation.set(tilt, yaw, 0, "YXZ");
    this.pivot.updateMatrix();
    this.transforms.push(this.pivot.matrix.clone());
    this.paints.push(paint);
  }
  mesh(geometry: THREE.BufferGeometry, material: THREE.Material) {
    const mesh = new THREE.InstancedMesh(
      geometry,
      material,
      this.transforms.length,
    );
    this.transforms.forEach((matrix, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, colour(this.paints[i]));
    });
    mesh.computeBoundingSphere();
    return mesh;
  }
}

function arcade(
  shell: Surface,
  lanterns: Surface,
  outer: Surface,
  wall: ProfilePoint[],
  start: number,
  arc: number,
  centre: number,
  engraved: boolean,
) {
  const [base, low] = wall[0],
    [top, high, paint] = wall[1];
  const bays = Math.ceil((base * arc) / 0.43),
    span = arc / bays;
  const radiusAt = (y: number) =>
    THREE.MathUtils.lerp(base, top, (y - low) / (high - low));
  for (let i = 0; i < bays; i++) {
    const a = start + i * span,
      b = a + span;
    if (Math.cos(3 * ((a + b) / 2 - centre)) < 0.37) {
      outer.profile(wall, 3, a, span, engraved);
      continue;
    }
    const depth = 0.094;
    const left = a + span * 0.12,
      right = b - span * 0.12;
    for (const [edge, width] of [
      [a, left - a],
      [right, b - right],
    ]) {
      shell.profile(wall, 1, edge, width);
    }
    const spring = low + (high - low) * 0.45;
    for (let j = 0; j < 8; j++) {
      const arch = (step: number): [number, number] => {
        const u = (step / 8) * Math.PI;
        return [
          (left + right) / 2 - (Math.cos(u) * (right - left)) / 2,
          spring + Math.sin(u) * (high - low) * 0.47,
        ];
      };
      const [p, py] = arch(j),
        [q, qy] = arch(j + 1);
      const p0 = polar(radiusAt(py), p, py),
        q0 = polar(radiusAt(qy), q, qy);
      shell.face([p0, q0, polar(top, q, high), polar(top, p, high)], paint);
      shell.face(
        [
          p0,
          polar(radiusAt(py) - depth, p, py),
          polar(radiusAt(qy) - depth, q, qy),
          q0,
        ],
        "#776e60",
      );
    }
    for (const edge of [left, right]) {
      shell.face(
        [
          polar(base, edge, low),
          polar(base - depth, edge, low),
          polar(radiusAt(spring) - depth, edge, spring),
          polar(radiusAt(spring), edge, spring),
        ],
        "#8a7d69",
      );
    }
    shell.profile(
      [
        [base - depth, low, ""],
        [top - depth, high, "#353b38"],
      ],
      3,
      left,
      right - left,
    );
    if (i % 5 !== 1) {
      const r = base - depth + 0.014,
        lit = ["#ba753a", "#edb875", "#cf8c51"][i % 3];
      for (const shift of [0.28, 0.61]) {
        const lamp = left + (right - left) * shift,
          end = lamp + span * 0.105;
        const bottom = low + 0.016,
          edge = low + (high - low) * (i % 3 ? 0.55 : 0.71);
        lanterns.face(
          [
            polar(r, lamp, bottom),
            polar(r, end, bottom),
            polar(r, end, edge),
            polar(r, lamp, edge),
          ],
          lit,
        );
      }
    }
  }
}

function buildFloors(
  shell: Surface,
  frieze: Surface,
  lanterns: Surface,
  beams: Instances,
  random: () => number,
) {
  for (let floor = 1; floor <= 100; floor++) {
    const y = floorHeight(floor),
      r = floorRadius(floor);
    const paint = steel[Math.floor(random() * steel.length)];
    shell.profile([
      [r - 0.135, y - 0.027, paint],
      [r - 0.025, y - 0.024, "#414a4d"],
      [r, y - 0.005, paint],
      [r, y + 0.027, paint],
      [r - 0.12, y + 0.034, "#b5af9e"],
      [r - 0.15, y + floorRise - 0.025, "#4b5655"],
    ]);
  }
  // Armour belts deliberately overlap only part of the circumference on several
  // floors. Their staggered ends break up the conical exterior when it turns.
  const belts = [
    [2, 4, 0.21, 1],
    [8, 4, 0.07, 0.92],
    [15, 5, 0.15, 0.79],
    [24, 5, 0.22, 1],
    [30, 3, 0.27, 0.87],
    [38, 5, 0.2, 0.83],
    [46, 4, 0.1, 0.9],
    [55, 5, 0.3, 0.83],
    [61, 3, 0.1, 0.68],
    [69, 5, 0.14, 0.95],
    [81, 3, 0.12, 0.86],
    [87, 3, 0.13, 1],
    [94, 3, 0.09, 1],
  ];
  for (const [floor, height, lip, fraction] of belts) {
    const y = floorHeight(floor),
      h = floorRise * height;
    const r = floorRadius(floor) + lip,
      top = floorRadius(floor + height) + lip;
    const start = random() * TAU;
    const arc = TAU * fraction;
    const count = Math.max(48, Math.round(88 * fraction));
    shell.profile(
      [
        [r - 0.27, y - 0.05, ""],
        [r, y + 0.018, "#555b5a"],
        [r, y + 0.046, "#c3bdab"],
        [r - 0.015, y + 0.068, "#7b817d"],
      ],
      count,
      start,
      arc,
    );
    const wall: ProfilePoint[] = [
      [r - 0.015, y + 0.065, ""],
      [top, y + h - 0.035, floor % 3 ? "#a8a69d" : "#90948f"],
    ];
    const ornament = [8, 15, 24, 38, 55, 69].includes(floor);
    const outer = ornament ? frieze : shell;
    if ([2, 24, 55, 87].includes(floor)) {
      arcade(
        shell,
        lanterns,
        outer,
        wall,
        start,
        arc,
        0.39 + floor * 0.016,
        ornament,
      );
    } else outer.profile(wall, count, start, arc, ornament);
    shell.profile(
      [
        [top, y + h - 0.035, ""],
        [top + 0.012, y + h, "#c2b9a7"],
        [top - lip - 0.04, y + h + 0.015, "#8c9183"],
      ],
      count,
      start,
      arc,
    );
    if (fraction < 1) {
      for (const end of [start, start + arc]) {
        shell.face(
          [
            polar(r - lip - 0.11, end, y),
            polar(r, end, y + 0.02),
            polar(top, end, y + h),
            polar(top - lip - 0.11, end, y + h),
          ],
          "#697171",
        );
      }
    }
    if (floor % 3 === 0 || floor === 2) {
      const slots = Math.round(r * 17);
      for (let i = 0; i < slots; i++) {
        const angle = start + (i / slots) * arc;
        beams.add(
          polar(r - 0.012, angle, y + 0.102),
          [0.09, 0.039, 0.022],
          "#424a49",
          angle,
        );
      }
    }
  }
}

function buildTerraces(
  shell: Surface,
  blocks: Instances,
  spires: Instances,
  random: () => number,
) {
  // The exterior does not establish street or tree positions. These small
  // inhabited ledges suggest the known settings on the first, 22nd and 50th floors.
  for (const [floor, centre, span] of [
    [1, -0.58, 1.06],
    [22, 0.48, 0.95],
    [50, -1.04, 0.86],
  ]) {
    const y = floorHeight(floor) + 0.032,
      radius = floorRadius(floor);
    const inside = radius - 0.035,
      width = floor === 22 ? 0.23 : 0.19;
    const parcels = 34;
    for (let i = 0; i < parcels; i++) {
      const a = centre - span / 2 + (span * i) / parcels,
        b = a + span / parcels;
      const outer =
        inside + width * Math.sin((Math.PI * (i + 0.5)) / parcels) + 0.05;
      const ground = floor === 22 ? "#626f51" : "#a39681";
      shell.face(
        [
          polar(inside, a, y),
          polar(inside, b, y),
          polar(outer, b, y),
          polar(outer, a, y),
        ],
        ground,
      );
      shell.face(
        [
          polar(outer - 0.035, a, y - 0.042),
          polar(outer - 0.035, b, y - 0.042),
          polar(outer, b, y),
          polar(outer, a, y),
        ],
        "#777b6d",
      );
      if (outer - radius < 0.055) continue;
      const angle = (a + b) / 2;
      if (floor === 22) {
        const forest = ["#425a45", "#50664a", "#607557", "#435e50"];
        for (let tree = 0; tree < 4; tree++) {
          const h = 0.025 + random() * 0.034;
          spires.add(
            polar(
              radius + 0.012 + random() * (outer - radius - 0.035),
              a + random() * (b - a),
              y + h / 2,
            ),
            [h * 0.35, h, h * 0.35],
            forest[i % forest.length],
            angle,
          );
        }
        // Water is visible between the woods and the outer lip of this shelf.
        shell.face(
          [
            polar(outer - 0.043, a, y + 0.002),
            polar(outer - 0.043, b, y + 0.002),
            polar(outer - 0.012, b, y + 0.002),
            polar(outer - 0.012, a, y + 0.002),
          ],
          "#698884",
        );
      } else {
        for (let house = 0; house < 2; house++) {
          const w = 0.028 + random() * 0.026,
            h = 0.027 + 0.027 * random();
          const [x, , z] = polar(
            radius + 0.033 + random() * (outer - radius - 0.055),
            a + random() * (b - a),
            y,
          );
          blocks.add([x, y + h / 2, z], [w, h, w * 1.29], "#b2a18a", angle);
          spires.add(
            [x, y + h + w * 0.25, z],
            [w * 0.75, w * 0.55, w * 0.94],
            i % 3 ? "#775950" : "#656568",
            angle,
          );
        }
      }
    }
  }
}

function buildFoundation(
  shell: Surface,
  rock: Surface,
  beams: Instances,
  needles: Instances,
  random: () => number,
) {
  // Two courses of flared armour surround the rocky lower half.
  for (const [lowerY, outer, upperY, inner, offset] of [
    [-1.07, 5.79, -0.025, 4.46, 0],
    [-1.95, 5.35, -1.08, 4.74, 0.11],
  ]) {
    const count = 30;
    for (let n = 0; n < count; n++) {
      const a = (TAU * n) / count + offset,
        b = a + TAU / count - 0.007;
      const mid = (a + b) / 2,
        out = outer + random() * 0.075;
      const plate = steel[Math.floor(random() * steel.length)];
      const left = polar(out, a, lowerY),
        right = polar(out, b, lowerY);
      const peak = polar(inner, mid, upperY);
      shell.face([left, right, peak], plate);
      shell.face([left, peak, polar(inner, a, upperY)], "#7e8584");
      shell.face([right, polar(inner, b, upperY), peak], "#99998e");
      shell.face(
        [
          polar(out - 0.19, a, lowerY - 0.08),
          polar(out - 0.19, b, lowerY - 0.08),
          right,
          left,
        ],
        "#4c5555",
      );
      for (const side of [a + 0.015, b - 0.015]) {
        const q = polar(inner + 0.04, side, upperY - 0.014);
        shell.face(
          [
            polar(out, side, lowerY + 0.012),
            polar(out, side + 0.006, lowerY + 0.012),
            polar(inner + 0.04, side + 0.006, upperY - 0.014),
            q,
          ],
          "#c0b9a6",
        );
      }
    }
    shell.profile(
      [
        [inner - 0.1, lowerY - 0.13, ""],
        [outer - 0.18, lowerY - 0.09, "#51595c"],
        [inner, upperY - 0.05, "#69716e"],
      ],
      80,
    );
  }
  for (let i = 0; i < 14; i++) {
    const a = (i * TAU) / 14 + 0.15,
      width = 0.031;
    const spine = [
      [5.86, -1.03],
      [5.69, -1.44],
      [5.31, -1.87],
      [4.76, -2.48],
      [4.07, -2.92],
    ];
    for (let k = 1; k < spine.length; k++) {
      const [r0, y0] = spine[k - 1],
        [r1, y1] = spine[k];
      const ridge0 = polar(r0 + 0.14, a, y0),
        ridge1 = polar(r1 + 0.09, a, y1);
      for (const side of [-1, 1]) {
        shell.face(
          [
            polar(r0 - 0.13, a + side * width, y0),
            ridge0,
            ridge1,
            polar(r1 - 0.1, a + side * width * 0.82, y1),
          ],
          side > 0 ? "#aaa493" : "#626b6b",
        );
      }
    }
  }
  const levels = [
    [-7.55, 0.1],
    [-6.97, 0.36],
    [-6.12, 0.79],
    [-6.0, 1.05],
    [-5.39, 1.1],
    [-5.19, 1.68],
    [-4.62, 1.96],
    [-4.28, 2.66],
    [-3.84, 2.83],
    [-3.72, 3.2],
    [-2.91, 3.79],
    [-2.56, 3.83],
    [-2.27, 4.32],
    [-1.74, 4.67],
    [-1.6, 4.27],
  ];
  const sides = 80;
  const shape = Array.from({ length: sides }, () => 0.86 + random() * 0.23);
  let below: Point[] | undefined;
  levels.forEach(([y, radius], level) => {
    const current = shape.map((noise, index) => {
      const angle = (index * TAU) / sides;
      const p = polar(
        radius * (noise + random() * 0.055),
        angle + 0.012 * Math.sin(level + index),
        y + random() * 0.16,
      );
      p[0] += 0.2 * Math.sin(y * 1.16);
      p[2] += 0.23 * Math.cos(y);
      return p;
    });
    if (below) {
      for (let i = 0; i < sides; i++) {
        const next = (i + 1) % sides;
        const u0 = (i * 7) / sides,
          u1 = ((i + 1) * 7) / sides;
        const lower = levels[level - 1][0] * 0.32,
          upper = y * 0.32;
        const seam = Math.floor((shape[i] - 0.86) * 25) % stone.length;
        const tint = stone[seam];
        rock.face([below[i], below[next], current[next]], tint, [
          u0,
          lower,
          u1,
          lower,
          u1,
          upper,
        ]);
        rock.face([below[i], current[next], current[i]], tint, [
          u0,
          lower,
          u1,
          upper,
          u0,
          upper,
        ]);
      }
    }
    below = current;
  });
  for (let i = 0; i < 190; i++) {
    const level = 4 + Math.floor(random() * 9),
      [y, r] = levels[level];
    const a = random() * TAU,
      w = 0.025 + random() * 0.195;
    const h = 0.14 + Math.pow(random(), 2) * 1.18;
    needles.add(
      polar(r * (0.89 + random() * 0.1), a, y - h * 0.3),
      [w, h, w * 0.76],
      stone[i % stone.length],
      a,
      Math.PI - random() * 0.23,
    );
  }
  for (let wing = 0; wing < 8; wing++) {
    const angle = (wing * TAU) / 8;
    const length = wing % 2 ? 8.8 : 10.62;
    const at = (radius: number, cross: number, y: number): Point => [
      Math.sin(angle) * radius + Math.cos(angle) * cross,
      y,
      Math.cos(angle) * radius - Math.sin(angle) * cross,
    ];
    const sections = [
      [4.44, 0.74, -0.16],
      [5.76, 0.59, -0.68],
      [length - 1.2, 0.29, -0.57],
      [length, 0.045, -0.53],
    ];
    for (let j = 1; j < sections.length; j++) {
      const [r0, w0, y0] = sections[j - 1],
        [r1, w1, y1] = sections[j];
      for (const side of [-1, 1]) {
        shell.face(
          [
            at(r0, 0, y0 + 0.05),
            at(r1, 0, y1 + 0.05),
            at(r1, side * w1, y1),
            at(r0, side * w0, y0),
          ],
          "#939b97",
        );
        shell.face(
          [
            at(r0, side * w0, y0),
            at(r1, side * w1, y1),
            at(r1, side * w1, y1 - 0.08),
            at(r0, side * w0, y0 - 0.09),
          ],
          "#555e5f",
        );
      }
      shell.face(
        [
          at(r0, -w0, y0 - 0.09),
          at(r0, w0, y0 - 0.09),
          at(r1, w1, y1 - 0.08),
          at(r1, -w1, y1 - 0.08),
        ],
        "#666c6d",
      );
    }
    for (const [radial, w, height] of [
      [length - 0.42, 0.075, 1.55],
      [length - 1.18, 0.08, 1.32],
    ]) {
      beams.add(
        at(radial, 0, -0.4),
        [w * 2.75, 0.27, w * 2.75],
        "#8d9391",
        angle,
      );
      beams.add(
        at(radial, 0, height / 2 - 0.34),
        [w, height, w * 1.25],
        "#c6c0aa",
        angle,
      );
      needles.add(
        at(radial, 0, height - 0.19),
        [w * 0.72, 0.3, w * 0.92],
        "#cec7b3",
        angle,
      );
      needles.add(
        at(radial, 0, -1.13),
        [w * 1.4, 1.04, w * 1.4],
        "#676e6b",
        angle,
        Math.PI,
      );
      needles.add(
        at(radial, 0, -0.79),
        [w * 2.3, 0.41, w * 2.3],
        "#989a8e",
        angle,
        Math.PI,
      );
    }
  }
}

function buildCrown(
  shell: Surface,
  blocks: Instances,
  columns: Instances,
  spires: Instances,
  random: () => number,
) {
  const base = floorHeight(100);
  shell.profile(
    [
      [0.78, base - 0.04, ""],
      [0.83, base + 0.06, "#aaa99b"],
      [0.81, base + 0.34, "#949692"],
      [0.7, base + 0.4, "#cac3af"],
      [0.02, base + 0.4, "#a5a298"],
    ],
    54,
  );
  for (let i = 0; i < 28; i++) {
    const a = (i * TAU) / 28;
    blocks.add(
      polar(0.814, a, base + 0.22),
      [0.083, 0.145, 0.014],
      "#424e52",
      a,
    );
  }
  const ruby = ["#934751", "#9c5655", "#a85c5c", "#88505a", "#a86b60"];
  for (let i = 0; i < 29; i++) {
    const a = i * 2.39996,
      r = Math.sqrt(i / 30) * 0.67;
    const width = 0.064 + random() * 0.104;
    const h = (1 - r) * 0.9 + random() * 0.32 + (i < 2 ? 0.25 : 0);
    const foot = base + 0.39,
      top = foot + h;
    const [x, , z] = polar(r, a, foot);
    columns.add(
      [x, foot + h / 2, z],
      [width, h, width],
      ruby[i % ruby.length],
      a,
    );
    columns.add(
      [x, top - 0.02, z],
      [width * 1.15, 0.09, width * 1.15],
      "#b48675",
      a,
    );
    spires.add(
      [x, top + width * 1.45, z],
      [width * 1.14, width * 2.95, width * 1.14],
      "#853f4a",
      a,
    );
    if (i % 3 === 0) {
      spires.add(
        [x, top + width * 3.45, z],
        [width * 0.11, width * 2.1, width * 0.11],
        "#c2af92",
        a,
      );
    }
  }
  const foot = base + 1.43;
  columns.add([0, foot + 0.27, 0], [0.115, 0.66, 0.115], "#a65a5c");
  spires.add([0, foot + 0.84, 0], [0.13, 0.55, 0.13], "#934953");
  spires.add([0, foot + 1.22, 0], [0.016, 0.29, 0.016], "#cfb998");
}

// A sector is removed along two vertical radii. The plate ends meet precisely
// the same radial planes used to cut the outer shell.
const cutStart = -0.34;
const cutEnd = 1.8;

function createSection() {
  const plate = new Surface();
  const sides = 64,
    arc = TAU - (cutEnd - cutStart);
  const edges = [cutStart, cutEnd];
  plate.profile(
    [
      [1, -0.5, ""],
      [1, 0.5, "#848d85"],
    ],
    sides,
    cutEnd,
    arc,
  );
  for (let i = 0; i < sides; i++) {
    const a = cutEnd + (i / sides) * arc,
      b = cutEnd + ((i + 1) / sides) * arc;
    plate.face([polar(1, a, 0.5), polar(1, b, 0.5), [0, 0.5, 0]], "#82948a");
    plate.face([[0, -0.5, 0], polar(1, b, -0.5), polar(1, a, -0.5)], "#575f62");
  }
  for (const a of edges) {
    plate.face(
      [[0, -0.5, 0], polar(1, a, -0.5), polar(1, a, 0.5), [0, 0.5, 0]],
      "#e2bb86",
    );
  }
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.85,
  });
  const unit = plate.mesh(material).geometry;
  const floors = new THREE.InstancedMesh(unit, material, 100);
  const matrix = new THREE.Matrix4();
  const posts = new Instances();
  for (let floor = 1; floor <= 100; floor++) {
    const r = floorRadius(floor) - 0.105,
      y = floorHeight(floor);
    matrix
      .makeScale(r, floor % 10 === 0 ? 0.023 : 0.014, r)
      .setPosition(0, y, 0);
    floors.setMatrixAt(floor - 1, matrix);
    const tints = [
      "#d9dfca",
      "#d2cdaf",
      "#b8c9b5",
      "#d9c7b7",
      "#b5cace",
      "#c8cac2",
    ];
    floors.setColorAt(
      floor - 1,
      colour(
        floor % 10 === 0
          ? "#fff3d8"
          : tints[Math.floor(floor / 4) % tints.length],
      ),
    );
    // Each post ends at the deck immediately above. Only the exposed bays are
    // needed, since the rear arc is enclosed by the shell.
    if (floor < 100)
      for (const edge of edges)
        for (const fraction of [0.16, 0.41, 0.67, 0.87]) {
          const side = edge === cutStart ? -1 : 1;
          posts.add(
            polar(r * fraction, edge + side * 0.026, y + floorRise / 2),
            [0.034, floorRise, 0.04],
            "#7a837e",
            edge,
          );
        }
  }
  floors.computeBoundingSphere();
  const postMaterial = new THREE.MeshStandardMaterial({ roughness: 0.84 });
  const supports = posts.mesh(new THREE.BoxGeometry(1, 1, 1), postMaterial);
  const highlightMaterial = new THREE.MeshBasicMaterial({
    color: "#ffd291",
    toneMapped: false,
  });
  const selected = new THREE.Group();
  const beam = new THREE.BoxGeometry(0.034, 0.035, 1);
  for (const edge of edges) {
    const line = new THREE.Mesh(beam, highlightMaterial);
    line.rotation.y = edge;
    selected.add(line);
  }
  const section = new THREE.Group();
  section.name = "Longitudinal section, floors 1 to 100";
  section.add(floors, supports, selected);
  const random = randomSequence(100);
  const land = document.createElement("canvas");
  land.width = land.height = 512;
  const ctx = land.getContext("2d")!;
  ctx.fillStyle = "#667358";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = ["#627153", "#707856", "#788160", "#536b57", "#7b8064"][
      Math.floor(random() * 5)
    ];
    ctx.beginPath();
    ctx.ellipse(
      random() * 522 - 5,
      random() * 522 - 5,
      2 + random() * 13,
      1 + random() * 8,
      -0.42,
      0,
      TAU,
    );
    ctx.fill();
  }
  ctx.strokeStyle = "#85978b";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(192, -15);
  ctx.bezierCurveTo(290, 140, 75, 162, 220, 288);
  ctx.bezierCurveTo(449, 459, 202, 398, 331, 542);
  ctx.stroke();
  ctx.strokeStyle = "#b8aa86";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(30, 497);
  ctx.bezierCurveTo(140, 223, 403, 222, 475, 42);
  ctx.stroke();
  const landscape = new THREE.CanvasTexture(land);
  landscape.colorSpace = THREE.SRGBColorSpace;
  const sill = new THREE.Mesh(
    new THREE.CylinderGeometry(floorRadius(1), floorRadius(1), 0.045, 72),
    new THREE.MeshStandardMaterial({ map: landscape, roughness: 0.94 }),
  );
  sill.position.y = -0.034;
  section.add(sill);
  const houses = new Instances(),
    trees = new Instances();
  for (let i = 0; i < 110; i++) {
    const a = random() * TAU,
      r = Math.sqrt(random()) * 0.77;
    const [x, , z] = polar(r, a, 0);
    const h = 0.038 + random() * 0.048;
    houses.add(
      [x + 1.67, h / 2 - 0.01, z + 1.95],
      [0.042, h, 0.071],
      "#ad9a7c",
      -0.4,
    );
    trees.add(
      [x + 1.67, h + 0.008, z + 1.95],
      [0.04, 0.04, 0.058],
      "#875b4b",
      -0.4,
    );
  }
  for (let i = 0; i < 280; i++) {
    const h = 0.04 + random() * 0.1;
    const a = cutStart + random() * (cutEnd - cutStart),
      r = 1.05 + random() * 3.43;
    const p = polar(r, a, h / 2 - 0.014);
    if (Math.hypot(p[0] - 1.67, p[2] - 1.95) > 0.9)
      trees.add(p, [h * 0.27, h, h * 0.3], "#4c624b", a);
  }
  const village = houses.mesh(new THREE.BoxGeometry(1, 1, 1), postMaterial);
  const grove = trees.mesh(new THREE.ConeGeometry(1, 1, 5), postMaterial);
  section.add(village, grove);
  function mark(floor: number | null) {
    selected.visible = floor !== null;
    if (floor === null) return;
    const r = floorRadius(floor) - 0.075;
    selected.children.forEach((line, i) => {
      const angle = edges[i],
        inside = angle + (i ? -0.006 : 0.006);
      line.position.set(...polar(r / 2, inside, floorHeight(floor) + 0.012));
      line.scale.z = r;
    });
  }
  return {
    section,
    mark,
    dispose() {
      floors.dispose();
      unit.dispose();
      material.dispose();
      supports.dispose();
      supports.geometry.dispose();
      postMaterial.dispose();
      beam.dispose();
      highlightMaterial.dispose();
      sill.geometry.dispose();
      sill.material.dispose();
      landscape.dispose();
      village.dispose();
      village.geometry.dispose();
      grove.dispose();
      grove.geometry.dispose();
    },
  };
}

export function createAincrad(compact = false) {
  const random = randomSequence(20221106);
  const resolution = compact ? 48 : 96;
  const shell = new Surface(resolution),
    frieze = new Surface(resolution),
    rock = new Surface(),
    lanterns = new Surface();
  const blocks = new Instances(),
    needles = new Instances(),
    columns = new Instances();
  const wallDetails = new Instances(),
    terraceRoofs = new Instances();
  buildFloors(shell, frieze, lanterns, wallDetails, random);
  buildFoundation(shell, rock, blocks, needles, random);
  buildCrown(shell, blocks, columns, needles, random);
  buildTerraces(shell, wallDetails, terraceRoofs, random);
  const plateMap = plateTexture(false, random),
    friezeMap = plateTexture(true, random),
    rockMap = rockTexture(random);
  const shellMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: plateMap,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.21,
  });
  const friezeMaterial = shellMaterial.clone();
  friezeMaterial.map = friezeMap;
  const stoneMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.97,
    map: rockMap,
    bumpMap: rockMap,
    bumpScale: 0.065,
  });
  const detailMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.76,
    metalness: 0.18,
  });
  const wallMaterial = detailMaterial.clone();
  const litMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const group = new THREE.Group();
  group.name = "Aincrad";
  group.add(
    shell.mesh(shellMaterial),
    frieze.mesh(friezeMaterial),
    rock.mesh(stoneMaterial, 0.72),
    blocks.mesh(new THREE.BoxGeometry(1, 1, 1), detailMaterial),
    columns.mesh(new THREE.CylinderGeometry(1, 1, 1, 8), detailMaterial),
    needles.mesh(new THREE.ConeGeometry(1, 1, 5), detailMaterial),
    wallDetails.mesh(new THREE.BoxGeometry(1, 1, 1), wallMaterial),
    terraceRoofs.mesh(new THREE.ConeGeometry(1, 1, 5), wallMaterial),
    lanterns.mesh(litMaterial),
  );
  for (const mesh of group.children) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  const outerMeshes = [...group.children] as THREE.Mesh[];
  const planes = [
    new THREE.Plane(
      new THREE.Vector3(-Math.cos(cutStart), 0, Math.sin(cutStart)),
      0,
    ),
    new THREE.Plane(
      new THREE.Vector3(Math.cos(cutEnd), 0, -Math.sin(cutEnd)),
      0,
    ),
    new THREE.Plane(new THREE.Vector3(0, -1, 0), -0.022),
    new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorHeight(100) - 0.06),
  ];
  let interior: ReturnType<typeof createSection> | undefined;
  let selected: number | null = null;
  function sectionAmount(progress: number) {
    if (!interior && progress > 0) {
      interior = createSection();
      interior.mark(selected);
      group.add(interior.section);
      for (const material of [
        shellMaterial,
        friezeMaterial,
        wallMaterial,
        litMaterial,
      ]) {
        material.clippingPlanes = planes;
        material.clipIntersection = true;
        material.clipShadows = true;
        material.needsUpdate = true;
      }
    }
    if (!interior) return;
    planes[0].constant = (1 - progress) * 6.5;
    interior.section.visible = progress > 0;
  }
  function markFloor(floor: number | null) {
    selected = floor;
    interior?.mark(floor);
  }
  function dispose() {
    interior?.dispose();
    for (const mesh of outerMeshes) {
      mesh.geometry.dispose();
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
    }
    for (const material of [
      shellMaterial,
      friezeMaterial,
      stoneMaterial,
      detailMaterial,
      wallMaterial,
      litMaterial,
    ])
      material.dispose();
    plateMap.dispose();
    friezeMap.dispose();
    rockMap.dispose();
  }
  return { group, sectionAmount, markFloor, dispose };
}
