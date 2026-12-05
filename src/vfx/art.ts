import type { EffectContext, Layer, Phase, Vec3 } from './model';

export const clamp = (amount: number) => Math.max(0, Math.min(1, amount));
export const offset = ([x, y, z]: Vec3, dx = 0, dy = 0, dz = 0): Vec3 => [x + dx, y + dy, z + dz];
export const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t,
];

export function stroke(ctx: EffectContext, phase: Phase, points: readonly Vec3[], color: number, width: number, alpha = 1, layer?: Layer) {
  if (alpha > 0 && points.length > 1) ctx.emit({ phase, layer, points, color, width, alpha: clamp(alpha) });
}

export function fill(ctx: EffectContext, phase: Phase, points: readonly Vec3[], color: number, alpha = 1, layer?: Layer) {
  if (alpha > 0 && points.length > 2) ctx.emit({ phase, layer, points, color, fill: true, alpha: clamp(alpha) });
}

export function ring(ctx: EffectContext, phase: Phase, at: Vec3, radius: number, color: number, width: number, alpha = 1, segments = 16) {
  const points = Array.from({ length: segments + 1 }, (_, index) => {
    const angle = index / segments * Math.PI * 2;
    return offset(at, Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
  });
  stroke(ctx, phase, points, color, width, alpha, 'ground');
}

type ShardOptions = { count?: number; radius?: number; height?: number; size?: number; seed?: number; layer?: Layer };

export function shards(ctx: EffectContext, phase: Phase, at: Vec3, t: number, color: number, accent: number, options: ShardOptions = {}) {
  const u = clamp(t);
  const { count = 10, radius = 1, height = .6, size = .13, seed = 13, layer = 'world' } = options;
  const total = ctx.reduced ? Math.max(3, Math.floor(count * .4)) : count;
  for (let index = 0; index < total; index++) {
    const angle = index * 2.399 + seed;
    const distance = radius * (.14 + u * .86) * (.63 + (index % 4) * .12);
    const lift = Math.sin(u * Math.PI) * height * (.55 + (index % 3) * .22);
    const point = offset(at, Math.sin(angle) * distance, lift, Math.cos(angle) * distance);
    const span = size * (.68 + (index % 4) * .18) * (1 - .46 * u);
    const a = offset(point, Math.cos(angle) * span, 0, -Math.sin(angle) * span);
    const b = offset(point, Math.sin(angle) * span * .78, span * 1.7, Math.cos(angle) * span * .78);
    const c = offset(point, -Math.cos(angle) * span * .69, -.27 * span, Math.sin(angle) * span * .69);
    fill(ctx, phase, [a, b, c], index % 3 ? color : accent, (1 - u) * .88, layer);
  }
}
