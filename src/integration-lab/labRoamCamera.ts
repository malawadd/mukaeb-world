import type { CubeArt } from '../free-roam/renderers/cubeArt';
import type { GroundPoint } from '../playground/world';
import { insideCutaway, type PlazaScenery } from './labRender';

type Eye = GroundPoint & { y: number };
type Interval = { from: number; to: number };
type Collider = { box: CubeArt; cos: number; sin: number; halfX: number; halfZ: number };
type CameraGroup = { group: PlazaScenery; boxes: Collider[]; minX: number; maxX: number; minZ: number; maxZ: number };

const subjectHeight = 1.29;
const clearance = .27;
const maximumLift = 5.8;

export function plazaSceneryVisible(group: PlazaScenery, player: GroundPoint, camera: GroundPoint) {
  if (group.cutaway) return !insideCutaway(group.cutaway, player) || camera.z <= group.z;
  return !group.cameraCutout || camera.z < group.z - .8 || Math.abs(camera.x - group.x) > 8;
}

function colliderFor(box: CubeArt): Collider {
  return { box, cos: Math.cos(box.yaw ?? 0), sin: Math.sin(box.yaw ?? 0),
    halfX: box.w / 2 + clearance, halfZ: box.d / 2 + clearance };
}

function groupFor(group: PlazaScenery): CameraGroup | null {
  const boxes = group.boxes.filter((box) => box.y + box.h >= subjectHeight && (box.alpha ?? 1) >= .8).map(colliderFor);
  if (!boxes.length) return null;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const { box, cos, sin, halfX, halfZ } of boxes) {
    const x = Math.abs(cos) * halfX + Math.abs(sin) * halfZ;
    const z = Math.abs(sin) * halfX + Math.abs(cos) * halfZ;
    minX = Math.min(minX, box.x - x);
    maxX = Math.max(maxX, box.x + x);
    minZ = Math.min(minZ, box.z - z);
    maxZ = Math.max(maxZ, box.z + z);
  }
  return { group, boxes, minX, maxX, minZ, maxZ };
}

function axis(position: number, delta: number, half: number): Interval | null {
  if (Math.abs(delta) < .00001) return Math.abs(position) < half ? { from: -Infinity, to: Infinity } : null;
  const a = (-half - position) / delta, b = (half - position) / delta;
  return { from: Math.min(a, b), to: Math.max(a, b) };
}

function obstructedArm(collider: Collider, player: GroundPoint, eye: Eye) {
  const { box, cos, sin, halfX, halfZ } = collider;
  const x = player.x - box.x, z = player.z - box.z;
  const dx = eye.x - player.x, dz = eye.z - player.z;
  const xAlong = axis(x * cos - z * sin, dx * cos - dz * sin, halfX);
  const zAlong = axis(x * sin + z * cos, dx * sin + dz * cos, halfZ);
  if (!xAlong || !zAlong) return null;
  const from = Math.max(xAlong.from, zAlong.from, .035);
  const to = Math.min(xAlong.to, zAlong.to, 1.04);
  return from > to ? null : { from, to };
}

export function prepareRoamCamera(scenery: readonly PlazaScenery[]) {
  const groups = scenery.map(groupFor).filter((group) => group !== null);
  return (player: GroundPoint, eye: Eye, minimumY = eye.y) => {
    const left = Math.min(player.x, eye.x), right = Math.max(player.x, eye.x);
    const top = Math.min(player.z, eye.z), bottom = Math.max(player.z, eye.z);
    const obstructed: { low: number; high: number; along: number }[] = [];
    for (const { group, boxes, minX, maxX, minZ, maxZ } of groups) {
      if (left > maxX || right < minX || top > maxZ || bottom < minZ || !plazaSceneryVisible(group, player, eye)) continue;
      for (const collider of boxes) {
        const interval = obstructedArm(collider, player, eye);
        if (!interval) continue;
        const { y, h } = collider.box;
        obstructed.push({ low: (y - clearance - subjectHeight) / interval.to + subjectHeight,
          high: (y + h + clearance - subjectHeight) / interval.from + subjectHeight, along: interval.from });
      }
    }

    // Each intersected piece blocks a range of camera heights. A ray under a canopy stays under it.
    const ceiling = eye.y + maximumLift;
    obstructed.sort((a, b) => a.low - b.low);
    let y = Math.min(ceiling, Math.max(eye.y, minimumY));
    for (const block of obstructed) {
      if (block.low > y) break;
      y = Math.min(ceiling, Math.max(y, block.high));
    }
    let reach = 1;
    for (const block of obstructed) {
      if (block.low <= y && block.high > y) reach = Math.min(reach, block.along - .019);
    }
    // Pull in along the already-clear part of the sightline when a nearby wall is too high to clear.
    return { y, reach };
  };
}

export function clearRoamPosition(player: GroundPoint, desired: Eye, lifted: number, reach: number): Eye {
  return { x: player.x + (desired.x - player.x) * reach, y: Math.max(desired.y, subjectHeight + (lifted - subjectHeight) * reach),
    z: player.z + (desired.z - player.z) * reach };
}
