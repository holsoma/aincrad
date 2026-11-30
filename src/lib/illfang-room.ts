import * as THREE from "three";
import { createIllfang } from "./illfang";
import { createIllfangHall, firstThroneStep } from "./illfang-hall";
import type { ChamberWorld } from "./raid-chamber";

const bossZ = -6;
const eyeHeight = 1.67;
const arrival = { x: -2.2, z: 5.8, pitch: 0.073, yaw: -0.09 };

// The torso and equipment take up different parts of the floor. Keeping
// their footprints separate leaves a walkable route behind the tail.
const obstacles = [
  { x: 0, z: bossZ, rx: 1.67, rz: 1.39 },
  { x: -1.83, z: bossZ + 0.4, rx: 1.0, rz: 0.98 },
  { x: 1.73, z: bossZ + 0.48, rx: 1.03, rz: 1.03 },
  { x: 0.5, z: bossZ - 1.48, rx: 0.97, rz: 1.04 },
];

function pavingHeight(x: number, z: number) {
  const riseFromFront = (firstThroneStep + 0.15 - z) / 0.43;
  const riseFromSide = 1 + Math.floor((5.25 - Math.abs(x)) / 0.1);
  return 0.174 * Math.max(0, Math.min(7, riseFromFront, riseFromSide));
}

function clearAt(x: number, z: number, height: number) {
  const side = Math.abs(x);
  // The open leaves lie along the jambs. Outside them the front wall is solid.
  if (z > 12.65 && z < 16.45 && side > 2.74 && side < 3.52) return false;
  if (z > 15.45 && z < 16.9 && side >= 2.74) return false;
  if (z >= 16.9 && side > 3.56) return false;
  if (z > 26.3 && (x < -2.1 || x > 0.94)) return false;
  if (z < firstThroneStep - 2.09 && side < 1.51) return false;
  if (Math.abs(pavingHeight(x, z) - height) > 0.31) return false;
  return obstacles.every((obstacle) => {
    const dx = (x - obstacle.x) / obstacle.rx;
    const dz = (z - obstacle.z) / obstacle.rz;
    return dx * dx + dz * dz >= 1;
  });
}

export function createIllfangRoom(scene: THREE.Scene): ChamberWorld {
  const hall = createIllfangHall();
  scene.add(hall.group);
  const boss = createIllfang();
  boss.group.position.z = bossZ;
  scene.add(boss.group);
  scene.fog = new THREE.Fog(0xb6b9d0, 21, 84);
  scene.background = new THREE.Color(0x262438);
  let attention = 0;
  return {
    name: "Illfang’s chamber",
    eyeHeight,
    arrival,
    halfWidth: 7.5,
    back: firstThroneStep - 3.3,
    ground: pavingHeight,
    clearAt,
    setGate: hall.setGate,
    update(elapsed, camera, delta, reduced) {
      if (reduced) return;
      const dz = camera.position.z - bossZ;
      const distance = Math.hypot(camera.position.x, dz);
      const nearby = 1 - THREE.MathUtils.smoothstep(distance, 4, 9);
      const inSight = THREE.MathUtils.smoothstep(dz, -1.5, 1);
      const towardsVisitor = THREE.MathUtils.clamp(
        camera.position.x / 2.5,
        -1,
        1,
      );
      attention = THREE.MathUtils.damp(
        attention,
        nearby * inSight * towardsVisitor,
        2.8,
        delta,
      );
      boss.update(elapsed, attention);
      hall.update(elapsed);
    },
  };
}
