import { clamp, fill, mix, offset, stroke } from './art';
import type { EffectContext, Phase, Vec3 } from './model';
import type { MagicPalette } from './magicArt';

export const out = (t: number) => 1 - (1 - clamp(t)) ** 3;
export const bearing = (a: number): Vec3 => [Math.cos(a), 0, Math.sin(a)];

// Crossing the two facets keeps the flare visible even when seen edge-on.
export function glint(ctx: EffectContext, phase: Phase, at: Vec3, span: number, color: number, alpha: number) {
  if (span < .008 || alpha < .01) return;
  for (const axis of [0, Math.PI / 2]) {
    const pts = Array.from({ length: 8 }, (_, i) => {
      const a = i * Math.PI / 4, r = span * (i % 2 ? .24 : 1);
      const x = Math.cos(a) * r * .8;
      return offset(at, Math.cos(axis) * x, Math.sin(a) * r, Math.sin(axis) * x);
    });
    fill(ctx, phase, pts, color, alpha);
  }
}

// The base and terminal points stay on the authored curve at every sample.
export function streamer(ctx: EffectContext, phase: Phase, path: (t: number) => Vec3, width: Vec3,
  color: number, alpha: number, steps = 9) {
  const upper: Vec3[] = [], lower: Vec3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, point = path(t);
    const r = Math.sin(Math.PI * t ** .56) ** .78;
    upper.push(offset(point, width[0] * r, width[1] * r, width[2] * r));
    if (i > 0 && i < steps) lower.unshift(offset(point, -width[0] * r, -width[1] * r, -width[2] * r));
  }
  fill(ctx, phase, [...upper, ...lower], color, alpha);
}

export function flare(ctx: EffectContext, phase: Phase, at: Vec3, t: number, size: number, palette: MagicPalette) {
  if (t >= 1 || t < 0) return;
  const fade = (1 - t) ** 1.4;
  const n = ctx.reduced ? 4 : 9;
  for (let i = 0; i < n; i++) {
    const a = 2.4 * i + .35;
    const r = (.47 + (i * 7 % 5) * .173) * size * (.47 + .62 * out(t));
    const v: Vec3 = [Math.sin(a) * r, (.88 * Math.cos(i * 4.4) + .14) * r, Math.cos(a) * r];
    const p = offset(at, ...v);
    const heel = mix(at, p, t * .87);
    const mid = mix(heel, p, .24), width = .116 * size * fade;
    fill(ctx, phase, [heel, offset(mid, width * Math.cos(a), width, -width * Math.sin(a)), p,
      offset(mid, -width * Math.cos(a), -width, width * Math.sin(a))], palette[1], .91 * fade);
    if (!ctx.reduced) stroke(ctx, phase, [heel, mix(heel, p, .79)], palette[2], .046 * fade, .96 * fade);
  }
  glint(ctx, phase, at, size * .63 * fade, palette[2], fade);
}
