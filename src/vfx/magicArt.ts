import type { SpellId } from '../free-roam/sim/spells/types';
import { clamp, fill, mix, offset, ring, stroke } from './art';
import { flare, glint, out } from './spellShapes';
import type { EffectContext, Phase, Vec3 } from './model';

export type MagicPalette = readonly [shade: number, color: number, light: number];

export const spellPalette: Record<SpellId, MagicPalette> = {
  'ember-bolt': [0x9f2031, 0xff5d14, 0xfff3a3],
  'frost-shard': [0x244ea8, 0x39d7ff, 0xecffff],
  'clay-orb': [0x78392f, 0xd5713f, 0xffd691],
  'ridge-lightning': [0x5233a8, 0xac89ff, 0xfffbdf],
  'fault-ring': [0x602e2c, 0xc56236, 0xffca50],
  'sunthread-beam': [0xb74b17, 0xffb929, 0xfffbd4],
};

export const enamel: MagicPalette = [0x164e51, 0x49b6ac, 0xd7ffdb];
export const tau = Math.PI * 2;

export function progress(frame: number, start: number, end: number) {
  return clamp((frame - start) / Math.max(end - start, 1));
}

export function forwardBetween(from: Vec3, toward: Vec3): Vec3 {
  const x = toward[0] - from[0];
  const z = toward[2] - from[2];
  const length = Math.hypot(x, z);
  return length > .001 ? [x / length, 0, z / length] : [0, 0, 1];
}

export function local(at: Vec3, forward: Vec3, side: number, height: number, depth = 0): Vec3 {
  return offset(at, side * forward[2] + depth * forward[0], height, -side * forward[0] + depth * forward[2]);
}

export function onFloor(at: Vec3, y = .03): Vec3 {
  return [at[0], y, at[2]];
}

export function facetedCore(ctx: EffectContext, phase: Phase, at: Vec3, direction: Vec3, radius: number, length: number,
  palette: MagicPalette, alpha: number) {
  const [shade, color, light] = palette;
  const tip = local(at, direction, 0, 0, length);
  const tail = local(at, direction, 0, 0, -length * .62);
  const left = local(at, direction, -radius, 0);
  const top = offset(at, 0, radius * .9);
  const right = local(at, direction, radius, 0);
  const underside = offset(at, 0, -radius * .67);
  fill(ctx, phase, [left, underside, right, tip], shade, alpha);
  fill(ctx, phase, [left, tail, top, tip], color, alpha);
  fill(ctx, phase, [top, tail, right, tip], light, alpha);
  stroke(ctx, phase, [left, tip, top], light, .04, alpha * .9);
}

export function orbitingTiles(ctx: EffectContext, phase: Phase, at: Vec3, t: number, radius: number, palette: MagicPalette,
  size = .12, alpha = 1) {
  const count = ctx.reduced ? 4 : 8;
  for (let index = 0; index < count; index++) {
    const angle = tau * index / count + t * (ctx.reduced ? .36 : 2.7);
    const drift = size * (1 + (index % 3) * .16);
    const item = offset(at, Math.cos(angle) * radius, Math.sin(angle * 2 + .5) * radius * .28, Math.sin(angle) * radius);
    facetedCore(ctx, phase, item, [Math.sin(angle), 0, -Math.cos(angle)], drift * .63, drift, palette, alpha);
  }
}

export function sparkBurst(ctx: EffectContext, phase: Phase, at: Vec3, t: number, palette: MagicPalette,
  size = 1, count = 12, horizontal = false) {
  if (t < 0 || t >= 1) return;
  const fade = (1 - t) ** 1.18;
  const total = ctx.reduced ? Math.ceil(count / 2) : count;
  for (let index = 0; index < total; index++) {
    const angle = tau * index / total + ((index * 13) % 11) * .035;
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    const speed = .91 + index % 4 * .107;
    const age = clamp(t * speed);
    const distance = (.12 + out(age) * (.44 + (index % 4) * .18)) * size;
    const height = (horizontal ? .054 : .118) + 4 * age * (1 - age) * (.18 + (index % 4) * .174);
    const point = offset(at, dx * distance, height * size, dz * distance);
    const chip = Math.max(.04, size * (.166 - t * .103));
    if (!ctx.reduced && index % 2 === 0) {
      const tail = mix(at, point, .54 + age * .44);
      stroke(ctx, phase, [tail, point], palette[1], chip * .53, fade * .79);
      if (index % 4 === 0) glint(ctx, phase, point, chip * 1.42, palette[2], fade);
    }
    facetedCore(ctx, phase, point, [dx, 0, dz], chip * .55, chip * (1.1 + index % 3 * .3), palette, fade);
  }
}

export function gathering(ctx: EffectContext, at: Vec3, t: number, palette: MagicPalette, strength = 1) {
  const alpha = (.41 + t * .53) * strength;
  const radius = .51 * (1 - t) + .243;
  const amount = ctx.reduced ? 2 : 3;
  for (let i = 0; i < amount; i++) {
    const arc = Array.from({ length: 10 }, (_, j) => {
      const u = j / 9;
      const a = i * tau / amount + (ctx.reduced ? .4 : 4.4) * t + u * 1.49;
      const r = radius * (1.21 - u * .44);
      return offset(at, r * Math.cos(a), r * Math.sin(a + i * .8) * .82, r * Math.sin(a));
    });
    stroke(ctx, 'cast', arc, palette[0], .102, alpha * .68);
    stroke(ctx, 'cast', arc, palette[1], .067, alpha);
    stroke(ctx, 'cast', arc.slice(5), palette[2], .039, alpha);
    glint(ctx, 'cast', arc[9], .119, palette[2], alpha);
  }
  const size = .119 + t ** 2 * .224;
  facetedCore(ctx, 'cast', at, [0, 0, 1], size, size, palette, alpha);
  if (t > .52) glint(ctx, 'cast', at, size * 1.56, palette[2], alpha * out((t - .52) * 2));
}

export function muzzle(ctx: EffectContext, at: Vec3, toward: Vec3, t: number, palette: MagicPalette) {
  if (t < 0 || t >= 1) return;
  const forward = forwardBetween(at, toward);
  flare(ctx, 'cast', at, t * 1.21, .808, palette);
  const fade = (1 - t) * .87;
  const scale = .12 + t * .35;
  fill(ctx, 'cast', [local(at, forward, -scale, 0), offset(at, 0, scale * 1.4),
    local(at, forward, scale, 0), offset(at, 0, -scale * .54)], palette[1], fade);
  stroke(ctx, 'cast', [local(at, forward, -scale, -.02), offset(at, 0, scale * 1.4),
    local(at, forward, scale, -.02)], palette[2], .08, fade);
}

export function receiverGlyph(ctx: EffectContext, at: Vec3, t: number, palette: MagicPalette) {
  if (t < 0 || t >= 1) return;
  const ground = onFloor(at, .08);
  const alpha = 1 - t;
  glint(ctx, 'impact', offset(at, 0, .48), .42 * (1 - t), enamel[2], alpha);
  ring(ctx, 'impact', ground, .46 + t * .34, enamel[1], .065, alpha, 4);
  ring(ctx, 'impact', ground, .29 + t * .28, palette[2], .042, alpha, 4);
  for (const sign of [-1, 1]) {
    const x = sign * (.18 + .16 * t);
    stroke(ctx, 'impact', [offset(at, x, 0), offset(at, x, .38), offset(at, 0, .64 + t * .25)],
      enamel[2], .07, alpha);
  }
  orbitingTiles(ctx, 'aftermath', offset(at, 0, .18 + t * .35), t, .35 + t * .19, enamel, .085, alpha * .75);
}

export function wallContact(ctx: EffectContext, at: Vec3, direction: Vec3, t: number, palette: MagicPalette) {
  if (t < 0 || t >= 1) return;
  const fade = (1 - t) ** 1.45;
  const count = ctx.reduced ? 5 : 9;
  for (let index = 0; index < count; index++) {
    const theta = tau * index / count;
    const length = (.19 + t * (.52 + (index % 3) * .25));
    const inner = local(at, direction, Math.cos(theta) * .12, Math.sin(theta) * .12, -.03);
    const elbow = local(at, direction, Math.cos(theta + .11) * length * .61, Math.sin(theta + .11) * length * .61, -.045);
    const end = local(at, direction, Math.cos(theta) * length, Math.sin(theta) * length, -.05 - t * .17);
    stroke(ctx, 'impact', [inner, elbow, end], palette[index % 2 ? 1 : 2], .055, fade);
  }
}

export function dissipate(ctx: EffectContext, at: Vec3, direction: Vec3, t: number, palette: MagicPalette) {
  if (t < 0 || t >= 1) return;
  const fade = (1 - t) ** 1.48 * .84;
  for (let index = 0; index < (ctx.reduced ? 3 : 6); index++) {
    const drift = index - 2.5;
    const point = local(at, direction, drift * t * .174, (.35 + Math.sin(index * 1.8) * .43) * t, -.143 * index + out(t) * .68);
    if (!ctx.reduced) stroke(ctx, 'aftermath', [local(point, direction, 0, -.069, -.21 * fade), point], palette[1], .049, fade);
    facetedCore(ctx, 'aftermath', point, direction, .073, .18, palette, fade);
  }
}
