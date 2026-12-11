import { displace, distance, unit, type Point } from './model';
import type { BossId } from '../catalog';

export type Ruin = Point & { size: number; yaw: number };
// Leave a clear spoke from every puzzle piece to the gate. The obstacles live
// between spokes so that a detour through the inner court is always possible.
const plans: Record<BossId, [number, number, number][]> = {
  gloves: [[0, 3, .59], [1, 3, .59], [2, 3, .59]],
  gauntlets: [[0, 2.48, .62], [0, 3.52, .52], [1, 2.48, .62], [1, 3.52, .52], [2, 3.14, .86]],
  cannon: [[0, 4.04, .71], [1, 2.49, .64], [2, 3.35, .53]],
  frost: [[0, 2.83, .83], [0, 4.12, .63], [1, 2.83, .83], [1, 4.12, .63], [2, 2.52, .49]],
  bloom: [[0, 3.02, .91], [1, 3.19, .91], [1, 4.37, .53], [2, 3.18, .68]],
  sun: [[0, 2.63, .45], [1, 2.63, .45], [2, 2.63, .45], [0, 4.21, .52], [1, 4.21, .52]],
  magnet: [[0, 2.82, .62], [1, 3.83, .71], [2, 3.33, .6], [2, 2.44, .58]],
};

export function ruinsFor(id: BossId, marks: Point[]): Ruin[] {
  return plans[id].map(([index, radius, size]) => {
    const mark = marks[index];
    const yaw = Math.atan2(mark.x, mark.z) + Math.PI / 3;
    return { x: Math.sin(yaw) * radius, z: Math.cos(yaw) * radius, size, yaw };
  });
}

export function collide(p: Point, obstacles: Ruin[]) {
  for (const obstacle of obstacles) {
    const gap = distance(p, obstacle);
    const margin = obstacle.size + .41;
    if (gap >= margin) continue;
    displace(p, gap > .0001 ? unit(p.x - obstacle.x, p.z - obstacle.z) : { x: 1, z: 0 }, margin - gap);
  }
}
