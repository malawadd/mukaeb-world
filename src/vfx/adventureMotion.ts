import { fill, ring, stroke } from './art';
import { active, age, dust } from './feedbackArt';
import { chip, clay, enamel, ink, pin, salt, sand, soften, turn } from './feedbackGeometry';
import type { EffectContext, Vec3 } from './model';

function onFloor([x, , z]: Vec3): Vec3 {
  return [x, .036, z];
}

export function steps(ctx: EffectContext, first: number, second: number, braking: boolean) {
  const a = ctx.atFrame(first), b = ctx.atFrame(second);
  dust(ctx, 'impact', onFloor(a.footLeft), age(ctx, first, braking ? 19 : 13), braking ? 1.17 : .61, braking ? -.55 : -.10);
  dust(ctx, 'impact', onFloor(b.footRight), age(ctx, second, 11), .51);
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
  const fade = (1 - time) ** 1.52;
  for (const side of [-1, 1]) {
    const base = pin(at, side * (.41 + .31 * time), 0, -.25 - .19 * time);
    stroke(ctx, 'travel', [base, pin(base, side * .12, .15 + .58 * soften(time), -.10),
      pin(base, side * .2, .37 + .73 * soften(time), -.17)], salt, .049, fade);
  }
}

export function land(ctx: EffectContext, when: number, second: number, heavy: boolean) {
  const contact = ctx.atFrame(when);
  const at = onFloor(contact.root);
  if (!heavy) {
    dust(ctx, 'impact', onFloor(contact.footLeft), age(ctx, when, 14), .6, -.16);
    dust(ctx, 'aftermath', onFloor(ctx.atFrame(second).footRight), age(ctx, second, 14), .6, .16);
    return;
  }
  const time = age(ctx, when, 21);
  if (!active(time)) return;
  const radius = .27 + 1.09 * soften(time);
  const fade = (1 - time) ** 1.31;
  dust(ctx, 'impact', at, time, 1.48);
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
  const fade = (1 - time) ** 1.18;
  const radius = size * (.19 + .83 * soften(time));
  ring(ctx, 'aftermath', anchor, radius, ink, .077, .67 * fade, 18);
  ring(ctx, 'aftermath', anchor, radius, 0x9cdcd1, .034, fade, 18);
  stroke(ctx, 'impact', turn(anchor, radius * .77, radius * .92, .26, 3.76, 11, .011), salt, .027, fade, 'ground');
  for (let index = 0; index < (ctx.reduced ? 3 : 10); index++) {
    const theta = index * 2.399;
    const extent = radius * (index % 2 ? .62 : .86);
    const lift = size * Math.sin(time * Math.PI) * (.31 + index % 4 * .11);
    const vertex = pin(anchor, Math.cos(theta) * extent, lift, Math.sin(theta) * extent);
    const ball = chip(vertex, size * (.14 + index % 3 * .057) * (1 - time * .6), theta * .6, 'sliver');
    fill(ctx, 'impact', ball, index % 3 ? 0x7fd6d0 : salt, fade);
    if (index % 2 === 0) stroke(ctx, 'impact', [pin(anchor, Math.cos(theta) * extent * .44, .01, Math.sin(theta) * extent * .43),
      pin(vertex, -.025, -.09, .022), vertex], enamel, .023, fade * .7);
  }
}

export function water(ctx: EffectContext, first: number, second: number, swim: boolean) {
  const a = ctx.atFrame(first), b = ctx.atFrame(second);
  splash(ctx, onFloor(swim ? a.offHand : a.footLeft), age(ctx, first, 21), swim ? .89 : .66);
  splash(ctx, onFloor(swim ? b.hand : b.footRight), age(ctx, second, 21), swim ? .81 : .67);
}
