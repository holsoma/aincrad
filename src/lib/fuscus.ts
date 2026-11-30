import * as THREE from "three";
import { StoneBatch, inlay, type Point } from "./fuscus-stone";

// The blue phase in Scherzo's second trailer: the brow, eyes and broken
// jaw are suspended without a neck. The stone hand emerges separately.
export function createFuscus(map: THREE.Texture) {
  const rock = (colour: number, emissive: number) =>
    new THREE.MeshStandardMaterial({
      color: colour,
      emissive,
      map,
      bumpMap: map,
      bumpScale: 0.043,
      roughness: 0.79,
      metalness: 0.19,
      side: THREE.DoubleSide,
    });
  const basalt = rock(0x454662, 0x05091b),
    ridge = rock(0x657296, 0x07132b),
    deep = rock(0x282a42, 0x030615),
    blue = rock(0x344f79, 0x031531);
  const cyan = new THREE.MeshBasicMaterial({
    color: 0x50e4ff,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const cobalt = new THREE.MeshBasicMaterial({
    color: 0x2864e9,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const iris = new THREE.MeshBasicMaterial({
    color: 0xf246b8,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const rings = new THREE.MeshBasicMaterial({
    color: 0x8f247c,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const spark = new THREE.MeshBasicMaterial({
    color: 0xffafe7,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const head = new THREE.Group(),
    mask = new StoneBatch();
  mask.loft(
    deep,
    [
      [-1.44, 0.26, 0.38],
      [-1.04, 0.79, 0.7],
      [-0.62, 1.14, 0.84],
      [0.03, 1.31, 0.89],
      [0.54, 1.36, 0.85],
      [1.05, 1.09, 0.73],
      [1.34, 0.62, 0.53],
      [1.49, 0.22, 0.22],
    ],
    12,
    Math.PI / 12,
  );

  for (const side of [-1, 1]) {
    const mirror = (p: Point): Point => [p[0] * side, p[1], p[2]];
    const facet = (mat: THREE.Material, edge: Point[], pivot: Point) => {
      const loop = edge.map(mirror);
      if (side < 0) loop.reverse();
      mask.plate(mat, loop, mirror(pivot));
    };
    facet(
      basalt,
      [
        [0.1, 0.38, 0.9],
        [0.36, 1.12, 0.73],
        [0.85, 1.19, 0.53],
        [1.28, 0.79, 0.41],
        [1.42, 0.28, 0.37],
        [0.99, 0.38, 0.79],
        [0.72, 0.49, 0.97],
      ],
      [0.79, 0.76, 0.95],
    );
    facet(
      ridge,
      [
        [0.012, -0.055, 1.32],
        [0.23, 0.49, 1.12],
        [0.72, 0.65, 1.01],
        [1.28, 0.64, 0.68],
        [1.07, 0.49, 0.91],
        [0.66, 0.218, 1.16],
        [0.3, 0.035, 1.262],
      ],
      [0.61, 0.4, 1.25],
    );
    facet(
      blue,
      [
        [0.17, -0.1, 1.01],
        [0.51, -0.23, 0.99],
        [1.13, 0.12, 0.79],
        [0.98, -0.28, 0.83],
        [0.64, -0.63, 1.0],
        [0.22, -0.69, 1.01],
      ],
      [0.69, -0.34, 1.075],
    );
    facet(
      basalt,
      [
        [1.12, 0.17, 0.78],
        [1.4, 0.4, 0.37],
        [1.5, 0.03, 0.23],
        [1.23, -0.54, 0.39],
        [0.91, -0.93, 0.56],
        [0.53, -1.1, 0.7],
        [0.72, -0.71, 0.89],
      ],
      [1.04, -0.45, 0.77],
    );
    facet(
      ridge,
      [
        [0.14, -0.76, 0.98],
        [0.74, -0.62, 0.9],
        [1.0, -0.47, 0.8],
        [0.73, -1.03, 0.78],
        [0.29, -1.27, 0.8],
        [0.02, -1.24, 0.81],
      ],
      [0.48, -0.89, 0.96],
    );
    facet(
      deep,
      [
        [1.23, 0.77, 0.27],
        [1.34, 0.89, -0.13],
        [1.54, 0.43, -0.27],
        [1.41, -0.19, -0.42],
        [1.29, -0.47, -0.09],
        [1.34, 0.04, 0.26],
      ],
      [1.53, 0.25, 0.015],
    );
    const trace = (points: Point[], mat: THREE.Material, width: number) =>
      inlay(mask, mat, points.map(mirror), width);
    trace(
      [
        [0.012, -0.051, 1.325],
        [0.3, 0.036, 1.267],
        [0.66, 0.22, 1.163],
        [1.01, 0.453, 0.952],
      ],
      cyan,
      0.018,
    );
    trace(
      [
        [0.64, -0.6, 1.018],
        [0.97, -0.255, 0.862],
        [1.12, -0.124, 0.821],
      ],
      cyan,
      0.024,
    );
    trace(
      [
        [0.28, -1.244, 0.822],
        [0.63, -1.06, 0.839],
        [0.79, -0.9, 0.825],
      ],
      cobalt,
      0.015,
    );
    // Set the concentric magenta eyes under a low overhanging stone brow.
    const socket = new THREE.Group();
    socket.position.set(0.62 * side, 0.18, 0.964);
    socket.rotation.set(-0.06, side * 0.23, side * 0.3);
    const eye = new StoneBatch();
    const disk = new THREE.CircleGeometry(1, 40);
    eye.add(deep, disk, [0, 0.01, 0], [0.306, 0.216, 1]);
    eye.add(iris, disk, [0, 0, 0.012], [0.179, 0.172, 1]);
    eye.add(rings, disk, [0, 0, 0.014], [0.119, 0.114, 1]);
    eye.add(iris, disk, [0, 0, 0.017], [0.085, 0.082, 1]);
    eye.add(spark, disk, [0, 0, 0.019], [0.037, 0.038, 1]);
    eye.finish(socket, false);
    disk.dispose();
    head.add(socket);
  }
  mask.plate(
    blue,
    [
      [-0.48, 0.69, 0.91],
      [0, 1.39, 0.55],
      [0.48, 0.69, 0.91],
      [0.29, 0.33, 1.07],
      [0, -0.16, 1.23],
      [-0.29, 0.33, 1.07],
    ],
    [0, 0.55, 1.19],
  );
  mask.plate(
    basalt,
    [
      [-0.26, -0.2, 1.075],
      [0, 0.08, 1.18],
      [0.26, -0.2, 1.075],
      [0.38, -0.5, 1.02],
      [0, -0.65, 1.09],
      [-0.38, -0.5, 1.02],
    ],
    [0, -0.27, 1.115],
  );
  mask.plate(
    deep,
    [
      [-0.65, -0.61, 1.01],
      [0, -0.77, 1.08],
      [0.65, -0.61, 1.01],
      [0.33, -0.86, 1.01],
      [0, -0.93, 1.02],
      [-0.33, -0.86, 1.01],
    ],
    [0, -0.8, 1.12],
  );
  mask.plate(
    blue,
    [
      [-0.6, -0.59, 1.035],
      [-0.16, -0.55, 1.115],
      [0, -0.59, 1.13],
      [0.21, -0.52, 1.105],
      [0.58, -0.59, 1.04],
      [0.31, -0.91, 1.035],
      [0, -1.19, 0.89],
      [-0.34, -0.91, 1.032],
    ],
    [0, -0.81, 1.15],
  );
  for (const scale of [1, 0.66, 0.35]) {
    const d = 0.325 * scale,
      h = 0.45 * scale,
      cy = 0.69;
    inlay(
      mask,
      scale === 1 ? cobalt : cyan,
      [
        [0, cy + h, 1.18 - 0.27 * scale],
        [d, cy, 1.19 - 0.13 * scale],
        [0, cy - h, 1.208],
        [-d, cy, 1.19 - 0.13 * scale],
        [0, cy + h, 1.18 - 0.27 * scale],
      ],
      0.013 + scale * 0.004,
    );
  }
  mask.plate(
    cyan,
    [
      [-0.116, 0.01, 1.31],
      [0.116, 0.01, 1.31],
      [0, -0.22, 1.26],
    ],
    [0, -0.024, 1.34],
  );
  mask.finish(head);

  const hand = new THREE.Group(),
    carving = new StoneBatch();
  // A long gauntlet of nested stone, ending in four folded fingers and a
  // thumb crossing the palm. The channels continue across its wrist.
  carving.loft(
    deep,
    [
      [-2.9, 0.75, 0.65, 0, -0.24],
      [-1.8, 0.9, 0.7, 0.04, -0.28],
      [-0.56, 1.02, 0.76, 0, -0.17],
      [0.28, 0.88, 0.72],
      [0.65, 0.83, 0.68],
    ],
    9,
    0.11,
  );
  carving.loft(
    basalt,
    [
      [-2.83, 0.9, 0.77, 0, -0.23],
      [-2.51, 1.03, 0.85, 0, -0.22],
      [-0.97, 1.09, 0.83, 0, -0.16],
      [-0.7, 0.96, 0.76],
    ],
    8,
    0.12,
  );
  carving.loft(
    ridge,
    [
      [-0.65, 0.94, 0.75],
      [-0.54, 1.04, 0.83],
      [-0.41, 1.01, 0.82],
      [-0.33, 0.9, 0.72],
    ],
    10,
  );
  carving.loft(
    basalt,
    [
      [0.14, 0.86, 0.69],
      [0.56, 1.06, 0.76],
      [1.24, 1.22, 0.78],
      [1.58, 1.12, 0.71],
      [1.7, 0.91, 0.59],
    ],
    10,
  );
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.535,
      y = [1.42, 1.54, 1.42, 1.21][i],
      r = [0.26, 0.28, 0.265, 0.223][i];
    carving.loft(
      ridge,
      [
        [y - 0.53, r * 0.65, 0.23, x, 0.45],
        [y - 0.29, r * 1.04, 0.33, x, 0.56],
        [y + 0.03, r * 0.98, 0.34, x, 0.63],
        [y + 0.21, r * 0.83, 0.25, x, 0.59],
        [y + 0.25, r * 0.56, 0.14, x, 0.53],
      ],
      7,
      0.14 * i,
    );
    carving.loft(
      basalt,
      [
        [y + 0.12, r * 0.85, 0.32, x, 0.11],
        [y + 0.3, r * 1.06, 0.44, x, 0.18],
        [y + 0.52, r * 0.86, 0.36, x, 0.12],
        [y + 0.59, r * 0.48, 0.19, x, 0.02],
      ],
      7,
      0.2,
    );
    carving.box(
      deep,
      [x, y + 0.095, -0.42],
      [r * 1.72, 0.66, 0.43],
      [-0.3, 0, -x * 0.1],
    );
    inlay(
      carving,
      cobalt,
      [
        [x - 0.1, y - 0.31, 0.739],
        [x - 0.1, y + 0.03, 0.751],
        [x + 0.04, y + 0.21, 0.66],
      ],
      0.023,
    );
  }
  carving.box(
    ridge,
    [-0.98, 0.69, 0.53],
    [0.62, 1.02, 0.67],
    [-0.34, 0.16, 0.49],
  );
  carving.box(
    basalt,
    [-0.57, 0.98, 0.795],
    [0.96, 0.48, 0.5],
    [-0.16, -0.27, -0.33],
  );
  for (const x of [-0.57, 0, 0.57]) {
    const path: Point[] = [
      [x - 0.12, -2.63, 0.52],
      [x - 0.12, -1.28, 0.66],
      [x + 0.08, -0.92, 0.7],
      [x + 0.08, -0.4, 0.74],
      [x + 0.04, 0.16, 0.723],
      [x + 0.04, 0.68, 0.765],
    ];
    inlay(carving, blue, path, 0.075);
    inlay(
      carving,
      cyan,
      path.map(([a, b, c]) => [a, b, c + 0.082]),
      0.043,
    );
  }
  carving.finish(hand);
  return { head, hand };
}
