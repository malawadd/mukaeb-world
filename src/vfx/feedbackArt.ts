import { fill, mix, ring, shards, stroke } from './art';
import type { EffectContext, Phase, Vec3 } from './model';
import { chip, clamp, clay, ember, enamel, ink, pin, salt, sand, soften, turn, upright } from './feedbackGeometry';

export const age = (ctx: EffectContext, start: number, length: number) => (ctx.frame - start) / length;
export const active = (time: number) => time >= 0 && time < 1;

function shieldShape(center: Vec3, radius: number): Vec3[] {
  const at = (x: number, y: number) => pin(center, x * radius, y * radius, .04);
  return [at(-.83, .55), at(-.47, .9), at(.49, .9), at(.84, .54), at(.56, -.42), at(0, -.94), at(-.58, -.42), at(-.83, .55)];
}

export function guard(ctx: EffectContext, start: number, end: number) {
  if (ctx.frame < start - 3 || ctx.frame > end) return;
  const strength = clamp((ctx.frame - start + 3) / 3) * clamp((end - ctx.frame) / 7);
  const anchor = ctx.anchors.shield;
  const shield = shieldShape(anchor, .72);
  fill(ctx, 'tell', shield, ink, .19 * strength);
  stroke(ctx, 'tell', shield, ink, .083, .77 * strength);
  stroke(ctx, 'tell', shield, enamel, .035, strength);
  stroke(ctx, 'tell', shieldShape(anchor, .61).slice(0, 4), salt, .025, strength * .82);
}

export function block(ctx: EffectContext, when: number) {
  const time = age(ctx, when, 15);
  if (!active(time)) return;
  const at = ctx.atFrame(when).shield;
  const rim = pin(at, 0, .02, .11 + .45 * time);
  const life = 1 - time;
  stroke(ctx, 'impact', shieldShape(rim, .51 + .38 * soften(time)), ink, .09, life);
  stroke(ctx, 'impact', shieldShape(rim, .51 + .38 * soften(time)), salt, .043, life);
  for (const side of [-1, 1]) {
    const edge = pin(rim, side * (.34 + .51 * time), .05, .18 + .39 * time);
    stroke(ctx, 'impact', [pin(edge, side * -.13, .13), edge, pin(edge, side * -.14, -.13)], ember, .063, life);
  }
  shards(ctx, 'impact', rim, time, enamel, salt, { count: 7, radius: .64, height: .24, size: .12, seed: 21 });
}

export function parry(ctx: EffectContext, when: number) {
  const time = age(ctx, when, 14);
  if (!active(time)) return;
  const { hilt, tip } = ctx.atFrame(when);
  const at = mix(hilt, tip, .6);
  const life = 1 - time;
  const turnAngle = .52 + time * .58;
  const core = upright(at, .50 + time * .54, .39 + time * .4, -1.48 + turnAngle, 1.56 + turnAngle, 9);
  stroke(ctx, 'impact', core, clay, .12, life);
  stroke(ctx, 'impact', core, salt, .043, life);
  stroke(ctx, 'impact', [pin(at, -.38 * life, -.20 * life, .06), at, pin(at, .37 + .58 * time, .50 * life, .36 * time)], ember, .084, life);
  const far = pin(at, .57 + time * 1.05, .16 + time * .56, .12 + time * .64);
  stroke(ctx, 'aftermath', [pin(far, -.24, -.10, -.10), far], salt, .039, life * .84);
}

export function guardBreak(ctx: EffectContext, when: number) {
  const time = age(ctx, when, 19);
  if (!active(time)) return;
  const anchor = ctx.atFrame(when).shield;
  const life = 1 - time;
  const split = .38 * soften(time);
  const crack = [pin(anchor, -.16, .54), pin(anchor, -.27, .15), pin(anchor, -.02, .14), pin(anchor, .10, -.20), pin(anchor, .31, -.40)];
  stroke(ctx, 'impact', crack, salt, .092, life);
  for (const side of [-1, 1]) {
    const half = shieldShape(pin(anchor, side * split, -.64 * time ** 2, .12 * time), .64);
    stroke(ctx, 'impact', side < 0 ? [half[5], half[6], half[7], half[1]] : half.slice(2, 6), clay, .083, life);
    stroke(ctx, 'impact', side < 0 ? [half[5], half[6], half[7], half[1]] : half.slice(2, 6), enamel, .037, life);
  }
  shards(ctx, 'aftermath', anchor, time, ink, enamel, { count: 10, radius: 1.02, height: .34, size: .19, seed: 35 });
}

export function dust(
  ctx: EffectContext, phase: Phase, center: Vec3, time: number,
  scale = 1, wind = 0, color = sand,
) {
  if (!active(time)) return;
  const fade = (1 - time) ** 1.37;
  const at = pin(center, 0, .034, 0);
  const count = ctx.reduced ? 3 : 7;
  for (let i = 0; i < count; i++) {
    const radians = i * 2.399;
    const radius = scale * (.10 + (.31 + i * .027) * soften(time));
    const x = Math.cos(radians) * radius + wind * time * .42;
    const z = Math.sin(radians) * radius - time * .16 * scale;
    const height = Math.sin(time * Math.PI) * scale * (.11 + i * .021);
    const point = pin(at, x, height, z);
    fill(ctx, phase, chip(point, scale * (.22 + (i % 3) * .035) * (.65 + time * .68), i * 1.73 + time * .37, 'tile'),
      i % 3 ? color : salt, fade * (i % 3 ? .46 : .67), i % 3 === 1 ? 'ground' : 'world');
  }
}

export function dodge(ctx: EffectContext, begin: number, plant: number, rolling: boolean) {
  const time = age(ctx, begin, rolling ? 21 : 13);
  const move = ctx.anchors.root;
  if (active(time)) {
    const scale = rolling ? .87 : .66;
    const fade = 1 - time;
    for (const side of [-1, 1]) {
      const source = pin(move, side * (.37 + time * .30), .08 + (rolling ? .12 : .02), -.1);
      stroke(ctx, 'travel', [pin(source, side * -.10, .02, .43 * scale), source, pin(source, side * .29, 0, -scale)],
        side > 0 ? sand : salt, .048, fade, 'ground');
    }
    if (rolling) {
      const sweep = upright(pin(move, 0, .7, -.14), .43, .67, time * 3.4, time * 3.4 + 3.6, 8);
      stroke(ctx, 'travel', sweep, salt, .027, fade * .67);
    }
  }
  const foot = ctx.atFrame(plant).footRight;
  dust(ctx, 'aftermath', [foot[0], move[1], foot[2]], age(ctx, plant, 15), rolling ? .95 : .68, -.35);
}

export function hit(ctx: EffectContext, when: number, heavy: boolean) {
  const time = age(ctx, when, heavy ? 14 : 11);
  if (!active(time)) return;
  const at = pin(ctx.atFrame(when).root, heavy ? .15 : -.14, heavy ? 1.33 : 1.44, .65);
  const size = heavy ? .78 : .48;
  const life = (1 - time) ** 1.19;
  for (let index = 0; index < (heavy ? 6 : 4); index++) {
    const a = index * 1.618 + .26;
    const x = Math.cos(a), y = Math.sin(a);
    const length = size * (.44 + .75 * soften(time)) * (index % 2 ? .73 : 1);
    const tip = pin(at, x * length, y * length, .2 * time);
    const inner = pin(at, x * length * .31, y * length * .26, -.04);
    fill(ctx, 'impact', [inner, pin(inner, y * .064, -x * .064), tip, pin(inner, -y * .064, x * .064)],
      index % 2 ? salt : heavy ? clay : ember, life);
  }
  fill(ctx, 'impact', chip(at, size * (.8 - .52 * time), .29), salt, life);
}

export function knockdown(ctx: EffectContext, contact: number, ground: number) {
  hit(ctx, contact, true);
  const time = age(ctx, ground, 20);
  if (!active(time)) return;
  const anchor = pin(ctx.atFrame(ground).root, -.19, .023, -.19);
  dust(ctx, 'impact', anchor, time, 1.39, -.46);
  const shell = turn(anchor, .47 + 1.03 * soften(time), .32 + .74 * soften(time), -.06, 3.14, 11);
  stroke(ctx, 'impact', shell, clay, .077, (1 - time) ** 2, 'ground');
  stroke(ctx, 'aftermath', shell, salt, .025, (1 - time) ** 1.4, 'ground');
}

export function frostSlow(ctx: EffectContext, first: number, duration: number) {
  const time = age(ctx, first, duration);
  if (!active(time)) return;
  const at = pin(ctx.anchors.root, 0, .021);
  const buildup = Math.min(1, .38 + time * 8);
  const fade = clamp((1 - time) * 5);
  const points = turn(at, 1.02, .86, 0, 2 * Math.PI, 6);
  stroke(ctx, 'aftermath', points, ink, .102, .82 * fade, 'ground');
  stroke(ctx, 'aftermath', points, 0xb8f2eb, .033, .94 * fade, 'ground');
  for (let i = 0; i < 7; i++) {
    const a = i * 2.399;
    const center = pin(at, Math.cos(a) * (.63 + i * .04), .15, Math.sin(a) * (.56 + i * .04));
    fill(ctx, 'aftermath', chip(center, (.24 + i % 3 * .09) * buildup, Math.cos(a) * .31, 'sliver'), i % 2 ? enamel : 0xb8f2eb, fade);
    stroke(ctx, 'aftermath', [center, pin(center, .045, .19, -.021)], salt, .017, .84 * fade);
  }
}

export function defeat(ctx: EffectContext, first: number) {
  const time = age(ctx, first, 27);
  if (!active(time)) return;
  const at = pin(ctx.atFrame(first).root, 0, .03, -.14);
  dust(ctx, 'impact', at, time, 1.15, 0, 0x9e7560);
  for (let i = 0; i < (ctx.reduced ? 3 : 8); i++) {
    const a = i * 2.399;
    const rise = .09 + (.34 + .09 * (i % 4)) * soften(time);
    const point = pin(at, Math.sin(a) * (.49 + time * .43), rise, Math.cos(a) * (.40 + time * .49));
    fill(ctx, 'aftermath', chip(point, (.21 - time * .10) * (i % 2 ? .91 : 1), a + time * .61, 'tile'),
      i % 3 ? sand : salt, (1 - time) ** 1.7);
  }
}

export function recovery(ctx: EffectContext, first: number) {
  const time = age(ctx, first, 25);
  if (!active(time)) return;
  const at = pin(ctx.anchors.root, 0, .04);
  const fade = Math.sin(Math.PI * (time * .86 + .12));
  ring(ctx, 'aftermath', at, .43 + .76 * soften(time), enamel, .033, fade * .82, 8);
  for (const side of [-1, 1]) {
    const points = turn(at, .56 + time * .23, .49 + time * .28, side * .18, side * 1.72, 10, .1 + .72 * soften(time));
    stroke(ctx, 'aftermath', points, salt, .038, fade);
    const top = points.at(-1)!;
    fill(ctx, 'aftermath', chip(top, .18 * (1 - time * .44), 0, 'sliver'), enamel, fade);
  }
}
