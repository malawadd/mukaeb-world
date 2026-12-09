import type { Position } from '../../free-roam/sim/types';

export type SurfaceArt = {
  id: string;
  vertices: readonly Position[];
  indices: readonly number[];
  faceColors: readonly number[];
  finish?: 'water';
  doubleSided?: boolean;
  castShadow?: boolean;
  ground?: boolean;
  sortAt?: Position;
};

export type GroundShade = {
  x: number;
  z: number;
  rx: number;
  rz: number;
  opacity: number;
  yaw?: number;
  height?: number;
  tint?: number;
};

type Face = {
  corners: readonly [Position, Position, Position];
  normal: Position;
  color: number;
};

export const springSun = { x: -40, y: 64, z: 45 };
const unit = Math.hypot(springSun.x, springSun.y, springSun.z);
const sunDirection = { x: springSun.x / unit, y: springSun.y / unit, z: springSun.z / unit };

export function diffuseSolar(normal: Position) {
  return normal.x * sunDirection.x + normal.y * sunDirection.y + normal.z * sunDirection.z;
}

export function surfaceFaces(surface: SurfaceArt): Face[] {
  const result: Face[] = [];
  const { indices, vertices, faceColors } = surface;
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const a = vertices[indices[i]], b = vertices[indices[i + 1]], c = vertices[indices[i + 2]];
    if (!a || !b || !c) continue;
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
    const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    if (!Number.isFinite(length) || length < 1e-7) continue;
    result.push({ corners: [a, b, c], normal: { x: nx / length, y: ny / length, z: nz / length },
      color: faceColors[i / 3] ?? 0xad9a77 });
  }
  return result;
}
