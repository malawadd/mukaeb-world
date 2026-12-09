import { hash, shade } from '../free-roam/renderers/cubeArt';
import type { Position } from '../free-roam/sim/types';
import type { SurfaceArt } from './renderers/surfaceArt';

export function kilnMesh(id: string, x: number, y: number, z: number, scale: number): SurfaceArt {
  const profile = [[0, 3.85], [.3, 3.91], [1.9, 3.45], [4, 2.75], [4.2, 2.68], [6.35, 1.84], [6.53, 1.8],
    [8.15, 1.21], [8.57, 1.32], [8.82, 1.31], [8.82, .77], [8.38, .75]];
  const sides = 18, vertices: Position[] = [], indices: number[] = [], faceColors: number[] = [];
  for (const [i, [height, radius]] of profile.entries()) for (let k = 0; k < sides; k++) {
    const angle = k / sides * Math.PI * 2;
    const rib = radius * (.975 + .055 * hash(k, i, 271));
    vertices.push({ x: x + scale * (Math.cos(angle) * rib + .035 * height),
      y: y + height * scale, z: z + Math.sin(angle) * rib * scale });
  }
  for (let i = 0; i < profile.length - 1; i++) for (let k = 0; k < sides; k++) {
    const a = i * sides + k, b = i * sides + (k + 1) % sides;
    const base = i > 9 ? 0x6b4339 : i === 0 || i === 8 ? 0xb35c45 : i === 3 || i === 5 ? 0x508d80 : 0xd99666;
    const tone = shade(base, .81 + hash(k, i, 28) * .29);
    indices.push(a, a + sides, b, b, a + sides, b + sides);
    faceColors.push(tone, shade(tone, .92 + .14 * hash(k, i, 91)));
  }
  return { id, vertices, indices, faceColors, sortAt: { x, y: y + 4 * scale, z } };
}
