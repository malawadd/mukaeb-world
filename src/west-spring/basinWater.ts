import { hash, shade } from '../free-roam/renderers/cubeArt';
import type { Position } from '../free-roam/sim/types';
import type { SurfaceArt } from './renderers/surfaceArt';
import { lakeEdge, springLake } from './terrain';

const radii = [0, .38, .63, .81, .94, 1];
const tones = [0x168382, 0x219d97, 0x2cafaa, 0x4fbbb0, 0x7bc6aa];

export function springPool(): SurfaceArt {
  const vertices: Position[] = [], indices: number[] = [], faceColors: number[] = [];
  const rim = lakeEdge.flatMap((from, i) => {
    const to = lakeEdge[(i + 1) % lakeEdge.length];
    return Array.from({ length: 6 }, (_, j) => ({ x: from.x + (to.x - from.x) * j / 6, z: from.z + (to.z - from.z) * j / 6 }));
  });
  const n = rim.length;
  for (const [band, scale] of radii.entries()) for (const [i, { x, z }] of rim.entries()) {
    const size = scale + (band && band < radii.length - 1 ? Math.sin(i * .53 + band) * .029 : 0);
    vertices.push({ x: x * size, y: springLake.level + .018 + Math.sin(i * .77 + band) * .002,
      z: springLake.z + (z - springLake.z) * size });
  }
  for (let band = 0; band < radii.length - 1; band++) for (let i = 0; i < n; i++) {
    const a = band * n + i, b = band * n + (i + 1) % n;
    const tone = shade(tones[band], .955 + hash(band, i, 636) * .105);
    indices.push(a, b + n, a + n);
    faceColors.push(tone);
    if (band) {
      indices.push(a, b, b + n);
      faceColors.push(shade(tone, .983 + hash(i, band, 71) * .045));
    }
  }
  return { id: 'spring-pool-faceted-water', vertices, indices, faceColors, castShadow: false, finish: 'water',
    sortAt: { x: 0, y: springLake.level + .02, z: springLake.z } };
}
