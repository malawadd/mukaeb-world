import { hash, shade } from '../free-roam/renderers/cubeArt';
import type { Point, Position } from '../free-roam/sim/types';
import type { SurfaceArt } from './renderers/surfaceArt';
import type { GroundHeight } from './stonework/masonry';

const warm = [0xd2a076, 0xdcb389, 0xbf8b67, 0x478479];
const slate = [0x8e9a8a, 0xb0a990, 0x877e68, 0x658878];

function normal(from: Point, to: Point) {
  const dx = to.x - from.x, dz = to.z - from.z, length = Math.hypot(dx, dz);
  return { x: dz / length, z: -dx / length };
}

function junction(before: Point, after: Point) {
  const projected = Math.max(1.5, 1 + before.x * after.x + before.z * after.z);
  return { x: (before.x + after.x) / projected, z: (before.z + after.z) / projected };
}

function pavedSegment(id: string, path: readonly Position[], i: number, ground: GroundHeight,
  width: number, palette: readonly number[], skip: number): SurfaceArt {
  const a = path[i - 1], b = path[i], dx = b.x - a.x, dz = b.z - a.z, distance = Math.hypot(dx, dz);
  const axis = normal(a, b);
  const from = i > 1 ? junction(normal(path[i - 2], a), axis) : axis;
  const to = i < path.length - 1 ? junction(axis, normal(b, path[i + 1])) : axis;
  const start = Math.min(.93, skip / distance), span = distance * (1 - start);
  const rows = Math.ceil(span / 1.39), cols = Math.ceil(width / 1.28), vertices: Position[] = [];
  const indices: number[] = [], faceColors: number[] = [];
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const cursor = vertices.length;
    const trim = col === 0 || col === cols - 1;
    const hue = trim && (i + row) % 3 === 0 ? palette[3] : palette[(row * 2 + col + i) % 3];
    const tone = shade(hue, .936 + .14 * hash(col + row, i, 72));
    for (const across of [.02, .5, .98]) for (const along of [.02, .5, .98]) {
      const t = start + (1 - start) * (row + along) / rows, offset = width * ((col + across) / cols - .5);
      const x = a.x + dx * t + (from.x + (to.x - from.x) * t) * offset;
      const z = a.z + dz * t + (from.z + (to.z - from.z) * t) * offset;
      vertices.push({ x, y: ground(x, z) + .102, z });
    }
    for (const index of [cursor, cursor + 1, cursor + 3, cursor + 4]) {
      indices.push(index, index + 1, index + 3, index + 3, index + 1, index + 4);
      faceColors.push(tone, tone);
    }
  }
  const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
  return { id: `spring-intake-${id}-paving-${i}`, vertices, indices, faceColors, ground: true, castShadow: false,
    sortAt: { x, y: ground(x, z), z } };
}

export function paveIntakeWalk(id: string, path: readonly Position[], ground: GroundHeight,
  { width = 5.94, service = false, cutIn = 0 } = {}): SurfaceArt[] {
  return path.slice(1).map((_, index) => pavedSegment(id, path, index + 1, ground, width,
    service ? slate : warm, index === 0 ? cutIn : 0));
}
