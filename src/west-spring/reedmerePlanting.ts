import { hash, shade } from '../free-roam/renderers/cubeArt';
import { plantMesh, rosette } from './foliage';
import { reedmereChannel } from './reedmereLayout';
import type { GroundHeight } from './stonework/masonry';

const reeds = [0x416e45, 0x5a854b, 0x88a655, 0x9eb358];

export function reedsBankLook(ground: GroundHeight) {
  const clumps = [[-1, 39.4, .7], [1, 39.3, .7], [-1, 47.3, 1.06], [1, 47.66, .84], [-1, 50.25, .98],
    [1, 50.43, .82], [-1, 60.74, 1.15], [1, 60.7, .99], [-1, 63.84, .79], [1, 63.43, 1.22],
    [-1, 66.4, 1.04], [1, 67.78, 1.23], [-1, 70.43, .94], [1, 70.84, .89], [-1, 79.38, 1.23],
    [1, 79.32, .84], [1, 81.88, 1.11], [-1, 82.9, 1.07], [1, 84.18, .88], [-1, 85.1, .74]];
  return clumps.map(([side, z, scale], cluster) => {
    const x = reedmereChannel.x + side * (reedmereChannel.width * .50 + .50);
    const surface = plantMesh(`spring-reedmere-live-reed-${cluster}`);
    const y = ground(x, z);
    for (let i = 0; i < 12; i++) {
      const px = x + (hash(cluster, i, 70) - .5) * scale * .80;
      const pz = z + (hash(i, cluster, 18) - .5) * scale * 1.50;
      const base = { x: px, z: pz, y: ground(px, pz) };
      const length = scale * (.86 + hash(i, cluster, 21) * 1.23);
      const yaw = hash(i, cluster, 66) * Math.PI * 2;
      const curl = Math.cos(yaw) * .22 * length;
      const color = reeds[(i + cluster) % reeds.length];
      const center = { x: px + curl * .4, z: pz, y: base.y + length * .53 };
      const tip = { x: px + curl, z: pz + .12 * Math.sin(yaw), y: base.y + length };
      surface.stem([{ ...base, radius: .026 }, { ...center, radius: .021 }, { ...tip, radius: .015 }], 3, color, i);
      surface.blade(center, { x: center.x + .40 * Math.cos(yaw), z: pz + .37 * Math.sin(yaw), y: center.y + .22 },
        .069, .079, shade(color, 1.13));
      if (i % 4 === 0) {
        surface.pod({ ...tip, y: tip.y - .056 }, { x: .060, y: .21, z: .063 }, 4, 0x9b7950, i * cluster, false);
      }
    }
    rosette(surface, { x: x + side * .34, y, z: z + .39 }, scale * .82, scale * .51, cluster, true);
    return surface.finish({ x, y: y + .19, z }, false);
  });
}
