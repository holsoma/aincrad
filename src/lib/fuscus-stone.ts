import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { sitePath } from "./site-path";

export type Point = [number, number, number];
export type Section = [
  y: number,
  radiusX: number,
  radiusZ: number,
  x?: number,
  z?: number,
];

export function stoneMap(redraw: () => void) {
  const map = new THREE.TextureLoader().load(
    sitePath("/art/chamber/stone.webp"),
    (loaded) => {
      // Broad mineral bands and fault lines need to read from the doorway;
      // the scan supplies the much finer grain a walker sees beside the hand.
      const surface = document.createElement("canvas");
      surface.width = surface.height = 512;
      const ctx = surface.getContext("2d")!;
      ctx.drawImage(loaded.image, 0, 0, 512, 512);
      const pixels = ctx.getImageData(0, 0, 512, 512);
      for (let y = 0; y < 512; y++)
        for (let x = 0; x < 512; x++) {
          const u = (x * 2 * Math.PI) / 512,
            v = (y * 2 * Math.PI) / 512;
          const strata = Math.sin(
            3 * u +
              2 * v +
              1.46 * Math.sin(2 * v - u) +
              0.59 * Math.sin(4 * u + 3 * v),
          );
          const fracture = Math.sin(
            8 * u +
              3 * v +
              2.25 * Math.sin(u + 4 * v) +
              0.61 * Math.sin(6 * v + 3 * u),
          );
          const seam =
            Math.exp(-Math.abs(fracture) * 35) * Math.max(0, strata + 0.22);
          const shade =
            0.82 + 0.19 * strata + 0.08 * Math.sin(7 * v + 2 * u) + seam * 0.53;
          const i = 4 * (y * 512 + x);
          for (let channel = 0; channel < 3; channel++)
            pixels.data[i + channel] *= shade;
        }
      ctx.putImageData(pixels, 0, 0);
      loaded.image = surface;
      loaded.needsUpdate = true;
      redraw();
    },
  );
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

// Rigid pieces with the same surface share one draw call and one shadow caster.
export class StoneBatch {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private block = new RoundedBoxGeometry(1, 1, 1, 1, 0.065);
  private transform = new THREE.Object3D();
  add(
    material: THREE.Material,
    shape: THREE.BufferGeometry,
    at: Point = [0, 0, 0],
    size: Point = [1, 1, 1],
    rot: Point = [0, 0, 0],
  ) {
    const g = shape.index ? shape.toNonIndexed() : shape.clone();
    g.clearGroups();
    this.transform.position.set(...at);
    this.transform.scale.set(...size);
    this.transform.rotation.set(...rot);
    this.transform.updateMatrix();
    g.applyMatrix4(this.transform.matrix);
    if (!g.hasAttribute("uv")) {
      const pos = g.getAttribute("position"),
        uv = [];
      for (let i = 0; i < pos.count; i++)
        uv.push(
          (pos.getX(i) + pos.getZ(i) * 0.47) * 0.44,
          pos.getY(i) * 0.43 + pos.getZ(i) * 0.16,
        );
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    }
    let parts = this.parts.get(material);
    if (!parts) this.parts.set(material, (parts = []));
    parts.push(g);
  }
  box(
    material: THREE.Material,
    at: Point,
    size: Point,
    rot: Point = [0, 0, 0],
  ) {
    this.add(material, this.block, at, size, rot);
  }
  loft(material: THREE.Material, sections: Section[], sides = 10, phase = 0) {
    const vertices: number[] = [],
      indices: number[] = [];
    sections.forEach(([y, rx, rz, x = 0, z = 0], j) => {
      for (let i = 0; i < sides; i++) {
        const a = phase + (2 * Math.PI * i) / sides;
        vertices.push(x + rx * Math.sin(a), y, z + rz * Math.cos(a));
        if (j) {
          const b = (j - 1) * sides + i,
            c = (j - 1) * sides + ((i + 1) % sides);
          indices.push(b, c, b + sides, c, c + sides, b + sides);
        }
      }
    });
    const last = (sections.length - 1) * sides;
    for (let i = 1; i < sides - 1; i++)
      indices.push(0, i + 1, i, last, last + i, last + i + 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    g.setIndex(indices);
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    this.add(material, flat);
    flat.dispose();
    g.dispose();
  }
  // The ridge stands proud of the perimeter like a chisel cut in the mask.
  plate(material: THREE.Material, edge: Point[], ridge: Point) {
    const pos: number[] = [];
    edge.forEach((p, i) =>
      pos.push(...p, ...edge[(i + 1) % edge.length], ...ridge),
    );
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    this.add(material, g);
    g.dispose();
  }
  finish(parent: THREE.Object3D, cast = true) {
    for (const [material, parts] of this.parts) {
      const combined = mergeGeometries(parts)!;
      const model = new THREE.Mesh(combined, material);
      model.castShadow = cast && !(material instanceof THREE.MeshBasicMaterial);
      model.receiveShadow = true;
      parent.add(model);
      parts.forEach((g) => g.dispose());
    }
    this.parts.clear();
    this.block.dispose();
  }
}

// Shallow luminous inlays, with their joins and ends in the same mesh.
export function inlay(
  batch: StoneBatch,
  material: THREE.Material,
  path: Point[],
  radius: number,
) {
  const beam = new THREE.CylinderGeometry(radius, radius, 1, 5);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 1; i < path.length; i++) {
    const a = new THREE.Vector3(...path[i - 1]),
      b = new THREE.Vector3(...path[i]);
    const dir = b.clone().sub(a),
      len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(up, dir.normalize());
    const e = new THREE.Euler().setFromQuaternion(q);
    batch.add(
      material,
      beam,
      a.lerp(b, 0.5).toArray(),
      [1, len + radius * 0.42, 1],
      [e.x, e.y, e.z],
    );
  }
  beam.dispose();
}
