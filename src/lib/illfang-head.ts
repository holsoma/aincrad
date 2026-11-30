import * as THREE from "three";
import { illfangCel } from "./illfang-material";

type Point = [number, number, number];
type Ring = [z: number, top: number, bottom: number, halfWidth: number];
type Surface = "hide" | "metal" | "eye";
type Add = (
  joint: THREE.Group,
  geometry: THREE.BufferGeometry,
  colour: number,
  surface?: Surface,
) => void;

function mesh(points: Point[], indices: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(points.flat(), 3),
  );
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Flat bridge, bevelled jowls and a nearly horizontal lip. Each ring is seen
// from the nose; changing all four measurements lets the snout taper in profile.
function muzzle(rings: Ring[]) {
  const section = [
    [0, 1],
    [0.56, 0.96],
    [0.84, 0.81],
    [1, 0.43],
    [0.96, 0.17],
    [0.8, 0.015],
    [0.39, 0],
    [0, 0.035],
    [-0.39, 0],
    [-0.8, 0.015],
    [-0.96, 0.17],
    [-1, 0.43],
    [-0.84, 0.81],
    [-0.56, 0.96],
  ];
  const points: Point[] = [],
    faces: number[] = [],
    n = section.length;
  for (const [z, top, bottom, w] of rings) {
    for (const [x, h] of section)
      points.push([x * w, bottom + (top - bottom) * h, z]);
  }
  for (let j = 1; j < rings.length; j++)
    for (let i = 0; i < n; i++) {
      const a = (j - 1) * n + i,
        b = (j - 1) * n + ((i + 1) % n);
      faces.push(a, a + n, b, b, a + n, b + n);
    }
  const cap = points.length - n;
  for (let i = 1; i < n - 1; i++)
    faces.push(0, i, i + 1, cap, cap + i + 1, cap + i);
  return mesh(points, faces);
}

function paintedSnout(rings: Ring[]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const paint = canvas.getContext("2d")!;
  paint.fillStyle = "#ad4348";
  paint.fillRect(0, 0, 256, 256);
  // Unwrap from the underside, with the centre of the nasal ridge at x=128.
  // The stepped central marking and curled lip lines are painted on the hide.
  const shapes: [string, number[][]][] = [
    [
      "#46303e",
      [
        [86, 0],
        [169, 0],
        [159, 43],
        [166, 60],
        [150, 54],
        [153, 82],
        [144, 74],
        [148, 104],
        [138, 96],
        [135, 132],
        [126, 119],
        [121, 135],
        [117, 103],
        [108, 109],
        [113, 80],
        [102, 85],
        [106, 58],
        [97, 65],
      ],
    ],
    [
      "#75313e",
      [
        [107, 128],
        [122, 138],
        [137, 131],
        [145, 126],
        [139, 139],
        [126, 147],
        [118, 142],
        [111, 145],
      ],
    ],
    [
      "#833441",
      [
        [116, 151],
        [127, 155],
        [138, 149],
        [132, 158],
        [125, 162],
      ],
    ],
    [
      "#7d323e",
      [
        [173, 107],
        [179, 103],
        [189, 110],
        [205, 130],
        [192, 118],
        [184, 113],
      ],
    ],
    [
      "#7d323e",
      [
        [81, 110],
        [73, 110],
        [56, 135],
        [65, 116],
        [76, 103],
      ],
    ],
    [
      "#c25451",
      [
        [151, 166],
        [161, 160],
        [164, 172],
        [170, 188],
        [161, 181],
      ],
    ],
  ];
  for (const [colour, points] of shapes) {
    paint.fillStyle = colour;
    paint.beginPath();
    points.forEach(([x, y], i) =>
      i ? paint.lineTo(x, y) : paint.moveTo(x, y),
    );
    paint.closePath();
    paint.fill();
  }
  const base = muzzle(rings),
    index = base.getIndex()!;
  const sides = base.getAttribute("position").count / rings.length;
  const geometry = base.toNonIndexed(),
    uv = new Float32Array(index.count * 2);
  const start = rings[0][0],
    span = rings[rings.length - 1][0] - start;
  for (let t = 0; t < index.count; t += 3) {
    const ids = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
    const u = ids.map((id) => (0.5 + (id % sides) / sides) % 1);
    const seam = Math.max(...u) - Math.min(...u) > 0.5;
    ids.forEach((id, j) => {
      uv[(t + j) * 2] = u[j] + (seam && u[j] < 0.5 ? 1 : 0);
      uv[(t + j) * 2 + 1] =
        1 - (rings[Math.floor(id / sides)][0] - start) / span;
    });
  }
  base.dispose();
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  const material = illfangCel(map);
  material.vertexColors = false;
  const skin = new THREE.Mesh(geometry, material);
  skin.castShadow = skin.receiveShadow = true;
  return skin;
}

export function sculptIllfangHead(
  head: THREE.Group,
  jaw: THREE.Group,
  add: Add,
) {
  const ink = 0x232039,
    slate = 0x334157,
    red = 0xad4348;
  const upper = (rings: Ring[], colour: number) =>
    add(head, muzzle(rings), colour);
  const lower = (rings: Ring[], colour: number) =>
    add(jaw, muzzle(rings), colour);

  upper(
    [
      [-0.46, 0.63, -0.13, 0.31],
      [-0.26, 0.8, -0.22, 0.46],
      [0.07, 0.73, -0.13, 0.47],
      [0.29, 0.59, 0.025, 0.385],
      [0.46, 0.48, 0.18, 0.29],
    ],
    0x8b343f,
  );
  upper(
    [
      [-0.43, 0.73, 0.21, 0.34],
      [-0.19, 0.86, 0.26, 0.465],
      [0.07, 0.79, 0.34, 0.47],
      [0.25, 0.655, 0.39, 0.365],
      [0.39, 0.53, 0.39, 0.17],
    ],
    slate,
  );
  // The nose leather is part of the sloping upper profile. The dark front
  // stops below the bridge and the two sides of the lip overhang the teeth.
  head.add(
    paintedSnout([
      [0.16, 0.61, 0.15, 0.345],
      [0.35, 0.55, 0.205, 0.33],
      [0.54, 0.505, 0.225, 0.297],
      [0.73, 0.47, 0.195, 0.287],
      [0.87, 0.434, 0.166, 0.255],
      [0.964, 0.394, 0.194, 0.21],
      [1.005, 0.347, 0.235, 0.133],
    ]),
  );
  upper(
    [
      [0.943, 0.402, 0.361, 0.063],
      [0.977, 0.388, 0.326, 0.113],
      [1.005, 0.354, 0.29, 0.122],
      [1.02, 0.326, 0.275, 0.102],
      [1.025, 0.302, 0.28, 0.052],
    ],
    0x70323b,
  );
  upper(
    [
      [0.05, 0.278, -0.125, 0.248],
      [0.22, 0.237, -0.045, 0.31],
      [0.43, 0.245, 0.145, 0.27],
      [0.69, 0.248, 0.178, 0.231],
      [0.894, 0.234, 0.167, 0.198],
    ],
    0x44202f,
  );
  lower(
    [
      [-0.19, 0.225, -0.17, 0.28],
      [0.08, 0.196, -0.2, 0.37],
      [0.32, 0.08, -0.185, 0.331],
      [0.58, 0.07, -0.145, 0.291],
      [0.806, 0.075, -0.095, 0.245],
      [0.942, 0.087, -0.025, 0.17],
      [0.974, 0.065, 0.012, 0.096],
    ],
    0x833441,
  );
  lower(
    [
      [0.09, 0.213, 0.15, 0.27],
      [0.32, 0.096, 0.039, 0.286],
      [0.58, 0.092, 0.032, 0.244],
      [0.82, 0.099, 0.058, 0.205],
      [0.923, 0.094, 0.068, 0.126],
    ],
    0x3a202f,
  );
  const tongue = new THREE.Group();
  tongue.position.set(0, 0.085, 0.18);
  jaw.add(tongue);
  add(
    tongue,
    muzzle([
      [-0.12, 0.12, -0.04, 0.1],
      [0.015, 0.17, -0.06, 0.176],
      [0.17, 0.088, -0.035, 0.198],
      [0.38, 0.048, -0.02, 0.19],
      [0.52, 0.061, -0.009, 0.16],
      [0.601, 0.079, 0.019, 0.109],
      [0.625, 0.071, 0.041, 0.045],
    ]),
    0xc16778,
  );

  function patch(
    parent: THREE.Group,
    perimeter: Point[],
    centre: Point,
    colour: number,
    surface: Surface = "hide",
  ) {
    const faces: number[] = [];
    const mid = perimeter.length;
    for (let i = 0; i < mid; i++) faces.push(i, (i + 1) % mid, mid);
    add(parent, mesh([...perimeter, centre], faces), colour, surface);
  }
  // Cross-sections of a recurved tooth. The root is broad along the dental
  // arcade; the cutting edges converge on a tip behind the root.
  function fang(
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    length: number,
    rake: number,
  ) {
    const points: Point[] = [],
      faces: number[] = [];
    for (const [t, width] of [
      [0, 1],
      [0.27, 0.91],
      [0.7, 0.49],
      [1, 0.018],
    ]) {
      const cx = x * (1 - 0.05 * t * t),
        cz = z + rake * t * t;
      points.push(
        [cx - w * width, y + length * t, cz],
        [cx, y + length * t, cz + d * width],
        [cx + w * width, y + length * t, cz],
        [cx, y + length * t, cz - d * width],
      );
    }
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 4; i++) {
        const a = j * 4 + i,
          b = j * 4 + ((i + 1) % 4);
        faces.push(a, b, a + 4, b, b + 4, a + 4);
      }
    if (length < 0) faces.reverse();
    add(parent, mesh(points, faces), 0xe3cc91);
  }
  for (const side of [-1, 1]) {
    // Eye and cheek follow the same slanted plane. The pointed inner corner
    // sits low against the bridge, with the outer corner buried under the mane.
    function cheek(x: number, y: number, offset = 0): Point {
      return [side * x, y, 0.491 - (x - 0.16) * 1.1 + offset];
    }
    function eyePatch(
      xy: number[][],
      centre: number[],
      offset: number,
      colour: number,
      surface: Surface = "hide",
    ) {
      const edge = xy.map(([x, y]) => cheek(x, y, offset));
      if (side < 0) edge.reverse();
      patch(
        head,
        edge,
        cheek(centre[0], centre[1], offset + 0.012),
        colour,
        surface,
      );
    }
    eyePatch(
      [
        [0.112, 0.452],
        [0.245, 0.53],
        [0.46, 0.581],
        [0.423, 0.464],
        [0.3, 0.391],
        [0.172, 0.39],
      ],
      [0.29, 0.462],
      0.006,
      ink,
    );
    eyePatch(
      [
        [0.167, 0.438],
        [0.283, 0.49],
        [0.423, 0.537],
        [0.376, 0.453],
        [0.292, 0.419],
        [0.219, 0.413],
      ],
      [0.29, 0.453],
      0.022,
      0xc03c45,
    );
    eyePatch(
      [
        [0.267, 0.448],
        [0.307, 0.492],
        [0.35, 0.504],
        [0.335, 0.451],
        [0.298, 0.426],
      ],
      [0.31, 0.456],
      0.037,
      0xfd4741,
      "eye",
    );
    eyePatch(
      [
        [0.085, 0.462],
        [0.155, 0.598],
        [0.32, 0.69],
        [0.481, 0.672],
        [0.467, 0.562],
        [0.361, 0.55],
        [0.261, 0.509],
        [0.157, 0.436],
      ],
      [0.31, 0.592],
      0.047,
      slate,
    );
    eyePatch(
      [
        [0.14, 0.579],
        [0.269, 0.687],
        [0.446, 0.725],
        [0.353, 0.658],
        [0.246, 0.606],
      ],
      [0.292, 0.648],
      0.056,
      0x49576b,
    );
    eyePatch(
      [
        [0.195, 0.38],
        [0.29, 0.378],
        [0.389, 0.423],
        [0.35, 0.382],
        [0.268, 0.344],
      ],
      [0.28, 0.371],
      0.034,
      0x632d3b,
    );
    const nose = (x: number, y: number, z: number): Point => [side * x, y, z];
    const nostril = [
      nose(0.052, 0.328, 1.022),
      nose(0.074, 0.347, 1.013),
      nose(0.109, 0.348, 1.001),
      nose(0.1, 0.327, 1.013),
      nose(0.071, 0.317, 1.022),
    ];
    if (side < 0) nostril.reverse();
    patch(head, nostril, nose(0.083, 0.332, 1.02), 0x352430);
    // The lifted corner exposes the back teeth. The front of the lip sags
    // over the canine, with a dark fold between the lip and the red cheek.
    const lip: Point[] = [
      [0.332, 0.326, 0.334],
      [0.335, 0.319, 0.49],
      [0.318, 0.287, 0.66],
      [0.298, 0.261, 0.79],
      [0.25, 0.255, 0.9],
      [0.183, 0.238, 0.978],
      [0.163, 0.189, 0.976],
      [0.227, 0.134, 0.89],
      [0.28, 0.137, 0.798],
      [0.309, 0.173, 0.683],
      [0.321, 0.217, 0.565],
      [0.332, 0.224, 0.477],
      [0.341, 0.209, 0.394],
    ];
    patch(
      head,
      lip.map(([x, y, z]) => nose(x, y, z)),
      nose(0.323, 0.231, 0.666),
      0x5a2938,
    );
    const jowl: Point[] = [
      [0.336, 0.339, 0.325],
      [0.323, 0.385, 0.49],
      [0.298, 0.372, 0.665],
      [0.285, 0.348, 0.798],
      [0.252, 0.325, 0.907],
      [0.164, 0.286, 0.981],
      [0.174, 0.225, 0.981],
      [0.231, 0.165, 0.889],
      [0.286, 0.169, 0.79],
      [0.314, 0.205, 0.661],
      [0.328, 0.256, 0.536],
      [0.339, 0.244, 0.435],
    ];
    patch(
      head,
      jowl.map(([x, y, z]) => nose(x, y, z)),
      nose(0.332, 0.285, 0.632),
      red,
    );
    for (const [z, x, y, w, d, h] of [
      [0.39, 0.302, 0.232, 0.047, 0.089, 0.094],
      [0.53, 0.277, 0.25, 0.048, 0.088, 0.114],
      [0.65, 0.26, 0.231, 0.049, 0.084, 0.131],
      [0.789, 0.246, 0.225, 0.061, 0.078, 0.256],
    ]) {
      fang(head, side * x, y, z, w, d, -h, -0.057);
    }
    fang(jaw, side * 0.224, 0.078, 0.829, 0.043, 0.067, 0.154, 0.023);
    fang(jaw, side * 0.269, 0.075, 0.59, 0.04, 0.083, 0.104, 0.022);
    for (const [x, z, h] of [
      [0.139, 0.907, 0.105],
      [0.048, 0.948, 0.083],
    ]) {
      fang(head, side * x, 0.222, z, 0.051, 0.048, -h, -0.017);
      fang(jaw, side * x, 0.082, z - 0.021, 0.044, 0.046, h * 0.64, 0.004);
    }
  }

  // Each lock is a closed, bent volume. Stagger the boundary between root and
  // tip across its width to give the yellow-olive a torn edge against the indigo.
  function lock(
    root: Point,
    bend: Point,
    tip: Point,
    across: Point,
    width: number,
    thick: number,
    light: number,
    dark: number,
  ) {
    const start = new THREE.Vector3(...root),
      elbow = new THREE.Vector3(...bend),
      end = new THREE.Vector3(...tip);
    const axis = end.clone().sub(start).normalize();
    const side = new THREE.Vector3(...across);
    side.addScaledVector(axis, -side.dot(axis)).normalize();
    const outward = axis.clone().cross(side).normalize();
    const radial = new THREE.Vector3(root[0], 0.26, root[2] + 0.23);
    if (outward.dot(radial) < 0) outward.negate();
    const rows: Point[][] = [];
    for (const [distance, w] of [
      [0, 0.64],
      [0.1, 0.86],
      [0.34, 1],
      [0.77, 0.65],
      [1, 0.012],
    ]) {
      rows.push(
        [
          [-1, -0.02],
          [-0.19, 1],
          [0.54, 0.54],
          [1, 0],
          [0.12, -0.73],
        ].map(([u, ridge], i) => {
          const t =
            distance +
            (distance === 0.34 ? [-0.14, 0.24, -0.09, 0.14, -0.17][i] : 0);
          const point = start
            .clone()
            .multiplyScalar((1 - t) ** 2)
            .addScaledVector(elbow, 2 * t * (1 - t))
            .addScaledVector(end, t * t)
            .addScaledVector(side, width * w * u)
            .addScaledVector(outward, thick * w * ridge);
          return point.toArray() as Point;
        }),
      );
    }
    const colours = [dark, light];
    for (let shade = 0; shade < 2; shade++) {
      const faces: number[] = [];
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 5; i++) {
          const isLit = j >= 2;
          if (Number(isLit) !== shade) continue;
          const a = j * 5 + i,
            b = j * 5 + ((i + 1) % 5);
          faces.push(a, b, b + 5, a, b + 5, a + 5);
        }
      add(head, mesh(rows.flat(), faces), colours[shade]);
    }
    // Split the wider locks along one edge before the tip. The second point
    // turns away from the main one and breaks the comb-like line in profile.
    if (width > 0.18) {
      const sideSign = root[0] < 0 ? -1 : 1;
      const edgeIndex = sideSign < 0 ? 0 : 3;
      const shoulder = new THREE.Vector3(...rows[2][edgeIndex]);
      const ridge = new THREE.Vector3(...rows[2][1]);
      const fork = shoulder
        .clone()
        .lerp(end, 0.69)
        .addScaledVector(side, sideSign * width * 0.79)
        .addScaledVector(outward, 0.037);
      const fold = shoulder
        .clone()
        .lerp(fork, 0.49)
        .lerp(ridge, 0.14)
        .addScaledVector(outward, 0.025);
      add(
        head,
        mesh(
          [
            rows[1][edgeIndex],
            shoulder.toArray(),
            fold.toArray(),
            fork.toArray(),
            rows[3][edgeIndex],
          ],
          [0, 1, 2, 1, 3, 2, 2, 3, 4, 0, 2, 4],
        ),
        light,
      );
    }
  }
  // Nape, cheeks and crown share one dark undercoat. Leave the eye line open.
  upper(
    [
      [-0.93, 0.26, -0.3, 0.2],
      [-0.61, 0.83, -0.29, 0.48],
      [-0.37, 0.94, -0.31, 0.59],
      [-0.13, 0.84, -0.19, 0.49],
      [0.08, 0.7, 0.38, 0.405],
    ],
    0x2f3040,
  );
  for (const side of [-1, 1]) {
    function tuft(
      root: Point,
      bend: Point,
      tip: Point,
      across: Point,
      w: number,
      depth: number,
      light: number,
      dark: number,
    ) {
      const mirror = ([x, y, z]: Point): Point => [side * x, y, z];
      lock(
        mirror(root),
        mirror(bend),
        mirror(tip),
        mirror(across),
        w,
        depth,
        light,
        dark,
      );
    }
    // Sideburns fold out from below the socket in three descending steps.
    tuft(
      [0.365, 0.49, 0.17],
      [0.61, 0.49, 0.045],
      [0.76, 0.59, -0.19],
      [0.32, 1, 0.18],
      0.118,
      0.085,
      0xaaa05b,
      0x35404b,
    );
    tuft(
      [0.407, 0.405, 0.12],
      [0.624, 0.365, -0.055],
      [0.812, 0.307, -0.34],
      [0.28, 1, 0.08],
      0.136,
      0.09,
      0x93894c,
      0x323841,
    );
    tuft(
      [0.403, 0.295, 0.085],
      [0.67, 0.16, -0.09],
      [0.793, -0.035, -0.35],
      [0.48, 0.93, 0.11],
      0.133,
      0.085,
      0x787944,
      0x333640,
    );
    // Heavier guard hairs from the temples wrap back and down over the neck.
    tuft(
      [0.32, 0.61, -0.1],
      [0.72, 0.53, -0.32],
      [0.91, 0.305, -0.76],
      [0.28, 1, 0.17],
      0.216,
      0.15,
      0x97924d,
      0x3b4038,
    );
    tuft(
      [0.41, 0.405, -0.14],
      [0.81, 0.19, -0.36],
      [0.99, -0.235, -0.74],
      [0.55, 1, 0.34],
      0.233,
      0.15,
      0x858144,
      0x363b34,
    );
    tuft(
      [0.41, 0.21, -0.15],
      [0.73, -0.125, -0.31],
      [0.84, -0.56, -0.56],
      [0.71, 0.53, 0.5],
      0.207,
      0.145,
      0x74753e,
      0x353731,
    );
    tuft(
      [0.31, 0.1, -0.33],
      [0.59, -0.315, -0.59],
      [0.72, -0.69, -0.83],
      [0.84, 0.3, 0.37],
      0.235,
      0.16,
      0x67693c,
      0x343638,
    );
    // Ears lie back into the crown.
    tuft(
      [0.29, 0.55, -0.17],
      [0.47, 0.82, -0.29],
      [0.61, 0.9, -0.47],
      [0.84, -0.18, 0.3],
      0.137,
      0.1,
      0x713e40,
      0x403343,
    );
    tuft(
      [0.32, 0.65, -0.08],
      [0.65, 0.9, -0.32],
      [0.8, 1.08, -0.75],
      [0.75, -0.27, 0.42],
      0.194,
      0.16,
      0xa6a255,
      0x343a43,
    );
    tuft(
      [0.25, 0.64, -0.43],
      [0.57, 0.92, -0.73],
      [0.68, 1.03, -1.13],
      [0.82, -0.24, 0.35],
      0.235,
      0.17,
      0x8f8c47,
      0x373b3c,
    );
    tuft(
      [0.17, 0.4, -0.63],
      [0.41, 0.49, -0.97],
      [0.52, 0.55, -1.32],
      [0.86, 0, 0.28],
      0.247,
      0.13,
      0x777941,
      0x303338,
    );
    tuft(
      [0.18, 0.28, -0.57],
      [0.29, -0.01, -0.91],
      [0.4, -0.48, -1.1],
      [0.94, 0.16, 0.28],
      0.208,
      0.115,
      0x6a7041,
      0x373c3c,
    );
    tuft(
      [0.075, 0.43, -0.63],
      [0.15, 0.08, -0.95],
      [0.14, -0.37, -1.24],
      [0.98, 0.1, 0.06],
      0.165,
      0.127,
      0x767c47,
      0x343a40,
    );
    tuft(
      [0.22, 0.64, 0.16],
      [0.295, 0.85, 0.016],
      [0.44, 1.035, -0.2],
      [0.96, -0.18, 0.04],
      0.094,
      0.071,
      0xa4a050,
      0x32394a,
    );
    tuft(
      [0.39, 0.525, 0.078],
      [0.628, 0.671, -0.008],
      [0.76, 0.805, -0.24],
      [0.52, 0.68, 0.25],
      0.096,
      0.073,
      0xb0a75b,
      0x353b42,
    );
  }
  const crown: [Point, Point, Point, number, number][] = [
    [
      [-0.23, 0.67, 0.08],
      [-0.52, 1.02, -0.29],
      [-0.69, 1.33, -0.75],
      0.202,
      0xa6a350,
    ],
    [
      [0.18, 0.64, 0.07],
      [0.41, 1.14, -0.34],
      [0.67, 1.32, -0.9],
      0.223,
      0xb5ab59,
    ],
    [
      [-0.095, 0.68, 0.14],
      [-0.14, 1.16, -0.27],
      [-0.27, 1.52, -0.89],
      0.247,
      0xb5ac58,
    ],
    [
      [0.085, 0.7, -0.19],
      [0.17, 1.18, -0.61],
      [0.23, 1.32, -1.15],
      0.243,
      0xa3a04f,
    ],
    [
      [-0.08, 0.68, -0.46],
      [-0.22, 1.01, -0.86],
      [-0.27, 1.06, -1.35],
      0.24,
      0x8d8e46,
    ],
    [
      [0.035, 0.48, -0.63],
      [0.11, 0.71, -1.01],
      [0.07, 0.74, -1.46],
      0.235,
      0x77793f,
    ],
  ];
  for (const [root, bend, tip, w, colour] of crown)
    lock(root, bend, tip, [1, 0, 0.03], w, 0.155, colour, 0x323949);
  lock(
    [-0.12, 0.606, 0.22],
    [-0.29, 0.84, 0.14],
    [-0.28, 1.043, -0.22],
    [1, 0, 0.02],
    0.1,
    0.08,
    0x9a994b,
    0x374358,
  );
  lock(
    [0.027, 0.58, 0.27],
    [0.075, 0.89, 0.13],
    [0.16, 1.125, -0.25],
    [1, 0, 0.02],
    0.139,
    0.1,
    0xadab5b,
    0x354156,
  );
  // Pointed widow's peak joins the sockets to the roots of the swept crest.
  upper(
    [
      [0.02, 0.83, 0.59, 0.31],
      [0.19, 0.73, 0.53, 0.29],
      [0.33, 0.63, 0.485, 0.19],
      [0.432, 0.57, 0.458, 0.1],
      [0.508, 0.51, 0.456, 0.042],
    ],
    0x2f3c54,
  );
  return tongue;
}
