import { fill, ring, stroke } from './art';
import { active, age, dust } from './feedbackArt';
import { chip, clamp, clay, enamel, pin, salt, sand, soften, turn } from './feedbackGeometry';
import { facetedCore, tau } from './magicArt';
import { glint, out, streamer } from './spellShapes';
import type { EffectContext, Vec3 } from './model';

function onFloor([x, , z]: Vec3): Vec3 {
  return [x, .036, z];
}

function grit(ctx: EffectContext, at: Vec3, t: number, size: number, drift: number) {
  if (!active(t)) return;
  const count = ctx.reduced ? 3 : 7;
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + .72, dx = Math.sin(a), dz = Math.cos(a);
    const u = clamp(t * (1 + .18 * (i % 3)));
    const r = (.18 + .64 * out(u)) * size;
    const high = (i % 3 + 1) * .122 * size * 4 * u * (1 - u);
    const p = pin(at, dx * r + drift * u, high, dz * r - .17 * u);
    const w = size * (.069 + .025 * (i % 3)) * (1 - .61 * u);
    facetedCore(ctx, 'impact', p, [dx, 0, dz], w, w * 1.25, [clay, 0xf19b41, 0xffdc8e], 1 - u ** 2);
  }
}

export function steps(ctx: EffectContext, first: number, second: number, braking: boolean) {
  const a = ctx.atFrame(first), b = ctx.atFrame(second);
  dust(ctx, 'impact', onFloor(a.footLeft), age(ctx, first, braking ? 19 : 13), braking ? 1.17 : .61, braking ? -.55 : -.10);
  dust(ctx, 'impact', onFloor(b.footRight), age(ctx, second, 11), .51);
  grit(ctx, onFloor(a.footLeft), age(ctx, first, braking ? 19 : 13), braking ? 1.03 : .61, braking ? -.43 : -.11);
  grit(ctx, onFloor(b.footRight), age(ctx, second, 11), .55, .11);
  if (!braking) return;
  const time = age(ctx, first, 20);
  if (!active(time)) return;
  const center = onFloor(a.footLeft);
  const drift = .25 + time * .68;
  for (let i = 0; i < 3; i++) {
    const start = pin(center, .13 * (i - 1), .009, .14);
    stroke(ctx, 'aftermath', [start, pin(start, .045, 0, -drift * (1 - i * .16))], i % 2 ? sand : clay,
      i === 1 ? .045 : .025, (1 - time) * .75, 'ground');
  }
}

export function launch(ctx: EffectContext, brace: number, depart: number) {
  const pose = ctx.atFrame(depart);
  const at = onFloor(pose.root);
  const anticipation = age(ctx, brace, depart - brace);
  if (active(anticipation)) {
    const radius = .38 + .18 * (1 - anticipation);
    stroke(ctx, 'tell', turn(at, radius, radius * .8, -.43, 2.82, 12), sand, .046, .53 + .22 * anticipation, 'ground');
  }
  const time = age(ctx, depart, 18);
  if (!active(time)) return;
  dust(ctx, 'impact', onFloor(pose.footLeft), time, .76, -.41);
  dust(ctx, 'impact', onFloor(pose.footRight), time, .8, .41);
  grit(ctx, at, time, 1.25, 0);
  const fade = (1 - time) ** 1.52;
  for (const side of [-1, 1]) {
    const base = pin(at, side * (.41 + .31 * time), 0, -.25 - .19 * time);
    streamer(ctx, 'travel', u => pin(base, side * (.32 * u + .12 * Math.sin(u * Math.PI)),
      u * (.49 + .96 * out(time)), -.25 * u), [.08, 0, .061], 0xffc26b, fade);
    stroke(ctx, 'travel', [base, pin(base, side * .12, .15 + .58 * soften(time), -.10),
      pin(base, side * .2, .37 + .73 * soften(time), -.17)], salt, .049, fade);
  }
}

export function land(ctx: EffectContext, when: number, second: number, heavy: boolean) {
  const contact = ctx.atFrame(when);
  const at = onFloor(contact.root);
  if (!heavy) {
    grit(ctx, onFloor(contact.footLeft), age(ctx, when, 14), .73, -.12);
    dust(ctx, 'impact', onFloor(contact.footLeft), age(ctx, when, 14), .6, -.16);
    dust(ctx, 'aftermath', onFloor(ctx.atFrame(second).footRight), age(ctx, second, 14), .6, .16);
    return;
  }
  const time = age(ctx, when, 21);
  if (!active(time)) return;
  const radius = .27 + 1.09 * soften(time);
  const fade = (1 - time) ** 1.31;
  dust(ctx, 'impact', at, time, 1.48);
  grit(ctx, at, time, 1.54, 0);
  for (let i = 0; i < (ctx.reduced ? 3 : 6); i++) {
    const a = i * tau / 6 + .15;
    const x = Math.sin(a), z = Math.cos(a);
    const heel = pin(at, x * radius * .74, 0, z * radius * .74);
    const tip = pin(at, x * radius * 1.31, .071 + .16 * fade, z * radius * 1.31);
    fill(ctx, 'aftermath', [heel, pin(heel, z * .142, .076, -x * .142), tip], 0xffb84a, .85 * fade);
    stroke(ctx, 'aftermath', [heel, tip], salt, .035, fade);
  }
  ring(ctx, 'impact', at, radius, clay, .075, fade, 10);
  ring(ctx, 'impact', at, radius * .98, salt, .025, fade, 10);
  stroke(ctx, 'aftermath', turn(at, radius * 1.19, radius * .68, 2.77, 4.85, 7, .012), sand, .038, fade, 'ground');
}

export function flightWash(ctx: EffectContext, winged: boolean) {
  const at = ctx.anchors.root;
  const time = clampFlight(ctx.frame / (winged ? 26 : 34));
  const phase = ctx.frame * (winged ? .12 : .079);
  const wake = ctx.reduced ? 1 : 3;
  for (const side of [-1, 1]) for (let index = 0; index < wake; index++) {
    const track = Array.from({ length: 11 }, (_, step) => {
      const lag = step / 10;
      const width = (winged ? .88 : .53) + index * .14 + lag * (.32 + index * .1);
      const uplift = Math.sin(lag * 5.8 + phase + index) * .15 * lag * Number(!ctx.reduced);
      return pin(at, side * width, (winged ? .61 : 1.03) + uplift - lag * .25, -.30 - lag * (winged ? 1.65 : 2.23));
    });
    if (index === 0) {
      streamer(ctx, 'travel', u => track[Math.round(u * 10)], [.112 * side, .046, 0],
        winged ? 0x46d5d2 : 0x58cdff, time * .71, 10);
      const f = ctx.reduced ? .48 : ((phase * .72 + .17 * side + 1) % 1);
      const lead = track[Math.round(f * 10)];
      glint(ctx, 'travel', lead, .098, 0xdefffb, time * Math.sin(Math.PI * f));
    }
    stroke(ctx, 'travel', track, index % 2 ? enamel : salt, index === 0 ? .048 : .032, time * (.83 - index * .17));
  }
  const floor = onFloor(at);
  stroke(ctx, 'aftermath', turn(floor, .52 + .41 * time, .28 + .28 * time, 3.36, 5.81, 10),
    sand, .043, time * .56, 'ground');
}

function clampFlight(time: number) {
  return Math.max(0, Math.min(time * 4 + .4, (1 - time) * 4, 1));
}

function splash(ctx: EffectContext, anchor: Vec3, time: number, size: number) {
  if (!active(time)) return;
  const fade = 1 - time ** 1.48;
  const radius = size * (.23 + 1.1 * soften(time));
  const foam = 0xe2fffc;
  fill(ctx, 'aftermath', turn(anchor, radius, radius), 0x00aab6, .29 * fade, 'ground');
  ring(ctx, 'aftermath', anchor, radius, 0x006798, .088, .77 * fade, 18);
  ring(ctx, 'aftermath', anchor, radius, 0x6dfff9, .046, fade, 18);
  for (const angle of [.25, 3.26]) {
    const r = radius * (.56 + .18 * time);
    stroke(ctx, 'aftermath', turn(anchor, r, .84 * r, angle + time, angle + time + 2.21, 9), foam, .044, fade, 'ground');
  }
  const count = ctx.reduced ? 4 : 8;
  for (let i = 0; i < count; i++) {
    const a = tau * i / count + .31;
    const dx = Math.cos(a), dz = Math.sin(a);
    const u = clamp(time * (1.06 + .077 * (i % 3)));
    const r = size * (.17 + (.81 + .17 * (i % 3)) * soften(u));
    const h = size * (.58 + .188 * (i % 4)) * 4 * u * (1 - u);
    const p = pin(anchor, dx * r, .052 + h, dz * r);
    const root = pin(anchor, dx * r * .43, .012, dz * r * .43);
    const reach = 1 - clamp((u - .31) * 2.82);
    if (reach > 0) {
      const w = size * reach * .19;
      const mid = pin(root, dx * r * .13, h * .54, dz * r * .13);
      const tip = pin(mid, dx * r * .26, h * .32, dz * r * .26);
      fill(ctx, 'impact', [pin(root, dz * w, 0, -dx * w), tip, pin(mid, -dz * w * .58, 0, dx * w * .58),
        pin(root, -dz * w, 0, dx * w)], i % 2 ? 0x00bcd6 : 0x108ed0, reach);
      stroke(ctx, 'impact', [root, mid, tip], 0x72fff3, .058 * reach, reach);
    }
    const w = size * (.185 + .035 * (i % 3)) * (1 - .55 * u);
    fill(ctx, 'impact', chip(p, w, -.55 * dx, 'flint'), 0x20cbe4, 1 - u ** 3);
    fill(ctx, 'impact', chip(pin(p, -.023, w * .14), .51 * w, dx, 'tile'), foam, 1 - u ** 3);
    if (!ctx.reduced && i % 3 === 0) glint(ctx, 'impact', pin(p, .061, .127), w * .75, foam, fade);
  }
}

export function water(ctx: EffectContext, first: number, second: number, swim: boolean) {
  const a = ctx.atFrame(first), b = ctx.atFrame(second);
  splash(ctx, onFloor(swim ? a.offHand : a.footLeft), age(ctx, first, 21), swim ? .89 : .66);
  splash(ctx, onFloor(swim ? b.hand : b.footRight), age(ctx, second, 21), swim ? .81 : .67);
}
