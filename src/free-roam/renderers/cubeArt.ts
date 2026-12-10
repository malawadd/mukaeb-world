export type Finish = 'stone' | 'brick' | 'tile' | 'timber' | 'cloth' | 'salt' | 'water' | 'lamp';
export type Silhouette = 'dressed' | 'outcrop';

export type CubeArt = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: number;
  yaw?: number;
  finish?: Finish;
  shape?: Silhouette;
  alpha?: number;
  riseX?: number;
  riseZ?: number;
};

type Placement = { x: number; y: number; z: number; yaw: number };

export const palette = {
  sand: 0xd3a678, shale: 0x9a624c, ivory: 0xe7c58e, salt: 0xf2d4a3,
  rust: 0xb74842, timber: 0x714c39, ink: 0x23364a, teal: 0x146385,
  jade: 0x249e94, moss: 0x52824c, amber: 0xffaf3d, flame: 0xffdc83,
};

export function box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, yaw?: number): CubeArt {
  return { x, y, z, w, h, d, color, yaw };
}

export function finish(piece: CubeArt, material: Finish, shape?: Silhouette): CubeArt {
  return { ...piece, finish: material, shape };
}

const footprints = {
  dressed: [[-.40, -.5], [.40, -.5], [.5, -.40], [.5, .40], [.40, .5], [-.40, .5], [-.5, .40], [-.5, -.40]],
  outcrop: [[-.38, -.46], [.21, -.5], [.48, -.30], [.50, .24], [.28, .5], [-.25, .46], [-.5, .24], [-.46, -.24]],
} as const;

export const solidOutline = (shape?: Silhouette): readonly (readonly [number, number])[] => shape
  ? footprints[shape] : [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]];

export const topScale = (shape?: Silhouette) => shape === 'outcrop' ? .82 : 1;

export function placeBoxes(target: CubeArt[], pose: Placement, parts: readonly CubeArt[]) {
  const cos = Math.cos(pose.yaw), sin = Math.sin(pose.yaw);
  for (const piece of parts) {
    target.push({
      ...piece, x: pose.x + piece.x * cos + piece.z * sin, y: pose.y + piece.y,
      z: pose.z + piece.z * cos - piece.x * sin, yaw: pose.yaw + (piece.yaw ?? 0),
    });
  }
}

export function shade(color: number, amount: number) {
  const channel = (shift: number) => Math.min(255, Math.round(((color >> shift) & 255) * amount));
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

export function hash(x: number, z: number, salt = 0) {
  let value = Math.imul(x ^ salt, 374761393) + Math.imul(z ^ salt, 668265263);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}
