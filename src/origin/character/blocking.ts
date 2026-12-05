import type { Vec3 } from '../../character/animations/model';

export type Placement = { point: Vec3; yaw: number; scale: number };

export const childScale = .62;
export const childMark: Placement = { point: [2.4, 0, 1.7], yaw: 0, scale: childScale };
export const motherMark: Placement = { point: [-1.02, 0, -1.73], yaw: .24, scale: .76 };
export const babyReveal = 17.1;
export const fatherReveal = 31.3;
export const childhoodCut = 55;

export const mix = (from: number, to: number, weight: number) => from + (to - from) * weight;

export function progress(seconds: number, from: number, to: number) {
  return Math.max(0, Math.min(1, (seconds - from) / (to - from)));
}

export function ease(seconds: number, from: number, to: number) {
  const weight = progress(seconds, from, to);
  return weight * weight * (3 - 2 * weight);
}

export function vecMix(from: Vec3, to: Vec3, weight: number): Vec3 {
  return [mix(from[0], to[0], weight), mix(from[1], to[1], weight), mix(from[2], to[2], weight)];
}

export function localToWorld({ point, yaw, scale }: Placement, [x, y, z]: Vec3): Vec3 {
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  return [point[0] + scale * (x * cos + z * sin), point[1] + y * scale, point[2] + scale * (z * cos - x * sin)];
}

export function worldToLocal({ point, yaw, scale }: Placement, [x, y, z]: Vec3): Vec3 {
  const sin = Math.sin(yaw), cos = Math.cos(yaw), dx = x - point[0], dz = z - point[2];
  return [(dx * cos - dz * sin) / scale, (y - point[1]) / scale, (dx * sin + dz * cos) / scale];
}

type Footmark = { seconds: number; point: Vec3; yaw: number };

const fatherRoute: readonly Footmark[] = [
  { seconds: fatherReveal, point: [2.4, 0, 2.12], yaw: Math.PI },
  { seconds: 32.2, point: [2.4, 0, 1], yaw: Math.PI },
  { seconds: 33.05, point: [2.4, 0, .94], yaw: 3.6 },
  { seconds: 35.45, point: [2.4, 0, .94], yaw: 3.94 },
  { seconds: 36.65, point: [1.34, 0, -.03], yaw: 4.05 },
  { seconds: 37.72, point: [1.03, 0, -.53], yaw: 4.13 },
  { seconds: 38.58, point: [.90, 0, -.91], yaw: 4.46 },
  { seconds: 40, point: [.90, 0, -.91], yaw: 4.62 },
  { seconds: 43, point: [.90, 0, -.91], yaw: 4.95 },
  { seconds: 47, point: [.90, 0, -.91], yaw: 5.68 },
];

const distances = fatherRoute.map(({ point }, index) => {
  if (!index) return 0;
  const previous = fatherRoute[index - 1].point;
  return Math.hypot(point[0] - previous[0], point[2] - previous[2]);
});
const accumulated = distances.map((_, index) => distances.slice(0, index + 1).reduce((sum, distance) => sum + distance, 0));

export function fatherBlocking(seconds: number) {
  const end = fatherRoute.findIndex((mark) => mark.seconds > seconds);
  const latter = end < 0 ? fatherRoute.length - 1 : end;
  const former = Math.max(0, latter - 1);
  const a = fatherRoute[former], b = fatherRoute[latter];
  const alpha = former === latter ? 0 : progress(seconds, a.seconds, b.seconds);
  return {
    point: vecMix(a.point, b.point, alpha),
    yaw: mix(a.yaw, b.yaw, ease(alpha, 0, 1)),
    scale: .76,
    distance: mix(accumulated[former], accumulated[latter], alpha),
  };
}

export function swaddleBlocking(seconds: number, reduced: boolean) {
  const lift = ease(seconds, babyReveal, 20.45);
  const together = ease(seconds, 43.7, 47.1);
  const breath = reduced ? 0 : Math.sin(seconds * 2.4) * .014;
  return {
    point: [mix(-.67, -.54, lift) - together * .035, 1.10 + lift * .25 + breath, -.65 - together * .064] as Vec3,
    yaw: -.075 + together * .23,
    roll: -.25 + together * .15,
  };
}

export function swaddlePoint(baby: ReturnType<typeof swaddleBlocking>, [x, y, z]: Vec3): Vec3 {
  const sin = Math.sin(baby.roll), cos = Math.cos(baby.roll);
  return localToWorld({ point: baby.point, yaw: baby.yaw, scale: 1 }, [x * cos - y * sin, y * cos + x * sin, z]);
}

export function swaddleGrip(baby: ReturnType<typeof swaddleBlocking>, side: -1 | 1): Vec3 {
  return swaddlePoint(baby, [side * .235, -.23, -.035]);
}
