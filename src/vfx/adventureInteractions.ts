import { fill, mix, ring, stroke } from './art';
import { active, age, dust } from './feedbackArt';
import { chip, clamp, clay, ember, enamel, ink, pin, salt, soften, turn, upright } from './feedbackGeometry';
import type { EffectContext, Vec3 } from './model';

const ice = 0xa8e5d8;

export function pickup(ctx: EffectContext, first: number, discovery: boolean) {
  const time = age(ctx, first, discovery ? 29 : 21);
  if (!active(time)) return;
  const point = ctx.target;
  const attached = mix(ctx.anchors.hand, ctx.anchors.offHand, .5);
  const at = discovery ? pin(point, 0, time * .46) : mix(point, attached, soften(time) * .81);
  const fade = (1 - time) ** 1.03;
  const count = ctx.reduced ? 4 : discovery ? 10 : 6;
  for (let i = 0; i < count; i++) {
    const angle = i * 2.399 + time * (ctx.reduced ? .45 : 2.34);
    const radius = (discovery ? .59 : .43) * (.72 + time * .40);
    const rise = (discovery ? .8 : .42) * time + (i % 4 - 1.3) * .08;
    const mark = pin(at, Math.sin(angle) * radius, rise, Math.cos(angle) * radius);
    fill(ctx, 'impact', chip(mark, (.19 + i % 3 * .055) * (1 - time * .47), Math.sin(angle) * .33, 'tile'),
      i % 3 === 0 ? salt : discovery ? ember : enamel, fade);
  }
  ring(ctx, 'aftermath', pin(point, 0, .03 - point[1]), (discovery ? .44 : .24) + .68 * soften(time),
    discovery ? ember : enamel, .032, fade * .81, discovery ? 8 : 6);
  const crest = pin(at, 0, .25 + .42 * time);
  if (discovery) {
    stroke(ctx, 'impact', [pin(crest, -.41, -.15), pin(crest, -.14, -.09), crest, pin(crest, .15, -.09), pin(crest, .41, -.15)], salt, .049, fade);
    fill(ctx, 'impact', chip(crest, .32 - .14 * time, .02, 'sliver'), salt, fade);
  }
}

function receiver(ctx: EffectContext, time: number) {
  const at = pin(ctx.target, 0, .15, -.02);
  const fade = clamp((1 - time) * 2.8);
  const width = .34 + .46 * soften(time);
  const rim = upright(at, width, width * .82, Math.PI / 4, Math.PI * 2 + Math.PI / 4, 4);
  stroke(ctx, 'impact', rim, ink, .115, fade);
  stroke(ctx, 'impact', rim, ice, .041, fade);
  for (const side of [-1, 1]) {
    const arm = pin(at, side * width, -.16 - time * .28, .12);
    stroke(ctx, 'impact', [arm, pin(arm, side * .16, 0), pin(arm, side * .23, .2), pin(arm, side * .42, .2)], enamel, .035, fade);
  }
  const base = pin(at, 0, .025 - at[1]);
  ring(ctx, 'aftermath', base, .49 + .64 * time, enamel, .042, fade * .76, 4);
  fill(ctx, 'aftermath', chip(pin(at, 0, .12 + .52 * soften(time)), .28 - time * .11, .43, 'tile'), salt, fade);
}

function chime(ctx: EffectContext, time: number, wrong: boolean) {
  const at = ctx.target;
  for (let i = 0; i < (wrong || ctx.reduced ? 2 : 3); i++) {
    const delay = i * .15;
    const progress = (time - delay) / (1 - delay);
    if (progress < 0 || progress > 1) continue;
    const width = .3 + (wrong ? .39 : .89) * soften(progress);
    const center = pin(at, 0, (wrong ? -.29 : .23) * progress);
    const fade = (1 - progress) ** 1.17;
    const start = wrong ? .6 : -.24;
    const end = wrong ? 2.65 : Math.PI * 2 - .24;
    const band = upright(center, width, width * (wrong ? .55 : .67), start, end, wrong ? 5 : 12);
    stroke(ctx, 'impact', band, wrong ? clay : ink, .084, fade * .86);
    stroke(ctx, 'impact', band, wrong ? ember : i === 0 ? salt : enamel, .034, fade);
  }
  if (wrong) {
    const crest = pin(at, 0, -.07 - time * .19, .13);
    stroke(ctx, 'aftermath', [pin(crest, -.26, .10), pin(crest, -.10, -.08), pin(crest, .04, -.04), pin(crest, .23, -.23)],
      clay, .04, 1 - time);
  }
}

export function puzzle(ctx: EffectContext, when: number) {
  const kind = ctx.variant.id;
  const time = age(ctx, when, kind === 'receiver' ? 25 : 27);
  if (!active(time)) return;
  if (kind === 'receiver') receiver(ctx, time);
  else chime(ctx, time, kind === 'wrong-chime');
}

function gateTrace(at: Vec3, width: number, height: number): Vec3[] {
  const vertex = (x: number, y: number) => pin(at, x * width, y * height);
  return [vertex(-1, 0), vertex(-1, .60), vertex(-.85, .60), vertex(-.85, .86), vertex(-.55, .86),
    vertex(-.55, 1), vertex(.55, 1), vertex(.55, .86), vertex(.85, .86), vertex(.85, .60), vertex(1, .60), vertex(1, 0)];
}

export function gate(ctx: EffectContext, socket: number, opens: number) {
  const point = ctx.target;
  const ignite = age(ctx, socket, opens - socket + 7);
  if (active(ignite)) {
    const radius = .21 + .42 * soften(ignite);
    ring(ctx, 'cast', pin(point, 0, .024), radius, enamel, .053, 1 - ignite * .63, 8);
    fill(ctx, 'cast', chip(pin(point, 0, .3 + .1 * ignite, .01), .31 - ignite * .085, .7, 'tile'), salt, 1 - ignite * .63);
  }
  const time = age(ctx, opens, 26);
  if (!active(time)) return;
  const at = pin(point, 0, .04);
  const fade = 1 - time;
  const trace = gateTrace(at, .56 + .46 * soften(time), 2.04 + .14 * time);
  stroke(ctx, 'impact', trace, clay, .13, fade * .82);
  stroke(ctx, 'impact', trace, ember, .058, fade);
  stroke(ctx, 'aftermath', trace.slice(3, 9), salt, .025, fade);
  for (const side of [-1, 1]) dust(ctx, 'aftermath', pin(at, side * (.45 + time * .51)), time, .54, side * .39);
}

export function portal(ctx: EffectContext, start: number, threshold: number, arrival: boolean) {
  const center = pin(ctx.target, 0, 1.22);
  const time = age(ctx, start, 37);
  if (!active(time)) return;
  const fade = clamp(time * 6 + .41) * clamp((1 - time) * 4.1);
  const open = arrival ? 1 - time * .70 : soften(Math.min(1, time * 2.6));
  const width = .25 + .67 * open;
  const height = .78 + .43 * open;
  const rim = upright(center, width, height, Math.PI / 8, Math.PI * 2 + Math.PI / 8, 8);
  fill(ctx, 'cast', rim, ink, .32 * fade);
  stroke(ctx, 'cast', rim, ink, .13, fade);
  stroke(ctx, 'cast', rim, enamel, .048, fade);
  const phase = age(ctx, threshold, 16);
  if (!active(phase)) return;
  const core = upright(pin(center, 0, 0, (arrival ? .68 : -.68) * phase), width * (1 + phase * .38),
    height * (1 - phase * .41), Math.PI / 8, Math.PI * 2 + Math.PI / 8, 8);
  stroke(ctx, 'travel', core, salt, .044, (1 - phase) ** 1.3);
  for (let i = 0; i < (ctx.reduced ? 3 : 6); i++) {
    const bearing = i * 2 * Math.PI / 6 + phase * (ctx.reduced ? .36 : 1.2);
    const point = pin(center, Math.cos(bearing) * (width + .18 - .28 * phase),
      Math.sin(bearing) * height, (arrival ? .12 + phase * .84 : .41 - phase * .84));
    fill(ctx, 'aftermath', chip(point, .18, bearing * .7, 'sliver'), i % 2 ? ice : salt, (1 - phase) * .89);
  }
}
