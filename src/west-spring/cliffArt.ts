import { hash, shade } from '../free-roam/renderers/cubeArt';
import type { Position } from '../free-roam/sim/types';
import type { SurfaceArt } from './renderers/surfaceArt';

const contour = [[-.52, -.28], [-.46, -.49], [-.12, -.53], [.29, -.49], [.51, -.31], [.48, .13],
  [.38, .46], [.13, .51], [-.16, .47], [-.4, .38], [-.52, .1]] as const;
const cuts = [0, .19, .235, .39, .448, .59, .644, .81, .884, 1];
const pigments = [0xa55d46, 0x833f35, 0xc17b55, 0xa76046, 0xe0a16c, 0xbd7655, 0xc98457, 0xa96249, 0xd99965, 0xe2a574];

export function sandstoneFin(id: string, x: number, bottom: number, z: number, w: number, h: number, d: number, yaw: number, seed: number): SurfaceArt {
  const vertices: Position[] = [], indices: number[] = [], faceColors: number[] = [];
  const cos = Math.cos(yaw), sin = Math.sin(yaw), n = contour.length;
  const taper = .23 + .34 * hash(seed, 42, 7);
  for (const [band, tier] of cuts.entries()) {
    const shelf = 1 - taper * tier + (band % 2 === 0 ? -.037 : .015);
    for (const [i, [u, v]] of contour.entries()) {
      const seam = hash(i, seed, 63) - .45, face = hash(i, seed, 176) - .5;
      const pu = (u * shelf + seam * .085 + tier * (.16 - hash(seed, 55) * .32) + .032 * Math.sin(tier * 12 + i)) * w;
      const pv = (v * shelf + face * .135 + tier * .15 + .028 * Math.cos(tier * 10 + i * 2)) * d;
      vertices.push({ x: x + pu * cos + pv * sin, y: bottom + h * (tier + seam * .081 + u * .046), z: z + pv * cos - pu * sin });
    }
  }
  for (let band = 0; band < cuts.length - 1; band++) for (let i = 0; i < n; i++) {
    const a = band * n + i, b = band * n + (i + 1) % n;
    const pigment = shade(pigments[(band + (seed % 3)) % pigments.length], .86 + hash(i, seed, 81) * .22);
    indices.push(a, a + n, b, b, a + n, b + n);
    faceColors.push(pigment, shade(pigment, .935 + hash(i, band, seed) * .09));
  }
  const crest = (cuts.length - 1) * n;
  for (let i = 1; i < n - 1; i++) {
    indices.push(crest, crest + i + 1, crest + i);
    faceColors.push(shade(0xe1a777, .94 + .1 * hash(i, seed, 12)));
  }
  return { id, vertices, indices, faceColors, sortAt: { x, y: bottom + h / 2, z } };
}

type Cascade = { x: number; z: number; low: number; high: number; width: number };
const flowColors = [0x3e9894, 0x6ad0bf, 0x328f9a, 0x4dbea9, 0x97d9c5, 0x55b6b2, 0x62bdb3];

export function fallingWater({ x, z, low, high, width }: Cascade, seed: number): SurfaceArt {
  const vertices: Position[] = [], indices: number[] = [], faceColors: number[] = [];
  const columns = 25, rows = 20;
  for (let v = 0; v <= rows; v++) for (let u = 0; u <= columns; u++) {
    const line = u / columns - .5, drop = v / rows;
    const fray = Math.sin(u * 3.22 + seed);
    vertices.push({ x: x + line * width * (.93 + drop ** 4 * .19) + Math.sin(drop * 8 + u) * .055,
      y: high - (high - low) * drop + (1 - drop) ** 9 * .05 * fray,
      z: z + .10 + drop ** 4 * .58 + fray * .08 + drop * .10 });
  }
  for (let v = 0; v < rows; v++) for (let u = 0; u < columns; u++) {
    const a = v * (columns + 1) + u, b = a + columns + 1;
    indices.push(a, b, b + 1, a, b + 1, a + 1);
    const color = shade(v > rows - 3 || u % 11 === 8 ? 0xb2e3cc : flowColors[(u + seed) % flowColors.length],
      .93 + .13 * hash(u, v, seed));
    faceColors.push(color, color);
  }
  return { id: `spring-cascade-surface-${seed}`, vertices, indices, faceColors, doubleSided: true, finish: 'water',
    castShadow: false, sortAt: { x, y: (low + high) / 2, z: z + .34 } };
}
