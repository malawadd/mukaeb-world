import { fill, mix, offset, ring, stroke } from './art';
import { facetedCore, forwardBetween, local, spellPalette, tau } from './magicArt';
import type { EffectContext, Vec3 } from './model';
import { bearing, flare, glint, out } from './spellShapes';

export function lightningArc(ctx: EffectContext, from: Vec3, target: Vec3, t: number) {
  const palette = spellPalette['ridge-lightning'];
  const dir = forwardBetween(from, target);
  // The major bends are sustained. Only the fractures between them change course.
  const beat = ctx.reduced ? 0 : Math.floor(t * 4);
  const path: Vec3[] = [from];
  for (let i = 1; i < 17; i++) {
    const u = (i + .34 * Math.sin(i * 4.716)) / 17;
    const center = mix(from, target, u);
    const jog = Math.sin(beat * 3.11 + i * 1.71);
    const weight = (ctx.reduced ? .53 : 1) * Math.sin(Math.PI * u) ** .42;
    const x = (.362 * Math.sin(i * 3.53) + .17 * jog) * weight;
    const y = (.32 * Math.cos(i * 2.55) + .16 * jog + .14) * weight;
    path.push(local(center, dir, x, y, .065 * jog));
  }
  path.push(target);
  const alpha = 1 - t ** 1.46;
  const width = .12 + .28 * alpha;
  stroke(ctx, 'travel', path, palette[0], width * 1.44, alpha * .46);
  stroke(ctx, 'travel', path, palette[1], width * .82, alpha * .94);
  for (const i of (ctx.reduced ? [5, 11] : [2, 4, 7, 9, 13, 15])) {
    const origin = path[i];
    const sign = i % 3 === 1 ? -1 : 1;
    const dx = sign * (.64 + (i % 3) * .224);
    const dy = (i % 2 ? .92 : -.63) + .08 * Math.cos(i + beat);
    const joint = local(origin, dir, dx * .446, dy * .45, .18);
    const fork = local(origin, dir, dx * .54, dy * .39, .417);
    const tip = local(origin, dir, dx, dy, .63);
    stroke(ctx, 'travel', [origin, joint, fork, tip], palette[1], width * .297, alpha);
    stroke(ctx, 'travel', [origin, joint, fork, tip], palette[2], width * .126, alpha);
    if (!ctx.reduced) {
      stroke(ctx, 'travel', [joint, local(joint, dir, .14 * sign, dy * .61, -.075)], 0xeeebff, .048, alpha);
      glint(ctx, 'travel', origin, .19 * alpha, 0xffefab, alpha);
    }
  }
  stroke(ctx, 'travel', path, 0xffda78, width * .475, alpha);
  stroke(ctx, 'travel', path, palette[2], width * .263, alpha);
  if (ctx.variant.id === 'target') flare(ctx, 'impact', target, t * 1.73, 1.52, palette);
}

export function risingFault(ctx: EffectContext, at: Vec3, radius: number, t: number) {
  const palette = spellPalette['fault-ring'];
  const count = ctx.reduced ? 8 : 13;
  const surge = out(t * 2.23);
  ring(ctx, 'impact', at, radius * (.09 + .89 * surge), palette[1], .265 * (1 - t), (1 - t) * .44, 24);
  ring(ctx, 'impact', at, radius * (.09 + .89 * surge), palette[2], .084, (1 - t) * .87, 24);
  for (let i = 0; i < count; i++) {
    const direction = bearing(tau * i / count);
    const age = Math.max(0, t - .033 * (i % 3));
    const rise = (.18 + .82 * out(age * 5.5)) * Math.min(1, (1 - t) * 2.31);
    const p = local(at, direction, 0, 0, (radius - .61 - (i % 3) * .197) * (.58 + .42 * surge));
    const width = .25 + (i % 3) * .065;
    const left = local(p, direction, -width, .02), right = local(p, direction, width, .02, -.14);
    const crest = local(p, direction, -.089, rise * (.72 + (i % 3) * .27), .206);
    const brow = local(crest, direction, .219, -.132 * rise, -.11);
    const front = local(p, direction, -.04, .024, -.296);
    const top = local(crest, direction, -.12, -.182 * rise, -.251);
    const fade = 1 - t ** 2.8;
    const crack = [p, local(at, direction, .23, .022, radius * .47),
      local(at, direction, -.068, .022, radius * .362), local(at, direction, .072, .022, radius * .18)];
    stroke(ctx, 'aftermath', crack, palette[0], .118, fade, 'ground');
    stroke(ctx, 'impact', crack, 0xffaa2f, .051, (1 - t) * .96, 'ground');
    fill(ctx, 'impact', [left, crest, top, front], palette[1], fade);
    fill(ctx, 'impact', [front, top, brow, right], palette[0], fade);
    fill(ctx, 'impact', [crest, top, brow], 0xffab59, fade);
    stroke(ctx, 'impact', [left, crest, brow], palette[2], .052, fade);
    if (!ctx.reduced) {
      const chip = local(crest, direction, .15, .51 * Math.sin(Math.PI * t), .37 * surge);
      facetedCore(ctx, 'impact', chip, direction, .153, .186, palette, (1 - t) * .87);
    }
  }
}

export function ribbon(ctx: EffectContext, start: Vec3, end: Vec3, pulse: number, alpha: number) {
  const dir = forwardBetween(start, end);
  const palette = spellPalette['sunthread-beam'];
  const [shade, color, light] = palette;
  const edge = .226 + (1 - pulse) * .14;
  stroke(ctx, 'travel', [start, end], shade, edge * 1.48, alpha * .58);
  stroke(ctx, 'travel', [start, end], color, edge, alpha);
  for (const sign of [-1, 1]) {
    const curve = Array.from({ length: 31 }, (_, i) => {
      const u = i / 30;
      const a = tau * (u * 2.39 - (ctx.reduced ? 0 : pulse));
      const r = sign * (.122 + .227 * Math.sin(u * Math.PI));
      return local(mix(start, end, u), dir, r * Math.cos(a), r * Math.sin(a));
    });
    stroke(ctx, 'travel', curve, 0xf28717, .093, alpha * .84);
    stroke(ctx, 'travel', curve, 0xffee84, .049, alpha);
    if (!ctx.reduced) glint(ctx, 'travel', curve[(Math.floor(30 * pulse) + (sign > 0 ? 13 : 0)) % 30], .16, light, alpha);
  }
  stroke(ctx, 'travel', [start, end], light, .113, alpha);
  const needle = mix(start, end, pulse);
  facetedCore(ctx, 'travel', needle, dir, .231, .538, palette, alpha);
  glint(ctx, 'travel', needle, .372, light, alpha);
  if (ctx.variant.id === 'target') flare(ctx, 'impact', end, pulse * 1.65, .906, palette);
}
