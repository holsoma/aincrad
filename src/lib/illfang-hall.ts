import { sitePath } from "./site-path";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type Point = [number, number, number];
type Rotation = [number, number, number];

function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return element.getContext("2d")!;
}

function texture(context: CanvasRenderingContext2D) {
  const map = new THREE.CanvasTexture(context.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// A small repeatable stone grain also ties the carved pieces to the masonry.
function stoneGrain() {
  const c = canvas(256, 256);
  const grain = c.createImageData(256, 256);
  const roll = random(7458);
  const field = (n: number) => {
    const data = Float32Array.from({ length: n * n }, () => roll());
    return (x: number, y: number) => {
      const u = (x * n) / 256,
        v = (y * n) / 256;
      const ix = Math.floor(u),
        iy = Math.floor(v);
      const rx = u - ix,
        ry = v - iy;
      const fx = rx * rx * (3 - 2 * rx),
        fy = ry * ry * (3 - 2 * ry);
      const a = ((ix % n) + n) % n,
        b = ((iy % n) + n) % n;
      const c = (a + 1) % n,
        d = (b + 1) % n;
      return (
        (data[b * n + a] * (1 - fx) + data[b * n + c] * fx) * (1 - fy) +
        (data[d * n + a] * (1 - fx) + data[d * n + c] * fx) * fy
      );
    };
  };
  const strata = field(4),
    vein = field(12),
    pits = field(64);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const layer = strata(x, y),
        seam = vein(x + 32 * layer, y + 32 * layer),
        pit = pits(x, y);
      const mineral = Math.max(0, 1 - 18 * Math.abs(seam - 0.49));
      const v =
        130 + layer * 54 + seam * 38 + pit * 23 + mineral * 24 + roll() * 20;
      grain.data.set(
        [v + layer * 4, v, v + (1 - layer) * 4, 255],
        (y * 256 + x) * 4,
      );
    }
  }
  c.putImageData(grain, 0, 0);
  for (let i = 0; i < 900; i++) {
    c.fillStyle = roll() > 0.5 ? "rgba(81,72,76,.09)" : "rgba(255,250,233,.15)";
    c.fillRect(roll() * 256, roll() * 256, roll() * 12 + 1, roll() * 2 + 1);
  }
  const map = texture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

const columnRows = Array.from({ length: 9 }, (_, i) => 12.5 - i * 5.7);
export const firstThroneStep = -32.65;
const groundWidth = 27;
const rear = firstThroneStep - 5.45;
const groundDepth = 28 - rear;

function paving(slate: THREE.CanvasTexture) {
  const c = canvas(864, 2048);
  c.scale(c.canvas.width / groundWidth, c.canvas.height / groundDepth);
  c.translate(groundWidth / 2, -rear);
  const roll = random(4917);
  c.fillStyle = "#35353e";
  c.fillRect(-13.5, rear, groundWidth, groundDepth);
  for (let row = 0; row < Math.ceil(groundDepth / 1.55); row++) {
    const z = rear + row * 1.55;
    const stagger = row % 2 === 0 ? 0 : 1.22;
    for (let col = -1; col < 13; col++) {
      const x = -13.51 + col * 2.44 + stagger;
      const value = Math.round(149 + roll() * 44);
      c.fillStyle = `rgb(${value - 9},${value - 6},${value + 4})`;
      c.fillRect(x + 0.017, z + 0.018, 2.409, 1.517);
      c.strokeStyle = "rgba(207,193,164,.22)";
      c.lineWidth = 0.016;
      c.beginPath();
      c.moveTo(x + 0.024, z + 1.515);
      c.lineTo(x + 0.024, z + 0.039);
      c.lineTo(x + 2.399, z + 0.039);
      c.stroke();
      if (roll() > 0.75) {
        const sx = x + roll() * 1.2;
        c.strokeStyle = "rgba(42,43,47,.42)";
        c.beginPath();
        c.moveTo(sx, z + 0.035);
        c.lineTo(sx + 0.14, z + 0.24);
        c.lineTo(sx + 0.12, z + 0.34);
        c.lineTo(sx + 0.42, z + 0.48);
        c.stroke();
      }
    }
  }
  // The film's patterned aisle runs the length of the room, beneath the raid party.
  c.fillStyle = "#456763";
  c.fillRect(-2.72, rear, 5.44, 16.1 - rear);
  for (const x of [-2.67, -2.55, 2.55, 2.67]) {
    c.fillStyle = "#c5c5cb";
    c.fillRect(x, rear, 0.027, 16.1 - rear);
  }
  for (let z = rear; z < 16; z += 5.24) {
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(0, z);
      c.bezierCurveTo(
        side * 2.7,
        z + 1.32,
        side * 2.25,
        z + 3.02,
        side * 1.02,
        z + 3.45,
      );
      c.bezierCurveTo(
        -side * 0.54,
        z + 3.92,
        -side * 1.08,
        z + 1.91,
        0,
        z + 1.68,
      );
      c.bezierCurveTo(side * 1.03, z + 1.49, side * 1.5, z + 3.62, 0, z + 5.24);
      for (const [width, paint] of [
        [0.34, "#cad2ce"],
        [0.278, "#30344c"],
        [0.113, "#68758a"],
      ] as const) {
        c.strokeStyle = paint;
        c.lineWidth = width;
        c.stroke();
      }
    }
  }
  c.save();
  c.globalCompositeOperation = "multiply";
  c.globalAlpha = 0.84;
  const rock = slate.image as HTMLCanvasElement;
  for (let z = rear; z < 28; z += 4.3)
    for (let x = -13.5; x < 13.5; x += 5.1) c.drawImage(rock, x, z, 5.1, 4.3);
  c.restore();
  // Oblique patches of transmitted colour break up the silver slates.
  c.save();
  c.globalCompositeOperation = "screen";
  const spill = ["#b3a3ff", "#6bbebc", "#c98fbf", "#d1b28a"];
  for (let row = 0; row < columnRows.length; row++)
    for (const side of [-1, 1]) {
      for (let n = 0; n < 7; n++) {
        c.save();
        c.translate(
          side * (3.8 + roll() * 5.1),
          columnRows[row] + (roll() - 0.5) * 4.4,
        );
        c.rotate(side * (0.34 + roll() * 0.55));
        c.scale(3.1 + roll() * 2, 0.28 + roll() * 0.65);
        const color = spill[(row + n) % spill.length];
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, color + "51");
        g.addColorStop(0.6, color + "28");
        g.addColorStop(1, color + "00");
        c.fillStyle = g;
        c.fillRect(-1, -1, 2, 2);
        c.restore();
      }
    }
  c.restore();
  // Pools of coloured window light cross the column bases and the silver paving.
  for (const z of columnRows) {
    for (const sign of [-1, 1]) {
      c.save();
      c.translate(sign * 8.2, z);
      c.scale(1.4, 1);
      const wash = c.createRadialGradient(0, 0, 0, 0, 0, 4.3);
      wash.addColorStop(0, "rgba(204,228,255,.55)");
      wash.addColorStop(0.4, "rgba(164,165,220,.34)");
      wash.addColorStop(1, "rgba(155,137,210,0)");
      c.fillStyle = wash;
      c.fillRect(-4.3, -4.3, 8.6, 8.6);
      c.restore();
      c.save();
      c.translate(sign * 9.57, z + 0.1);
      c.scale(1.03, 1.23);
      const contact = c.createRadialGradient(0, 0, 0.52, 0, 0, 1.91);
      contact.addColorStop(0, "rgba(16,16,25,.80)");
      contact.addColorStop(0.36, "rgba(19,20,29,.54)");
      contact.addColorStop(1, "rgba(24,24,32,0)");
      c.fillStyle = contact;
      c.fillRect(-1.92, -1.92, 3.84, 3.84);
      c.restore();
    }
  }
  c.save();
  c.translate(3.55, -0.6);
  c.rotate(0.24);
  c.scale(0.68, 1.8);
  const sunlight = c.createRadialGradient(0, 0, 0, 0, 0, 2.0);
  sunlight.addColorStop(0, "rgba(153,232,222,.36)");
  sunlight.addColorStop(0.53, "rgba(173,178,245,.25)");
  sunlight.addColorStop(1, "rgba(152,158,221,0)");
  c.fillStyle = sunlight;
  c.fillRect(-2, -2, 4, 4);
  c.restore();
  for (const [x, z, w, h] of [
    [0.67, -7.12, 3.25, 2.27],
    [0, -6, 2.1, 1.1],
    [-1.6, -5.27, 0.71, 0.53],
    [1.6, -5.93, 0.71, 0.5],
  ]) {
    c.save();
    c.translate(x, z);
    c.scale(w, h);
    const shadow = c.createRadialGradient(0, 0, 0.06, 0, 0, 1);
    shadow.addColorStop(0, "rgba(18,17,34,.86)");
    shadow.addColorStop(1, "rgba(38,40,62,0)");
    c.fillStyle = shadow;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  const passageShade = c.createLinearGradient(0, 11.5, 0, 28);
  passageShade.addColorStop(0, "rgba(24,26,38,0)");
  passageShade.addColorStop(0.5, "rgba(24,26,38,.36)");
  passageShade.addColorStop(1, "rgba(20,22,29,.68)");
  c.fillStyle = passageShade;
  c.fillRect(-13.5, 11.5, 27, 16.5);
  for (let i = 0; i < 6500; i++) {
    c.fillStyle = roll() > 0.5 ? "rgba(229,221,202,.09)" : "rgba(21,20,29,.12)";
    c.fillRect(
      roll() * 27 - 13.5,
      roll() * 49 + rear,
      0.03 + roll() * 0.16,
      0.015 + roll() * 0.045,
    );
  }
  return texture(c);
}

// Clouded opal glass with thick, branching divisions. Each bay opens into its
// neighbour, like the coloured apertures behind the columns in the Aria raid.
function opalGlass(seed: number) {
  const c = canvas(1536, 512);
  const roll = random(seed);
  const wash = c.createLinearGradient(0, 0, 0, 512);
  wash.addColorStop(0, "#9288b6");
  wash.addColorStop(0.5, "#d4d5ed");
  wash.addColorStop(1, "#e2ebf0");
  c.fillStyle = wash;
  c.fillRect(0, 0, 1536, 512);
  const colours = [
    "#aca2ed",
    "#badcfe",
    "#82e5c3",
    "#ffe29b",
    "#eea6d1",
    "#d2dffa",
    "#faf6ff",
  ];
  for (let i = 0; i < 600; i++) {
    const x = roll() * 1536,
      y = roll() * 512,
      r = 15 + roll() * 130;
    const hue = colours[Math.floor(roll() * colours.length)];
    const patch = c.createRadialGradient(x, y, 0, x, y, r);
    patch.addColorStop(0, hue + "c6");
    patch.addColorStop(0.52, hue + "76");
    patch.addColorStop(1, hue + "00");
    c.fillStyle = patch;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // Irregular planes of colour inside the glass catch neighbouring hues.
  const knots: [number, number][][] = [];
  for (let j = 0; j < 12; j++) {
    knots[j] = [];
    for (let i = 0; i < 26; i++)
      knots[j].push([
        (i - 1) * 70 + (roll() - 0.5) * 48,
        (j - 1) * 59 + (roll() - 0.5) * 41,
      ]);
  }
  for (let j = 0; j < knots.length - 1; j++)
    for (let i = 0; i < knots[j].length - 1; i++) {
      const [a, b, d, e] = [
        knots[j][i],
        knots[j][i + 1],
        knots[j + 1][i],
        knots[j + 1][i + 1],
      ];
      for (const tri of [
        [a, b, d],
        [d, b, e],
      ]) {
        const x = tri[0][0],
          y = tri[0][1];
        const hue =
          170 +
          136 * Math.sin(x * 0.012 + Math.cos(y * 0.021)) +
          45 * Math.cos(y * 0.026 + x * 0.01);
        const sheen = c.createLinearGradient(
          x,
          y,
          tri[1][0] + 2,
          tri[2][1] + 2,
        );
        sheen.addColorStop(0, `hsla(${hue},85%,65%,.33)`);
        sheen.addColorStop(1, `hsla(${hue + 32},75%,89%,.12)`);
        c.beginPath();
        c.moveTo(...tri[0]);
        c.lineTo(...tri[1]);
        c.lineTo(...tri[2]);
        c.closePath();
        c.fillStyle = sheen;
        c.fill();
      }
    }
  // The brightest sections break through the opal in uneven bands, brightest below.
  for (let i = 0; i < 14; i++) {
    const x = roll() * 1536,
      y = 175 + roll() * 330;
    c.save();
    c.translate(x, y);
    c.rotate(-0.55 + roll() * 0.4);
    c.scale(30 + roll() * 52, 76 + roll() * 85);
    const light = c.createRadialGradient(0, 0, 0.08, 0, 0, 1);
    light.addColorStop(0, "rgba(255,255,255,.95)");
    light.addColorStop(0.28, "rgba(255,254,245,.76)");
    light.addColorStop(0.64, "rgba(244,245,255,.38)");
    light.addColorStop(1, "rgba(245,251,255,0)");
    c.fillStyle = light;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  // Dark leading gathers at the top and bottom, and forks between large openings.
  for (let i = 0; i < 6; i++) {
    const x = i * 295 - 25 + roll() * 45,
      bend = (roll() - 0.5) * 92;
    c.beginPath();
    c.moveTo(x - 76, -2);
    c.bezierCurveTo(x + 65, 60, x - 44 + bend, 173, x + 6 + bend, 274);
    c.bezierCurveTo(x + 33 + bend, 339, x + 69, 407, x + 35, 514);
    c.lineTo(x + 143, 514);
    c.bezierCurveTo(x + 46, 437, x + 64 + bend, 350, x + 34 + bend, 261);
    c.bezierCurveTo(x - 2 + bend, 158, x + 91, 78, x + 119, -2);
    c.closePath();
    c.fillStyle = "#1e2032";
    c.fill();
    c.beginPath();
    c.moveTo(x + 5 + bend, 238);
    c.bezierCurveTo(x - 41, 174, x - 84, 145, x - 126, 131);
    c.bezierCurveTo(x - 70, 149, x - 17, 157, x + 18 + bend, 214);
    c.closePath();
    c.fillStyle = "#252737";
    c.fill();
  }
  // Deep returns at each opening keep areas of black between the illuminated glass.
  for (let i = 0; i < 5; i++) {
    const x = 80 + i * 322;
    c.fillStyle = "#1a1c2c";
    c.beginPath();
    c.moveTo(x - 95, 0);
    c.bezierCurveTo(x - 12, 98, x + 79, 108, x + 144, 41);
    c.bezierCurveTo(x + 176, 11, x + 205, 8, x + 226, 0);
    c.closePath();
    c.fill();
  }
  return texture(c);
}

// Merge rigid architecture by finish so the number of visible bays adds no draw calls.
class Stonework {
  private pieces = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private boxShape = new THREE.BoxGeometry();
  private matrix = new THREE.Object3D();
  constructor(private roomLight = true) {}

  place(
    shape: THREE.BufferGeometry,
    material: THREE.Material,
    shade: string,
    at: Point,
    scale: Point = [1, 1, 1],
    rotation: Rotation = [0, 0, 0],
  ) {
    const g = shape.index ? shape.toNonIndexed() : shape.clone();
    this.matrix.position.set(...at);
    this.matrix.scale.set(...scale);
    this.matrix.rotation.set(...rotation);
    this.matrix.updateMatrix();
    g.applyMatrix4(this.matrix.matrix);
    const position = g.getAttribute("position");
    const normal = g.getAttribute("normal");
    const tint = new THREE.Color(shade);
    const rgb = new Float32Array(position.count * 3);
    const uv = new Float32Array(position.count * 2);
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i);
      let r = tint.r,
        green = tint.g,
        b = tint.b;
      if (this.roomLight) {
        const side = Math.abs(x);
        const bay = Math.max(0, Math.min(1, (side - 7.9) / 3.55));
        const nearest = 1.1 + Math.round((z - 1.1) / 5.7) * 5.7;
        const heat =
          z < 15.1
            ? Math.exp(
                -0.33 * (side - 8.55) ** 2 -
                  0.56 * (y - 3.6) ** 2 -
                  0.53 * (z - nearest) ** 2,
              )
            : Math.exp(
                -0.8 * (side - 3.9) ** 2 -
                  0.57 * (y - 3.2) ** 2 -
                  0.46 *
                    (z - (18.65 + Math.round((z - 18.65) / 4.75) * 4.75)) ** 2,
              );
        r *= 1 - 0.5 * bay + 2.5 * heat;
        green *= 1 - 0.34 * bay + 0.87 * heat;
        b *= 1 - 0.05 * bay - 0.19 * heat;
      }
      rgb.set([r, green, b], i * 3);
      uv[i * 2] = (Math.abs(normal.getX(i)) > 0.65 ? z : x) * 0.7;
      uv[i * 2 + 1] = (Math.abs(normal.getY(i)) > 0.65 ? z : y) * 0.7;
    }
    g.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    const list = this.pieces.get(material) ?? [];
    if (!list.length) this.pieces.set(material, list);
    list.push(g);
  }

  block(
    material: THREE.Material,
    colour: string,
    at: Point,
    size: Point,
    rotation: Rotation = [0, 0, 0],
  ) {
    this.place(this.boxShape, material, colour, at, size, rotation);
  }

  finish(parent: THREE.Object3D) {
    for (const [mat, pieces] of this.pieces) {
      const merged = mergeGeometries(pieces, false)!;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.receiveShadow = true;
      parent.add(mesh);
      for (const piece of pieces) piece.dispose();
    }
    this.pieces.clear();
    this.boxShape.dispose();
  }
}

function pointedBand(
  halfSpan: number,
  spring: number,
  rise: number,
  width: number,
  depth: number,
) {
  const outline = new THREE.Shape();
  outline.moveTo(-halfSpan, spring);
  outline.quadraticCurveTo(
    -halfSpan * 0.85,
    spring + rise * 0.72,
    0,
    spring + rise,
  );
  outline.quadraticCurveTo(
    halfSpan * 0.85,
    spring + rise * 0.72,
    halfSpan,
    spring,
  );
  outline.lineTo(halfSpan - width, spring);
  outline.quadraticCurveTo(
    halfSpan * 0.8,
    spring + rise * 0.69,
    0,
    spring + rise - width,
  );
  outline.quadraticCurveTo(
    -halfSpan * 0.8,
    spring + rise * 0.69,
    -halfSpan + width,
    spring,
  );
  outline.closePath();
  const rib = new THREE.ExtrudeGeometry(outline, {
    depth,
    bevelEnabled: false,
    curveSegments: 12,
  });
  rib.translate(0, 0, -depth / 2);
  return rib;
}

function glowMap() {
  const c = canvas(64, 64);
  const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,245,210,1)");
  gradient.addColorStop(0.1, "rgba(255,208,114,.72)");
  gradient.addColorStop(0.32, "rgba(246,144,75,.18)");
  gradient.addColorStop(1, "rgba(228,91,45,0)");
  c.fillStyle = gradient;
  c.fillRect(0, 0, 64, 64);
  return texture(c);
}

function loadStone(material: THREE.MeshStandardMaterial) {
  let discarded = false;
  material.addEventListener("dispose", () => {
    discarded = true;
  });
  const loader = new THREE.TextureLoader();
  for (const [slot, file] of [
    ["map", "stone.webp"],
    ["normalMap", "stone-normal.webp"],
  ] as const) {
    const pending = loader.load(
      sitePath(`/art/chamber/${file}`),
      (map) => {
        if (discarded) {
          map.dispose();
          return;
        }
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        map.anisotropy = 4;
        if (slot === "map") map.colorSpace = THREE.SRGBColorSpace;
        else material.bumpMap = null;
        material[slot] = map;
        material.needsUpdate = true;
      },
      undefined,
      () => pending.dispose(),
    );
  }
}

// Soft edges on an oblique sheet of dusty light. Each edge and end fades to zero.
export function createIllfangHall() {
  const group = new THREE.Group();
  group.name = "First-floor boss chamber";
  const masonry = new Stonework();
  const grain = stoneGrain();
  const stone = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: grain,
    bumpMap: grain,
    bumpScale: 0.038,
    roughness: 0.86,
  });
  stone.normalScale.setScalar(0.4);
  loadStone(stone);
  const metal = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: grain,
    roughness: 0.49,
    metalness: 0.31,
  });
  const blackIron = "#353844",
    basalt = "#535363",
    brass = "#9e7950";
  const floorMap = paving(grain);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(groundWidth, groundDepth),
    new THREE.MeshStandardMaterial({
      map: floorMap,
      roughness: 0.61,
      metalness: 0.1,
      bumpMap: grain,
      bumpScale: 0.016,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, rear + groundDepth / 2);
  floor.receiveShadow = true;
  group.add(floor);

  const shaft = new THREE.CylinderGeometry(1, 1, 1, 12);
  const cup = new THREE.CylinderGeometry(1, 0.45, 1, 10);
  const ring = new THREE.TorusGeometry(1, 0.06, 4, 24);
  const hearths: Point[] = [];
  const stonePalette = ["#73788d", "#74768b", "#6d7184", "#818195", "#666b82"];
  const roll = random(4264);

  const opal = new THREE.MeshBasicMaterial({
    map: opalGlass(737),
    color: "#f3f3fa",
    fog: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  function pane(
    width: number,
    height: number,
    at: Point,
    rx: number,
    ry: number,
  ) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, height), opal);
    panel.position.set(...at);
    panel.rotation.set(rx, ry, 0);
    group.add(panel);
  }
  const wallSpan = 16.2 - rear;
  const wallMid = (16.2 + rear) / 2;
  for (const side of [-1, 1])
    pane(wallSpan, 7.2, [side * 11.8, 3.91, wallMid], 0, (-side * Math.PI) / 2);
  pane(23.6, 7.5, [0, 3.81, rear + 0.15], 0, 0);
  pane(24, wallSpan, [0, 7.49, wallMid], Math.PI / 2, 0);

  // Circular blue-violet shafts support square capitals and flat ceiling beams.
  const column = new THREE.LatheGeometry(
    [
      [0.76, 0.17],
      [0.76, 0.32],
      [0.62, 0.44],
      [0.56, 0.66],
      [0.5, 3.7],
      [0.46, 7.08],
      [0.53, 7.11],
      [0.68, 7.2],
      [0.79, 7.45],
      [0.77, 7.64],
      [0.61, 7.75],
    ].map(([r, h]) => new THREE.Vector2(r, h)),
    36,
  );
  const polished = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.38,
    metalness: 0.18,
  });
  // The dark canopy has openings through which the opal ceiling shines.
  const fret = new THREE.Shape();
  fret.moveTo(-10.15, -1.28);
  fret.lineTo(-10.15, 1.28);
  fret.lineTo(10.15, 1.28);
  fret.lineTo(10.15, -1.28);
  fret.closePath();
  for (let j = -2; j <= 2; j++) {
    const hole = new THREE.Path(),
      x = j * 3.96;
    hole.moveTo(x - 1.73, 0.12);
    hole.bezierCurveTo(x - 1.53, -0.92, x + 0.92, -1.13, x + 1.73, -0.12);
    hole.bezierCurveTo(x + 1.43, 0.77, x - 0.2, 1.08, x - 1.08, 0.79);
    hole.quadraticCurveTo(x - 1.63, 0.6, x - 1.73, 0.12);
    fret.holes.push(hole);
  }
  const canopy = new THREE.ExtrudeGeometry(fret, {
    depth: 0.11,
    bevelEnabled: false,
    curveSegments: 12,
  });
  for (const z of columnRows) {
    for (const side of [-1, 1]) {
      const x = side * 9.57;
      masonry.block(polished, "#4b4b75", [x, 0.1, z], [1.68, 0.2, 1.68]);
      masonry.place(column, polished, "#6e6a9f", [x, 0, z], [1, 0.809, 1]);
      masonry.block(polished, "#74708c", [x, 6.39, z], [1.86, 0.27, 1.86]);
      masonry.block(polished, "#41465d", [x, 6.64, z], [2.25, 0.29, 2.0]);
      masonry.block(polished, "#393e54", [x, 7.03, z], [1.23, 0.65, 5.78]);
    }
    masonry.place(
      canopy,
      polished,
      "#282938",
      [0, 7.16, z + 2.6],
      [1, 1, 1],
      [Math.PI / 2, 0, 0],
    );
    masonry.block(polished, "#4e506c", [0, 7.18, z], [23.7, 0.65, 0.84]);
    masonry.block(polished, "#a6a8c6", [0, 6.82, z], [23.7, 0.09, 0.58]);
  }
  for (const side of [-1, 1]) {
    masonry.block(
      polished,
      "#575b78",
      [side * 11.8, 0.2, wallMid],
      [0.28, 0.4, wallSpan],
    );
    masonry.block(
      polished,
      "#383b55",
      [side * 11.78, 6.92, wallMid],
      [0.43, 0.49, wallSpan],
    );
  }
  // The boss stands on the level fighting floor. The throne and steps sit behind it.
  for (let i = 0; i < 7; i++) {
    const edge = firstThroneStep - i * 0.43;
    const length = edge - (firstThroneStep - 4.35);
    masonry.block(
      stone,
      stonePalette[i % stonePalette.length],
      [0, 0.085 + i * 0.174, edge - length / 2],
      [10.5 - i * 0.2, 0.17, length],
    );
    masonry.block(
      stone,
      "#8c8182",
      [0, 0.15 + i * 0.174, edge],
      [10.53 - i * 0.2, 0.06, 0.1],
    );
  }
  // The throne is a violet silhouette against the silver back wall.
  masonry.block(
    polished,
    "#362d66",
    [0, 1.66, firstThroneStep - 3.17],
    [2.68, 0.99, 1.21],
  );
  masonry.block(
    polished,
    "#574a97",
    [0, 2.2, firstThroneStep - 3.07],
    [2.63, 0.2, 1.38],
  );
  const throneOutline = new THREE.Shape();
  throneOutline.moveTo(-1.16, 0);
  throneOutline.quadraticCurveTo(-2.13, 1.15, -0.98, 2.05);
  throneOutline.quadraticCurveTo(-0.32, 2.55, 0, 2.82);
  throneOutline.quadraticCurveTo(0.33, 2.56, 0.98, 2.05);
  throneOutline.quadraticCurveTo(2.13, 1.15, 1.16, 0);
  throneOutline.closePath();
  const throne = new THREE.ExtrudeGeometry(throneOutline, {
    depth: 0.21,
    bevelEnabled: true,
    bevelSize: 0.065,
    bevelThickness: 0.054,
    bevelSegments: 2,
    curveSegments: 18,
  });
  masonry.place(
    throne,
    polished,
    "#59a8ae",
    [0, 2.13, firstThroneStep - 3.69],
    [1, 1, 1],
  );
  masonry.place(
    throne,
    polished,
    "#6f48a6",
    [0, 2.27, firstThroneStep - 3.46],
    [0.9, 0.9, 0.32],
  );
  for (const side of [-1, 1])
    masonry.block(
      polished,
      "#484367",
      [side * 1.25, 2.45, firstThroneStep - 3.07],
      [0.22, 0.45, 1.3],
    );
  throne.dispose();

  // The walk begins in a ribbed passage. Further back it turns out of sight.
  const passageVault = pointedBand(4.49, 4.35, 2.83, 0.25, 11.18);
  const passageRib = pointedBand(4.3, 4.32, 2.65, 0.26, 0.34);
  masonry.place(passageVault, stone, "#575564", [0, 0, 21.63]);
  for (const z of [16.4, 18.65, 23.4, 26.77])
    masonry.place(passageRib, stone, "#77717a", [0, 0, z]);
  const passageTorches = [18.65, 23.4];
  for (const side of [-1, 1]) {
    masonry.block(
      stone,
      "#494955",
      [side * 7.58, 4.45, 16.2],
      [8.78, 8.9, 0.85],
    );
    masonry.block(
      stone,
      "#686474",
      [side * 3.29, 3.35, 16.1],
      [0.55, 6.7, 1.1],
    );
    masonry.block(
      stone,
      "#706d77",
      [side * 3.35, 0.27, 16.12],
      [0.74, 0.54, 1.35],
    );
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 4; col++) {
        const x = side * (4.41 + col * 2.0 + (row % 2) * 0.36);
        masonry.block(
          stone,
          stonePalette[(row + 3 * col) % stonePalette.length],
          [x, 0.5 + row * 1.0, 15.72],
          [1.977, 0.975, 0.17],
        );
      }
    }
    masonry.block(
      stone,
      "#494b59",
      [side * 4.58, 2.31, 21.72],
      [0.7, 4.62, 11.35],
    );
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 7; col++) {
        const z = 16.16 + col * 1.7 + (row % 2) * 0.45;
        masonry.block(
          stone,
          stonePalette[(row + col) % stonePalette.length],
          [side * 4.26, 0.46 + row * 0.91, z],
          [0.16, 0.887, 1.66],
        );
      }
    }
    for (const z of [16.4, 18.65, 23.4, 26.77]) {
      masonry.block(
        stone,
        "#625f6b",
        [side * 4.17, 2.16, z],
        [0.44, 4.32, 0.42],
      );
      masonry.block(
        stone,
        "#807782",
        [side * 4.15, 4.32, z],
        [0.63, 0.19, 0.59],
      );
      masonry.block(
        stone,
        "#555261",
        [side * 4.14, 0.34, z],
        [0.6, 0.68, 0.59],
      );
    }
    for (const z of passageTorches) {
      masonry.place(
        cup,
        metal,
        brass,
        [side * 3.9, 2.9, z],
        [0.27, 0.26, 0.27],
      );
      hearths.push([side * 3.9, 3.0, z]);
    }
  }
  masonry.block(stone, basalt, [0, 7.79, 16.2], [7.2, 2.24, 0.86]);
  // The smaller arch opens onto a flight of steps and a turn to the right.
  const innerX = -0.58,
    innerZ = 26.9,
    halfOpening = 1.85;
  const innerRib = pointedBand(2.04, 2.92, 2.24, 0.29, 0.46);
  const cap = new THREE.Shape();
  cap.moveTo(-2.1, 7.3);
  cap.lineTo(-2.1, 2.94);
  cap.lineTo(-halfOpening, 2.94);
  cap.quadraticCurveTo(-1.59, 4.48, 0, 4.96);
  cap.quadraticCurveTo(1.59, 4.48, halfOpening, 2.94);
  cap.lineTo(2.1, 2.94);
  cap.lineTo(2.1, 7.3);
  cap.closePath();
  const infill = new THREE.ExtrudeGeometry(cap, {
    depth: 0.42,
    bevelEnabled: false,
    curveSegments: 12,
  });
  masonry.place(infill, stone, "#55535e", [innerX, 0, innerZ]);
  masonry.place(innerRib, stone, "#8a7c7b", [innerX, 0, innerZ - 0.08]);
  for (const side of [-1, 1]) {
    const edge = innerX + side * 2.04;
    const width = Math.abs(4.74 * side - edge);
    masonry.block(
      stone,
      "#555361",
      [edge + (side * width) / 2, 3.65, innerZ + 0.29],
      [width, 7.3, 0.69],
    );
    for (let row = 0; row < 7; row++) {
      masonry.block(
        stone,
        stonePalette[(row + (side > 0 ? 2 : 0)) % stonePalette.length],
        [edge + (side * width) / 2, 0.51 + row * 1.02, innerZ - 0.044],
        [width - 0.018, 0.991, 0.11],
      );
    }
    for (let row = 0; row < 5; row++)
      masonry.block(
        stone,
        "#817681",
        [innerX + side * 1.89, 0.29 + row * 0.589, innerZ - 0.1],
        [0.34, 0.568, 0.48],
      );
  }
  const darkStone = ["#41414c", "#474652", "#494754", "#424450"];
  for (let step = 0; step < 5; step++) {
    const z = 27.39 + step * 0.64;
    masonry.block(
      stone,
      darkStone[step % 4],
      [innerX, 0.07 + step * 0.145, z],
      [4.24, 0.15, 0.67],
    );
    masonry.block(
      stone,
      "#726967",
      [innerX, 0.13 + step * 0.145, z - 0.3],
      [4.22, 0.044, 0.085],
    );
  }
  masonry.block(stone, "#484955", [innerX, 0.6, 33.24], [4.25, 0.25, 6.14]);
  masonry.block(
    stone,
    "#393c49",
    [innerX + 4.7, 0.6, 34.65],
    [6.3, 0.25, 3.25],
  );
  for (let row = 0; row < 7; row++) {
    for (let bay = 0; bay < 5; bay++) {
      const z = 27.88 + bay * 1.85;
      const colour = darkStone[(bay + row) % 4];
      masonry.block(
        stone,
        colour,
        [innerX - 2.26, 0.5 + row * 0.94, z],
        [0.43, 0.925, 1.83],
      );
      if (bay < 3)
        masonry.block(
          stone,
          colour,
          [innerX + 2.26, 0.5 + row * 0.94, z],
          [0.43, 0.925, 1.83],
        );
    }
    for (let col = 0; col < 6; col++) {
      if (col === 2 && row < 6) continue;
      masonry.block(
        stone,
        darkStone[(col + row) % 4],
        [innerX - 1.47 + col * 1.65, 0.5 + row * 0.94, 36.54],
        [1.633, 0.925, 0.49],
      );
    }
  }
  const landingX = innerX + 1.83;
  masonry.place(
    infill,
    stone,
    "#4c4b59",
    [landingX, 0.71, 36.27],
    [0.446, 0.7, 1],
  );
  masonry.place(
    innerRib,
    stone,
    "#746b76",
    [landingX, 0.71, 36.18],
    [0.455, 0.7, 0.78],
  );
  for (const side of [-1, 1])
    masonry.block(
      stone,
      "#625d69",
      [landingX + 0.85 * side, 1.72, 36.14],
      [0.19, 2.05, 0.43],
    );
  masonry.block(stone, "#383b48", [landingX, 0.62, 38.64], [2.54, 0.2, 4.68]);
  masonry.block(
    stone,
    "#3f4051",
    [landingX - 1.13, 2.61, 38.65],
    [0.3, 4.24, 4.75],
  );
  masonry.block(
    stone,
    "#343747",
    [landingX + 1.1, 2.55, 37.16],
    [0.29, 4.1, 1.59],
  );
  masonry.block(
    stone,
    "#42414b",
    [landingX + 0.56, 2.55, 41.22],
    [4.1, 4.2, 0.47],
    [0, 0.51, 0],
  );
  masonry.block(stone, "#393a46", [landingX, 4.8, 38.66], [2.6, 0.45, 4.75]);
  masonry.place(
    cup,
    metal,
    "#88725d",
    [landingX - 0.81, 2.18, 39.1],
    [0.145, 0.18, 0.145],
  );
  hearths.push([landingX - 0.81, 2.27, 39.1]);
  const innerVault = pointedBand(2.36, 3.42, 2.45, 0.21, 9.85);
  masonry.place(innerVault, stone, "#484756", [innerX, 0, 31.8]);
  const stairRib = pointedBand(2.23, 3.4, 2.29, 0.22, 0.32);
  for (const z of [30.05, 33.12]) {
    masonry.place(stairRib, stone, "#66616a", [innerX, 0, z]);
    for (const side of [-1, 1])
      masonry.block(
        stone,
        "#645e67",
        [innerX + side * 2.13, 1.75, z],
        [0.31, 3.52, 0.36],
      );
  }
  masonry.place(
    cup,
    metal,
    brass,
    [innerX - 1.99, 3.18, 31.65],
    [0.24, 0.25, 0.24],
  );
  hearths.push([innerX - 1.99, 3.3, 31.65]);
  masonry.block(metal, "#655b55", [0, 0.009, 16.1], [6.45, 0.018, 0.13]);
  const doors: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.set(side * 3.12, 0, 16.02);
    const leaf = new Stonework(false);
    const middle = -side * 1.55;
    leaf.block(metal, blackIron, [middle, 3.28, 0], [3.12, 6.55, 0.28]);
    for (const face of [-1, 1]) {
      const z = face * 0.18;
      for (const y of [1.04, 3.22, 5.63]) {
        const high = y === 3.22 ? 3.21 : 1.04;
        leaf.block(
          metal,
          "#353841",
          [middle, y, face * 0.13],
          [2.75, high, 0.12],
        );
        for (const k of [-1, 1])
          leaf.block(
            metal,
            "#544d4b",
            [middle + k * 1.34, y, face * 0.201],
            [0.055, high - 0.1, 0.04],
          );
      }
      for (const x of [0.19, 1.53, 2.92])
        leaf.block(metal, "#826b55", [-side * x, 3.31, z], [0.115, 6.22, 0.11]);
      for (const y of [0.38, 1.55, 4.92, 6.25])
        leaf.block(metal, "#796554", [middle, y, z], [2.91, 0.14, 0.12]);
      for (const d of [-1, 1]) {
        leaf.block(
          metal,
          brass,
          [middle - side * 0.55 * d, 3.93, z],
          [0.091, 1.78, 0.12],
          [0, 0, -side * d * 0.7],
        );
        leaf.block(
          metal,
          brass,
          [middle - side * 0.55 * d, 2.62, z],
          [0.091, 1.78, 0.12],
          [0, 0, side * d * 0.7],
        );
      }
      leaf.place(
        ring,
        metal,
        "#ad8e67",
        [-side * 2.58, 2.4, face * 0.26],
        [0.21, 0.25, 0.2],
      );
      for (const y of [0.38, 1.55, 4.92, 6.25]) {
        for (const x of [0.2, 0.57, 2.52, 2.92])
          leaf.place(
            shaft,
            metal,
            "#b19167",
            [-side * x, y, face * 0.249],
            [0.041, 0.07, 0.041],
            [Math.PI / 2, 0, 0],
          );
      }
    }
    leaf.finish(hinge);
    doors.push(hinge);
    group.add(hinge);
  }
  masonry.finish(group);
  for (const shape of [
    shaft,
    column,
    canopy,
    cup,
    ring,
    passageVault,
    passageRib,
    innerRib,
    innerVault,
    stairRib,
    infill,
  ])
    shape.dispose();

  // One draw call for all flames. Local flame height controls how much each tip moves.
  const flameShape = new THREE.LatheGeometry(
    [
      [0.024, 0],
      [0.15, 0.06],
      [0.175, 0.25],
      [0.12, 0.45],
      [0.057, 0.59],
      [0.004, 0.78],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
    8,
  );
  const flameParts: THREE.BufferGeometry[] = [];
  for (const [x, y, z] of hearths) {
    for (let plume = 0; plume < 3; plume++) {
      const part = flameShape.clone();
      const p = part.getAttribute("position"),
        rgb = new Float32Array(p.count * 3);
      const low = new THREE.Color(plume === 0 ? "#ffab38" : "#fff3aa"),
        high = new THREE.Color(plume === 0 ? "#db480a" : "#ff911c");
      const tint = new THREE.Color();
      const scale = plume === 0 ? 1.14 : 0.64 + roll() * 0.18;
      const dx = plume === 0 ? 0 : plume === 1 ? -0.13 : 0.13;
      for (let i = 0; i < p.count; i++) {
        const h = p.getY(i);
        tint
          .copy(low)
          .lerp(high, h / 0.78)
          .toArray(rgb, i * 3);
        p.setXYZ(
          i,
          x + p.getX(i) * scale + dx + Math.sin(h * 6 + plume) * h * 0.18,
          y + h * scale,
          z + p.getZ(i) * scale + (plume ? 0.095 : 0),
        );
      }
      part.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
      flameParts.push(part);
    }
  }
  const clock = { value: 0 };
  const fire = new THREE.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
  });
  fire.onBeforeCompile = (s) => {
    s.uniforms.hallTime = clock;
    s.vertexShader =
      "uniform float hallTime;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntransformed.x += 0.045 * uv.y * sin(hallTime * 5.0 + position.z * 1.2 + position.y * 9.0);\ntransformed.y += 0.04 * uv.y * sin(hallTime * 3.8 + position.x + position.y * 4.0);",
      );
  };
  const flames = new THREE.Mesh(mergeGeometries(flameParts)!, fire);
  group.add(flames);
  flameShape.dispose();
  flameParts.forEach((p) => p.dispose());
  const glows = new THREE.BufferGeometry().setFromPoints(
    hearths.map(([x, y, z]) => new THREE.Vector3(x, y + 0.28, z)),
  );
  group.add(
    new THREE.Points(
      glows,
      new THREE.PointsMaterial({
        map: glowMap(),
        color: "#ffad69",
        size: 3.1,
        opacity: 0.94,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );

  const motes = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: 36 }, () => {
        const t = roll();
        return new THREE.Vector3(
          7.2 - t * 3.71 + (roll() - 0.5) * (1 + t * 1.5),
          8.0 * (1 - t) + roll() * 0.75,
          -19.0 + t * 18.3 + roll() * 1.6,
        );
      }),
    ),
    new THREE.PointsMaterial({
      color: "#edc399",
      size: 0.027,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
  );
  group.add(motes);

  // A low band of reflected light dissolves the far edges of the paving.
  const fogImage = canvas(512, 128),
    fogPixels = fogImage.createImageData(512, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 512; x++) {
      const t = (127 - y) / 127;
      const wind =
        0.48 +
        0.12 * Math.sin(x * 0.027 + t * 2.3) +
        0.08 * Math.cos(x * 0.049 - t * 6.2) +
        0.05 * Math.sin(x * 0.117 + t * 4.9);
      const opacity =
        Math.pow(Math.max(0, 1 - t / wind), 1.85) *
        (0.72 + 0.13 * Math.cos(x * 0.031));
      fogPixels.data.set(
        [221, 226, 250, Math.round(opacity * 255)],
        4 * (y * 512 + x),
      );
    }
  fogImage.putImageData(fogPixels, 0, 0);
  const haze = new THREE.MeshBasicMaterial({
    map: texture(fogImage),
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  for (const side of [-1, 1]) {
    const cloud = new THREE.Mesh(new THREE.PlaneGeometry(wallSpan, 4.3), haze);
    cloud.position.set(side * 8.82, 2.1, wallMid);
    cloud.rotation.y = (-side * Math.PI) / 2;
    group.add(cloud);
  }
  const distant = new THREE.Mesh(new THREE.PlaneGeometry(23.6, 4.3), haze);
  distant.position.set(0, 2.1, rear + 0.5);
  group.add(distant);

  const sky = new THREE.HemisphereLight("#cbc7f6", "#7d7294", 0.74);
  const key = new THREE.DirectionalLight("#f8e9e3", 2.32);
  key.position.set(-8.6, 9.8, 3.0);
  key.target.position.set(0, 1.0, -5.8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {
    left: -9,
    right: 9,
    top: 9,
    bottom: -8,
    near: 0.5,
    far: 31,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.028;
  key.shadow.bias = -0.00035;
  const rim = new THREE.DirectionalLight("#c0b9ff", 2.08);
  rim.position.set(7.6, 5.6, -14.5);
  rim.target.position.set(0, 2, -6);
  group.add(sky, key, key.target, rim, rim.target);
  const backGlass = new THREE.PointLight("#9eacf7", 116, 21, 2);
  backGlass.position.set(0, 5.6, -16);
  const sideGlass = new THREE.PointLight("#9ae2d8", 92, 19, 2);
  sideGlass.position.set(-7.8, 3.7, 0.7);
  const passageLight = new THREE.PointLight("#ffb879", 53, 16.0, 2);
  passageLight.position.set(innerX - 1.3, 3.85, 30.6);
  group.add(backGlass, sideGlass, passageLight);

  return {
    group,
    setGate(progress: number) {
      const angle = THREE.MathUtils.clamp(progress, 0, 1) * Math.PI * 0.495;
      doors[0].rotation.y = angle;
      doors[1].rotation.y = -angle;
    },
    update(elapsed: number) {
      clock.value = elapsed;
      motes.position.set(
        0.058 * Math.sin(elapsed * 0.28),
        0.046 * Math.sin(elapsed * 0.19),
        0,
      );
    },
  };
}
