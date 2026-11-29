import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type Point = [number, number, number];
type Rotation = [number, number, number];
const tau = Math.PI * 2;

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

const torchRows = [-16, -10.3, -4.6, 1.1, 6.8, 12.5];
const groundWidth = 27;
const groundDepth = 49;
const rear = -21;

function paving(slate: THREE.CanvasTexture) {
  const c = canvas(864, 1568);
  c.scale(c.canvas.width / groundWidth, c.canvas.height / groundDepth);
  c.translate(groundWidth / 2, -rear);
  const roll = random(4917);
  c.fillStyle = "#35353e";
  c.fillRect(-13.5, rear, groundWidth, groundDepth);
  for (let row = 0; row < 33; row++) {
    const z = rear + row * 1.55;
    const stagger = row % 2 === 0 ? 0 : 1.22;
    for (let col = -1; col < 13; col++) {
      const x = -13.51 + col * 2.44 + stagger;
      const value = Math.round(86 + roll() * 14);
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
  // Long worn metal strips lead from the threshold to the circular fighting floor.
  for (const sign of [-1, 1]) {
    for (const x of [3.85, 4.02, 7.98]) {
      c.fillStyle = x === 3.85 ? "#84745f" : "#696568";
      c.fillRect(sign * x - 0.018, -1.15, 0.036, 29);
    }
    for (let z = 0.8; z < 26; z += 2.55) {
      c.fillStyle = "#8b7b65";
      c.beginPath();
      c.moveTo(sign * 3.93, z - 0.19);
      c.lineTo(sign * 4.01, z);
      c.lineTo(sign * 3.93, z + 0.19);
      c.lineTo(sign * 3.85, z);
      c.closePath();
      c.fill();
    }
  }
  c.save();
  c.translate(0, -6);
  for (const [radius, width] of [
    [6.38, 0.045],
    [6.17, 0.09],
    [5.68, 0.047],
    [4.45, 0.024],
    [3.4, 0.045],
  ]) {
    c.lineWidth = width;
    c.strokeStyle = "#93806b";
    c.beginPath();
    c.arc(0, 0, radius, 0, tau);
    c.stroke();
  }
  for (let i = 0; i < 32; i++) {
    c.save();
    c.rotate((tau * i) / 32);
    const inner = i % 4 === 0 ? 4.68 : 5.72;
    c.fillStyle = i % 4 === 0 ? "#97836c" : "#77716a";
    c.beginPath();
    c.moveTo(0, inner);
    c.lineTo(0.12, 5.94);
    c.lineTo(0, 6.12);
    c.lineTo(-0.12, 5.94);
    c.closePath();
    c.fill();
    c.restore();
  }
  c.restore();
  c.save();
  c.globalCompositeOperation = "multiply";
  c.globalAlpha = 0.84;
  const rock = slate.image as HTMLCanvasElement;
  for (let z = rear; z < 28; z += 4.3)
    for (let x = -13.5; x < 13.5; x += 5.1) c.drawImage(rock, x, z, 5.1, 4.3);
  c.restore();
  // Glazing from sconces on polished slabs. The floor pattern continues through it.
  for (const z of torchRows) {
    for (const sign of [-1, 1]) {
      c.save();
      c.translate(sign * 8.2, z);
      c.scale(1.4, 1);
      const wash = c.createRadialGradient(0, 0, 0, 0, 0, 4.3);
      wash.addColorStop(0, "rgba(201,123,67,.43)");
      wash.addColorStop(0.4, "rgba(172,101,65,.23)");
      wash.addColorStop(1, "rgba(134,92,70,0)");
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
  sunlight.addColorStop(0, "rgba(255,219,164,.29)");
  sunlight.addColorStop(0.53, "rgba(241,202,146,.17)");
  sunlight.addColorStop(1, "rgba(221,186,133,0)");
  c.fillStyle = sunlight;
  c.fillRect(-2, -2, 4, 4);
  c.restore();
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

function glass() {
  const c = canvas(192, 512);
  const roll = random(863);
  const gradient = c.createLinearGradient(0, 0, 120, 512);
  gradient.addColorStop(0, "#5a485c");
  gradient.addColorStop(0.28, "#bc8459");
  gradient.addColorStop(0.68, "#ffd793");
  gradient.addColorStop(1, "#b78a62");
  c.fillStyle = gradient;
  c.fillRect(0, 0, 192, 512);
  for (let row = -1; row < 17; row++) {
    for (let col = -1; col < 6; col++) {
      const x = col * 48 + (row % 2) * 24;
      const y = row * 36;
      c.beginPath();
      c.moveTo(x, y - 34);
      c.lineTo(x + 23, y);
      c.lineTo(x, y + 34);
      c.lineTo(x - 23, y);
      c.closePath();
      c.fillStyle =
        roll() > 0.56
          ? `rgba(89,47,59,${roll() * 0.31})`
          : `rgba(255,240,169,${roll() * 0.4})`;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = "rgba(58,46,56,.64)";
      c.stroke();
    }
  }
  for (let i = 0; i < 2500; i++) {
    c.fillStyle = roll() > 0.5 ? "rgba(254,228,169,.13)" : "rgba(53,51,53,.11)";
    c.fillRect(roll() * 192, roll() * 512, roll() * 7, roll() * 5);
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

function lancet(width: number, height: number) {
  const shape = new THREE.Shape();
  const w = width / 2;
  shape.moveTo(-w, 0);
  shape.lineTo(w, 0);
  shape.lineTo(w, height * 0.75);
  shape.quadraticCurveTo(w * 0.86, height * 0.87, 0, height);
  shape.quadraticCurveTo(-w * 0.86, height * 0.87, -w, height * 0.75);
  shape.closePath();
  const geometry = new THREE.ShapeGeometry(shape, 10);
  const p = geometry.getAttribute("position"),
    uv = geometry.getAttribute("uv");
  for (let i = 0; i < p.count; i++)
    uv.setXY(i, p.getX(i) / width + 0.5, p.getY(i) / height);
  return geometry;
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
      "/art/chamber/" + file,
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
function windowLight() {
  const positions: number[] = [],
    colours: number[] = [],
    faces: number[] = [];
  const wavelengths = [0, 0.09, 0.23, 0.45, 0.58, 0.71, 0.9, 1];
  const alpha = [0, 0.21, 0.83, 0.97, 0.61, 0.9, 0.24, 0];
  const heights = [0, 0.07, 0.5, 0.89, 1],
    density = [0, 0.62, 1, 0.79, 0];
  for (let h = 0; h < heights.length; h++) {
    const t = heights[h];
    for (let i = 0; i < wavelengths.length; i++) {
      const w = wavelengths[i] - 0.5;
      positions.push(
        7.26 - t * 3.71 + w * (0.75 + 1.89 * t),
        8.08 * (1 - t) + 0.08,
        -19.18 + 18.3 * t + w * (2.3 * t + 0.05),
      );
      colours.push(1.0, 0.72, 0.43, 0.059 * alpha[i] * density[h]);
      if (h && i) {
        const index = h * wavelengths.length + i;
        faces.push(
          index - wavelengths.length - 1,
          index - wavelengths.length,
          index,
          index - wavelengths.length - 1,
          index,
          index - 1,
        );
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 4));
  g.setIndex(faces);
  return new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
}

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
    moulding = "#75707a",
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
  const litShaft = new THREE.CylinderGeometry(1, 1, 1, 12, 6);
  const cup = new THREE.CylinderGeometry(1, 0.45, 1, 10);
  const ring = new THREE.TorusGeometry(1, 0.06, 4, 24);
  const transverse = pointedBand(9.6, 6.85, 6.35, 0.4, 0.59);
  const fillet = pointedBand(9.37, 6.85, 6.1, 0.12, 0.76);
  const portico = pointedBand(2.85, 4.82, 2.38, 0.37, 0.66);
  const roof = pointedBand(10.15, 6.82, 7.04, 0.24, 36.1);
  masonry.place(roof, stone, "#464656", [0, 0, -2.2]);
  const hearths: Point[] = [];
  const stonePalette = ["#676674", "#626170", "#595b69", "#62606c", "#5e606d"];
  const roll = random(4264);
  const niche = lancet(2.3, 4.3);
  const recess = pointedBand(1.24, 3.2, 1.26, 0.17, 0.18);

  // Perimeter walls are laid in shallow courses. The deeper arcade sits inside them.
  for (let side = -1; side <= 1; side += 2) {
    masonry.block(
      stone,
      "#3e414d",
      [side * 12.1, 6.8, -2.4],
      [0.8, 13.6, 37.2],
    );
    for (let r = 0; r < 12; r++) {
      for (let bay = 0; bay < 15; bay++) {
        const z = -20 + bay * 2.62 + (r % 2) * 1.31;
        masonry.block(
          stone,
          stonePalette[Math.floor(roll() * stonePalette.length)],
          [side * 11.8, 0.56 + r * 1.1, z],
          [0.22 + roll() * 0.09, 1.078, 2.6],
        );
      }
    }
    for (const z of torchRows) {
      const x = side * 9.58;
      for (const [h, radius, depth, colour] of [
        [0.2, 1.07, 0.4, basalt],
        [0.47, 0.97, 0.15, moulding],
        [0.7, 0.81, 0.34, basalt],
        [0.93, 0.75, 0.12, "#89828a"],
        [3.75, 0.67, 5.56, "#6a6670"],
        [2.7, 0.695, 0.09, basalt],
        [5.06, 0.696, 0.09, basalt],
        [6.56, 0.78, 0.22, moulding],
        [6.76, 0.89, 0.16, basalt],
        [6.92, 1.02, 0.19, moulding],
      ] as [number, number, number, string][]) {
        masonry.place(
          depth > 3 ? litShaft : shaft,
          stone,
          colour,
          [x, h, z],
          [radius, depth, radius],
        );
      }
      for (const y of [1.01, 5.17, 6.65])
        masonry.place(shaft, metal, brass, [x, y, z], [0.73, 0.053, 0.73]);
      // Edges of the stone shaft catch the raking light between each drum.
      for (let s = 0; s < 8; s++) {
        const angle = (tau * s) / 8;
        masonry.place(
          litShaft,
          stone,
          "#77717c",
          [x + 0.635 * Math.sin(angle), 3.77, z + 0.635 * Math.cos(angle)],
          [0.085, 5.52, 0.085],
        );
      }
      const fireX = x - side * 1.04;
      masonry.block(
        metal,
        "#634f43",
        [x - side * 0.76, 2.96, z],
        [0.57, 0.105, 0.14],
      );
      masonry.block(
        metal,
        "#795e44",
        [x - side * 0.78, 2.78, z],
        [0.13, 0.48, 0.12],
        [0, 0, side * 0.6],
      );
      masonry.place(cup, metal, "#8f6848", [fireX, 3.2, z], [0.36, 0.28, 0.36]);
      masonry.place(
        ring,
        metal,
        "#b49260",
        [fireX, 3.33, z],
        [0.36, 0.36, 0.36],
        [Math.PI / 2, 0, 0],
      );
      for (let i = 0; i < 6; i++) {
        const a = (i * tau) / 6;
        masonry.place(
          shaft,
          metal,
          "#4e4540",
          [fireX + 0.28 * Math.cos(a), 3.41, z + 0.28 * Math.sin(a)],
          [0.028, 0.36, 0.028],
        );
      }
      hearths.push([fireX, 3.33, z]);
      if (z !== torchRows[torchRows.length - 1]) {
        masonry.place(
          portico,
          stone,
          moulding,
          [x, 0, z + 2.85],
          [1, 1, 1],
          [0, Math.PI / 2, 0],
        );
        const mid = z + 2.85;
        const wallRotation: Rotation = [0, (-side * Math.PI) / 2, 0];
        masonry.place(
          niche,
          stone,
          "#292c3a",
          [side * 11.58, 1.38, mid],
          [1, 1, 1],
          wallRotation,
        );
        masonry.place(
          recess,
          stone,
          "#79717a",
          [side * 11.48, 1.38, mid],
          [1, 1, 1],
          wallRotation,
        );
        for (const edge of [-1, 1]) {
          masonry.block(
            stone,
            "#76707a",
            [side * 11.48, 3.0, mid + edge * 1.15],
            [0.24, 3.25, 0.17],
          );
          masonry.block(
            stone,
            "#4a495a",
            [side * 11.52, 2.98, mid + edge * 0.54],
            [0.1, 2.97, 0.1],
          );
        }
        masonry.block(
          stone,
          "#696775",
          [side * 11.44, 1.47, mid],
          [0.44, 0.21, 2.7],
        );
      }
    }
    masonry.block(
      stone,
      "#757079",
      [side * 11.49, 1.05, -2.2],
      [0.54, 0.22, 36],
    );
    masonry.block(
      stone,
      "#565766",
      [side * 11.59, 0.38, -2.2],
      [0.61, 0.74, 36],
    );
  }
  for (const z of torchRows) {
    masonry.place(transverse, stone, "#696675", [0, 0, z]);
    masonry.place(fillet, stone, "#827885", [0, 0, z]);
    masonry.place(cup, metal, "#8f7559", [0, 12.71, z], [0.4, 0.52, 0.4]);
  }
  masonry.block(stone, "#444451", [0, 6.9, -19.75], [25.2, 13.8, 0.8]);
  for (let row = 0; row < 13; row++) {
    for (let col = 0; col < 12; col++) {
      const x = -13.8 + col * 2.5 + (row % 2) * 1.25;
      masonry.block(
        stone,
        stonePalette[Math.floor(roll() * stonePalette.length)],
        [x, 0.52 + row * 1.02, -19.34],
        [2.474, 0.994, 0.09 + roll() * 0.026],
      );
    }
  }
  const backArch = pointedBand(5.64, 5.74, 7.35, 0.45, 0.65);
  masonry.place(backArch, stone, moulding, [0, 0, -19.06]);
  for (const sign of [-1, 1]) {
    masonry.block(
      stone,
      basalt,
      [sign * 5.43, 2.93, -19.04],
      [0.57, 5.86, 0.6],
    );
    for (const x of [3.15, 6.12, 8.72]) {
      for (let i = 0; i < 9; i++)
        masonry.block(
          stone,
          stonePalette[(i + Math.floor(x)) % stonePalette.length],
          [sign * x, 0.53 + i * 1.05, -19.11],
          [0.56 - 0.024 * i, 1.03, 0.54 - 0.021 * i],
        );
      masonry.block(
        stone,
        "#847782",
        [sign * x, 9.38, -19.12],
        [0.51, 0.21, 0.65],
      );
    }
    for (const y of [1.15, 3.1])
      masonry.block(
        stone,
        "#5b5b68",
        [sign * 8.45, y, -19.04],
        [5.9, 0.16, 0.65],
      );
  }

  const glazing = new THREE.MeshBasicMaterial({
    map: glass(),
    color: "#ffdbbc",
  });
  const centralGlass = new THREE.MeshBasicMaterial({
    map: glazing.map,
    color: "#736479",
  });
  function windowPanel(
    x: number,
    z: number,
    bottom: number,
    width: number,
    height: number,
    paneMaterial = glazing,
  ) {
    const pane = new THREE.Mesh(lancet(width, height), paneMaterial);
    pane.position.set(x, bottom, z);
    group.add(pane);
    for (const edge of [-1, 1])
      masonry.block(
        metal,
        "#71594e",
        [x + (edge * width) / 2, bottom + height * 0.37, z + 0.04],
        [0.13, height * 0.75, 0.16],
      );
    const crown = pointedBand(
      width / 2 + 0.075,
      height * 0.745,
      height * 0.267,
      0.13,
      0.17,
    );
    masonry.place(crown, metal, "#8a7158", [x, bottom, z + 0.04]);
    crown.dispose();
    for (const frac of [0.23, 0.49, 0.72])
      masonry.block(
        metal,
        "#5c504c",
        [x, bottom + height * frac, z + 0.051],
        [width, 0.06, 0.1],
      );
  }
  windowPanel(0, -19.25, 2.55, 2.0, 9.7, centralGlass);
  for (const sign of [-1, 1]) {
    windowPanel(sign * 1.75, -19.25, 2.75, 1.12, 7.75);
    windowPanel(sign * 7.25, -19.25, 5.0, 0.8, 4.9);
  }
  // The boss stands on the level fighting floor. The throne and steps sit behind it.
  for (let i = 0; i < 7; i++) {
    const edge = -15.55 - i * 0.43;
    const length = edge + 19.9;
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
  masonry.block(stone, basalt, [0, 1.71, -18.68], [2.22, 1.03, 1.12]);
  masonry.block(stone, "#887b77", [0, 2.26, -18.63], [2.34, 0.18, 1.36]);
  masonry.block(stone, "#504852", [0, 3.39, -19.05], [2.18, 2.35, 0.33]);
  for (const side of [-1, 1]) {
    masonry.block(
      metal,
      "#8c7054",
      [side * 1.11, 3.4, -18.99],
      [0.12, 2.38, 0.32],
    );
    masonry.block(
      stone,
      moulding,
      [side * 1.02, 2.46, -18.58],
      [0.29, 0.48, 1.19],
    );
  }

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
    litShaft,
    cup,
    ring,
    transverse,
    fillet,
    portico,
    roof,
    backArch,
    niche,
    recess,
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
  group.add(windowLight());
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

  const sky = new THREE.HemisphereLight("#b2c0e7", "#666573", 0.87);
  const key = new THREE.DirectionalLight("#ffe0bf", 1.94);
  key.position.set(-6, 9.3, 2.9);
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
  const rim = new THREE.DirectionalLight("#a5b9eb", 1.32);
  rim.position.set(5.6, 6.9, -15);
  rim.target.position.set(0, 2, -6);
  group.add(sky, key, key.target, rim, rim.target);
  const warmBack = new THREE.PointLight("#ffad62", 120, 21, 2);
  warmBack.position.set(0, 5.6, -16);
  const frontFire = new THREE.PointLight("#ffb875", 75, 16, 2);
  frontFire.position.set(-7.8, 3.7, 0.7);
  const passageLight = new THREE.PointLight("#ffb879", 53, 16.0, 2);
  passageLight.position.set(innerX - 1.3, 3.85, 30.6);
  group.add(warmBack, frontFire, passageLight);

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
