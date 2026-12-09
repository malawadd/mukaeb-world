import { hash, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../free-roam/renderers/storybookKit';
import type { Point } from '../free-roam/sim/types';
import { springHeightAt } from './terrain';

const honey = 0xc9916c, light = 0xe0b180, jade = 0x458a7c;

export function paving(id: string, points: readonly Point[], width: number, layer = .023, stoneSize = 1): PropGroup[] {
  return points.slice(1).map((to, i) => {
    const from = points[i], dx = to.x - from.x, dz = to.z - from.z;
    const length = Math.hypot(dx, dz), rows = Math.ceil(length / (1.1 * stoneSize));
    const wide = Math.ceil(width / (.96 * stoneSize)), yaw = Math.atan2(dx, dz);
    const boxes: CubeArt[] = [];
    for (let row = 0; row < rows; row++) for (let col = 0; col < wide; col++) {
      const t = (row + .5) / rows, offset = ((col + .5) / wide - .5) * width;
      const x = from.x + t * dx + Math.cos(yaw) * offset, z = from.z + t * dz - Math.sin(yaw) * offset;
      const y = springHeightAt(x, z), along = length / rows * .5;
      const slope = springHeightAt(x + Math.sin(yaw) * along, z + Math.cos(yaw) * along)
        - springHeightAt(x - Math.sin(yaw) * along, z - Math.cos(yaw) * along);
      const base = col === 0 || col === wide - 1 ? light : honey;
      const tile = col === 0 || col === wide - 1;
      const tone = tile && row % 3 === 1 ? jade : shade(!tile && hash(col, row, 49) > .74 ? 0xbd775b : base, .92 + hash(i + col, row, 41) * .16);
      boxes.push({ ...craft(x, y + layer, z, width / wide - .024, .047, length / rows - .013,
        tone, 'stone', undefined, yaw), riseZ: slope });
    }
    const x = (from.x + to.x) * .5, z = (from.z + to.z) * .5;
    return { id: `${id}-${i}`, x, z, y: springHeightAt(x, z), boxes };
  });
}

function forecourt(): PropGroup {
  const x = 0, z = 17.3, boxes: CubeArt[] = [];
  for (let u = -8; u <= 8; u++) for (let v = -3; v <= 3; v++) {
    if (u * u / 75 + v * v / 15 > 1.05) continue;
    const px = x + u * .92, pz = z + v * .91;
    const tile = Math.abs(u) + Math.abs(v) === 4 || Math.abs(u) === 1 && v === 0;
    boxes.push(craft(px, springHeightAt(px, pz) + .028, pz, .893, .052, .886,
      tile ? 0x518778 : shade((u + v) % 3 ? light : honey, .94 + hash(u, v, 19) * .09), 'stone', 'dressed'));
  }
  return { id: 'spring-entry-forecourt-mosaic', x, z, y: 0, boxes };
}

export const springCourts: readonly PropGroup[] = [
  ...paving('spring-entrance-paving', [{ x: 0, z: 82 }, { x: 0, z: 66 }, { x: 0, z: 55 }, { x: 0, z: 48 }, { x: 0, z: 35 }, { x: 0, z: 24 }, { x: 0, z: 13.75 }], 7.2, .041),
  ...paving('spring-guest-lane', [{ x: 0, z: 43 }, { x: -8, z: 43 }, { x: -16, z: 42.8 }], 4.4),
  ...paving('spring-market-lane', [{ x: 0, z: 44.5 }, { x: 12, z: 44.5 }, { x: 24.3, z: 44.5 }], 5.7),
  ...paving('spring-market-floor', [{ x: 16.65, z: 33.1 }, { x: 16.65, z: 38.4 }, { x: 16.65, z: 44.35 }], 14.65, .004),
  ...paving('spring-freight-road', [{ x: 17, z: 16 }, { x: 13.8, z: 26 }, { x: 13.8, z: 45 }], 4.1, .014),
  ...paving('spring-outbound-freight', [{ x: 17, z: 45 }, { x: 14.8, z: 53 }, { x: 14.8, z: 62 }, { x: 20.6, z: 68 }], 5.4, .012),
  ...paving('spring-lower-orchard-lane', [{ x: 13.8, z: 26.5 }, { x: 25.2, z: 26.5 }, { x: 38, z: 26.5 }, { x: 53, z: 26.5 }], 5.5, .015),
  ...paving('spring-guest-terrace-lane', [{ x: -.6, z: 63 }, { x: -9, z: 63 }, { x: -17.2, z: 59 }, { x: -20.65, z: 53.35 }], 4.8, .012),
  ...paving('spring-east-shore', [{ x: 1, z: 17 }, { x: 9, z: 16.35 }, { x: 15.45, z: 12.6 }, { x: 16.5, z: 5.7 }, { x: 16.7, z: -7 }], 3.95),
  ...paving('spring-west-shore', [{ x: -1, z: 17 }, { x: -9, z: 16.35 }, { x: -15.65, z: 12.7 }, { x: -15.5, z: 5.95 }, { x: -15.65, z: -7 }], 2.45),
  ...paving('spring-orchard-ramp', [{ x: 17, z: 11 }, { x: 23.75, z: 8.1 }, { x: 26.35, z: 5 }, { x: 26.38, z: -15.6 }, { x: 26.4, z: -25.4 }], 3.1),
  forecourt(),
];
