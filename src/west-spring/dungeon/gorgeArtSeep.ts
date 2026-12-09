import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import type { SurfaceArt } from '../renderers/surfaceArt';
import { beam } from './orchardArtKit';
import { gorgeColors as p, gorgeGroup, tussock } from './gorgeArtKit';
import { gorgeLayout } from './gorgeLayout';

const fresh = [0x438e9c, 0x4fa6ab, 0x60b7b3, 0x69b6b1];
const depth = gorgeLayout.bounds.minY;
const streamX = (z: number) => -8.6 + Math.sin(z * .057 + .4) * 6.78 + Math.sin(z * .104) * 2.27;

export function gorgeWater(): SurfaceArt[] {
  const vertices: Position[] = [], indices: number[] = [], faceColors: number[] = [];
  for (let k = 0; k <= 24; k++) {
    const z = -64 + k * 5.30, x = streamX(z), half = 1.67 + hash(k, 3, 43) * 1.34;
    vertices.push({ x: x - half, y: depth + .033, z }, { x: x + half, y: depth + .033, z });
    if (k === 0) continue;
    const i = k * 2;
    indices.push(i - 2, i, i + 1, i - 2, i + 1, i - 1);
    faceColors.push(fresh[k % fresh.length], fresh[(k + 1) % fresh.length]);
  }
  return [{ id: 'gorge-turquoise-seep', vertices, indices, faceColors, doubleSided: true, ground: true,
    finish: 'water', castShadow: false }];
}

export function seepShore() {
  const groups = [];
  for (let i = 0; i < 22; i++) {
    const z = -56 + i * 5.29, side = i % 2 ? -1 : 1;
    const x = streamX(z) + side * (3.20 + hash(i, 8, 42) * 2.15);
    const at = { x, z, y: depth }, boxes: CubeArt[] = [];
    for (let j = 0; j < 4; j++) {
      const patch = { x: x + side * hash(i, j, 32) * 1.1, z: z + (j - 1.5) * .74, y: depth };
      boxes.push(j === 1 ? craft(patch.x, depth -.024, patch.z, .58, .36, .64, p.shale, 'stone', 'outcrop')
        : craft(patch.x, depth -.016, patch.z, .47, .19, .41, p.cap, 'stone', 'outcrop'));
      if (j % 2 === 0) boxes.push(...tussock(patch, 1.04 + hash(i, j, 104) * .78, i * 43 + j));
    }
    groups.push(gorgeGroup(`seep-shore-${i}`, at, boxes));
  }
  return groups;
}

export function seepCascade() {
  const at = { x: -34.80, z: -6.88, y: 26.15 };
  const water: CubeArt[] = [];
  const edges = [-.82, -.44, -.10, .21, .54, .81];
  for (const [i, z] of edges.entries()) {
    const tint = shade(fresh[i % fresh.length], 1.10 + i * .030);
    const top = { x: at.x + z * .11, y: at.y + z * .49, z: at.z + z };
    const mid = { x: at.x + 1.53 + z * .21, y: 13.66 + z * .83, z: at.z + z * 1.01 + .87 };
    const low = { x: at.x + 4.37 + z * .39, y: depth + .21, z: at.z + z * 1.57 + .58 };
    water.push(beam(top, mid, .37, .132, tint, 'water'), beam(mid, low, .51, .128, tint, 'water'));
  }
  water.push(craft(at.x + 4.22, depth + .046, at.z + .72, 5.61, .143, 3.69, fresh[2], 'water', 'dressed'),
    craft(at.x - .19, at.y + .37, at.z, 1.92, .193, 2.53, p.jade, 'tile', 'dressed'));
  return gorgeGroup('windward-seep-spill', { ...at, y: 15.3 }, water);
}
