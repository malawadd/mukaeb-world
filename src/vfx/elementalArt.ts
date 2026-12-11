import { clamp, fill, mix, offset, ring, stroke } from './art';
import { facetedCore, forwardBetween, local, onFloor, sparkBurst, spellPalette, tau } from './magicArt';
import type { EffectContext, Vec3 } from './model';
import { bearing, flare, glint, out, streamer } from './spellShapes';

export function drawEmber(ctx: EffectContext, from: Vec3, toward: Vec3, t: number) {
  const palette = spellPalette['ember-bolt'];
  const p = mix(from, toward, t);
  const dir = forwardBetween(from, toward);
  const age = ctx.reduced ? 0 : ctx.frame * .68;
  const length = .32 + (ctx.reduced ? 1.08 : 2.07) * out(t * 1.48);
  const tip = local(p, dir, 0, .025, .35);
  // Swept outer licks split away from the hotter, tighter centre.
  for (let i = 0; i < (ctx.reduced ? 3 : 5); i++) {
    const side = i === 0 ? 0 : (i % 2 ? -1 : 1);
    const back = [1, .82, .76, .58, .65][i] * length;
    const lick = (u: number) => {
      const curl = Math.sin(8 * u - age + i * 2.1);
      const dy = u * (.17 + curl * .173 + Math.sin(i * 4) * .32);
      return local(tip, dir, u * (.19 * Math.cos(u * 6 - age + i) + side * .39), dy, -back * u);
    };
    const width = i === 0 ? .305 : .174;
    streamer(ctx, 'travel', lick, [dir[2] * width, .037, -dir[0] * width], i ? 0xff571c : 0xaf212f, i ? .8 : .97);
    streamer(ctx, 'travel', lick, [0, width, 0], i ? 0xff9213 : 0xff4e0b, .96);
    if (i < 3) streamer(ctx, 'travel', u => lick(u * .88), [0, width * .47, 0], 0xffdc42, .97);
  }
  const radius = .294 + .017 * Math.sin(age);
  stroke(ctx, 'travel', [local(p, dir, 0, .02, -.42), p], 0xff8308, radius * 2.12, .94);
  stroke(ctx, 'travel', [local(p, dir, 0, .015, -.27), p], 0xffdb3c, radius * 1.6);
  stroke(ctx, 'travel', [p, local(p, dir, 0, 0, .075)], 0xfffee1, radius * 1.08);
  if (ctx.reduced) return;
  for (let i = 0; i < 9; i++) {
    const u = (i * .382 + ctx.frame * .157) % 1;
    const mote = local(p, dir, Math.sin(i * 2.37) * (.28 + .31 * u),
      .04 + u * (.6 * Math.cos(i * 1.67) + .16), -length * u);
    const tail = local(mote, dir, .02, .045, -.16 * (1 - u));
    stroke(ctx, 'travel', [tail, mote], i % 2 ? 0xff6a19 : 0xffca26, .09 * (1 - u) + .017, 1 - u);
  }
}

export function drawFrost(ctx: EffectContext, from: Vec3, toward: Vec3, t: number) {
  const palette = spellPalette['frost-shard'];
  const p = mix(from, toward, t);
  const dir = forwardBetween(from, toward);
  const tail = local(p, dir, 0, 0, -.51);
  const tip = local(p, dir, 0, 0, .729);
  const spin = ctx.reduced ? .43 : t * Math.PI * 1.12;
  const radius = .278;
  for (const sign of [-1, 1]) {
    const back = local(tail, dir, .33 * sign, -.02, -1.57 * out(t * 1.56));
    const ridge = local(tail, dir, .38 * sign, .014, .49);
    fill(ctx, 'travel', [back, ridge, tip], 0x208afd, .29);
    stroke(ctx, 'travel', [back, ridge, tip], 0xacfbff, .037, .91);
  }
  const edge = (i: number) => local(p, dir, radius * Math.cos(i * tau / 5 + spin),
    radius * Math.sin(i * tau / 5 + spin), -.11);
  for (let i = 0; i < 5; i++) {
    const a = edge(i), b = edge(i + 1);
    fill(ctx, 'travel', [a, tail, b], i % 2 ? 0x4375ee : palette[0], .92);
    fill(ctx, 'travel', [a, tip, b], [0x41ddff, 0xb0faff, 0x366bdc, 0x4fd8ff, 0xb9fdff][i], .91);
    stroke(ctx, 'travel', [tail, a, tip], i % 2 ? palette[2] : 0x098ed4, .032, .9);
  }
  for (let i = 0; i < (ctx.reduced ? 2 : 5); i++) {
    const a = i * 2.4 + spin, r = .334 + .046 * i;
    const point = local(tail, dir, r * Math.cos(a), r * Math.sin(a), .17 - .23 * i);
    facetedCore(ctx, 'travel', point, dir, .087, .287, palette, 1 - i * .115);
    if (!ctx.reduced && i % 2 === 0) glint(ctx, 'travel', point, .127, 0xf3ffff, .88);
  }
}

export function emberBloom(ctx: EffectContext, at: Vec3, t: number) {
  const palette = spellPalette['ember-bolt'];
  const dir = forwardBetween(ctx.origin, at);
  const fade = (1 - t) ** 1.48;
  const rise = (.25 + .87 * out(t * 2)) * (1 - t ** 2);
  ring(ctx, 'impact', onFloor(at), out(t * 1.92) * 1.16 + .15, 0xff721d, .122 * fade, fade * .8, 19);
  for (let i = 0; i < (ctx.reduced ? 3 : 7); i++) {
    const a = i * 2.4;
    const base = offset(at, .55 * rise * Math.cos(a), -.19, .52 * rise * Math.sin(a));
    const path = (u: number) => local(base, dir, u * (.255 * Math.sin(a) + .139 * Math.sin(u * 7 - t * 10 + i)),
      u * rise * (.68 + .307 * (i % 3)), .33 * u * Math.cos(a));
    const r = .266 * rise;
    streamer(ctx, 'impact', path, [dir[2] * r, 0, -dir[0] * r], 0xff530b, fade);
    streamer(ctx, 'impact', u => path(u * .72), [dir[0] * r, 0, dir[2] * r], 0xffca1f, fade);
    if (t > .21) {
      const ash = offset(base, .226 * Math.cos(a), .44 + t * (.71 + (i % 3) * .31), 0);
      stroke(ctx, 'aftermath', [offset(ash, -.021, -.092), ash], 0xff9526, .077, fade);
    }
  }
  flare(ctx, 'impact', at, t * 2.95, 1.45, palette);
  sparkBurst(ctx, 'impact', at, t, palette, 1.21, 8);
}

export function frostSplinter(ctx: EffectContext, at: Vec3, t: number) {
  const palette = spellPalette['frost-shard'];
  const ground = onFloor(at);
  const count = ctx.reduced ? 5 : 9;
  for (let i = 0; i < count; i++) {
    const dir = bearing(tau * i / count);
    const lift = out((t - (i % 3) * .033) * 4.5 + .12) * (1 - clamp((t - .57) * 2.2) ** 2);
    const base = local(ground, dir, 0, .01, .37 + .45 * out(t * 2) + (i % 2) * .13);
    const peak = local(base, dir, .06, lift * (.62 + (i % 3) * .39), .42 * lift);
    const ridge = local(base, dir, -.02, lift * .215, -.125);
    const alpha = 1 - t ** 2;
    const left = local(base, dir, -.184, 0), right = local(base, dir, .18, 0);
    fill(ctx, 'impact', [left, peak, ridge, base], i % 2 ? palette[0] : 0x457ce1, alpha);
    fill(ctx, 'impact', [ridge, peak, right, base], palette[1], alpha);
    stroke(ctx, 'impact', [ridge, peak, right], palette[2], .035, alpha);
    if (!ctx.reduced && i % 2 && t > .23) glint(ctx, 'aftermath', peak, .14 * alpha, palette[2], alpha);
  }
  flare(ctx, 'impact', at, t * 2.6, 1.2, palette);
  sparkBurst(ctx, 'impact', at, t, palette, 1.14, 9);
}
