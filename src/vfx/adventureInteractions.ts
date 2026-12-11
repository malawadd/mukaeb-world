import { fill, mix, ring, stroke } from './art';
import { active, age, dust } from './feedbackArt';
import { chip, clamp, clay, ember, enamel, ink, pin, salt, soften, turn, upright } from './feedbackGeometry';
import type { EffectContext, Vec3 } from './model';
import { facetedCore, orbitingTiles, sparkBurst, tau, type MagicPalette } from './magicArt';
import { glint, out, streamer } from './spellShapes';

const ice = 0xc0fff2;
const amber: MagicPalette = [0x973b23, 0xffac22, 0xfff5af];
const jade: MagicPalette = [0x154c79, 0x1ed5ce, ice];

function sunMark(ctx: EffectContext, at: Vec3, time: number) {
  const light = clamp((1 - time) * 2.61);
  const r = (.153 + .214 * out(time * 3)) * light;
  const contour = upright(at, r, r, 0, tau, 8);
  fill(ctx, 'impact', contour, amber[0], light);
  stroke(ctx, 'impact', contour, amber[1], .075, light);
  stroke(ctx, 'impact', upright(at, r * .79, r * .79, 0, tau, 8), amber[2], .021, light);
  glint(ctx, 'impact', at, r * .78, amber[2], light);
  const rays = ctx.reduced ? 4 : 8;
  for (let i = 0; i < rays; i++) {
    const a = i * tau / rays + (ctx.reduced ? 0 : time * .67);
    const x = Math.cos(a), y = Math.sin(a);
    const base = pin(at, x * r * 1.23, y * r * 1.23);
    const h = r * (i % 2 ? .36 : .74);
    fill(ctx, 'aftermath', [pin(base, y * r * .141, -x * r * .141), pin(base, x * h, y * h),
      pin(base, -y * r * .141, x * r * .141)], i % 2 ? salt : amber[1], light);
  }
}

export function pickup(ctx: EffectContext, first: number, discovery: boolean) {
  const time = age(ctx, first, discovery ? 29 : 21);
  if (!active(time)) return;
  const point = ctx.target;
  const attached = mix(ctx.anchors.hand, ctx.anchors.offHand, .5);
  const at = discovery ? pin(point, 0, time * .46) : mix(point, attached, soften(time) * .81);
  const fade = 1 - time ** 1.21;
  const count = ctx.reduced ? 3 : discovery ? 8 : 5;
  for (let i = 0; i < count; i++) {
    const angle = i * 2.399 + time * (ctx.reduced ? .45 : 2.34);
    const radius = (discovery ? .59 : .43) * (.72 + time * .40);
    const rise = (discovery ? .8 : .42) * time + (i % 4 - 1.3) * .08;
    const mark = pin(at, Math.sin(angle) * radius, rise, Math.cos(angle) * radius);
    const size = (.086 + i % 3 * .033) * (1 - time * .47);
    if (i % 3 === 0) glint(ctx, 'impact', mark, size * 1.23, discovery ? amber[2] : ice, fade);
    else facetedCore(ctx, 'impact', mark, [Math.cos(angle), 0, -Math.sin(angle)], size, size * 1.2, discovery ? amber : jade, fade);
  }
  ring(ctx, 'aftermath', pin(point, 0, .03 - point[1]), (discovery ? .44 : .24) + .68 * soften(time),
    discovery ? ember : enamel, .032, fade * .81, discovery ? 8 : 6);
  if (discovery) sunMark(ctx, pin(at, 0, .27 + .47 * out(time)), time);
  else {
    facetedCore(ctx, 'impact', at, [0, 0, 1], .24 * fade, .28, jade, fade);
    glint(ctx, 'impact', pin(at, 0, .078), .27 * fade, ice, fade);
  }
}

function receiver(ctx: EffectContext, time: number) {
  const at = pin(ctx.target, 0, .15, -.02);
  const fade = clamp((1 - time) * 2.8);
  const width = .34 + .46 * soften(time);
  const rim = upright(at, width, width * .82, Math.PI / 4, Math.PI * 2 + Math.PI / 4, 4);
  fill(ctx, 'impact', rim, jade[0], .32 * fade);
  stroke(ctx, 'impact', rim, ink, .115, fade);
  stroke(ctx, 'impact', rim, ice, .041, fade);
  const heart = upright(at, width * .43, width * .51, 0, tau, 4);
  fill(ctx, 'impact', heart, jade[1], fade);
  stroke(ctx, 'impact', heart, ice, .054, fade);
  glint(ctx, 'impact', at, .27 * fade, salt, fade);
  for (const side of [-1, 1]) {
    const arm = pin(at, side * width, -.16 - time * .28, .12);
    glint(ctx, 'impact', pin(arm, side * .42, .2), .123, ice, fade);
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
    for (const side of [-1, 1]) {
      const slash = [pin(crest, -.23, -.24 * side), pin(crest, .23, .24 * side)];
      stroke(ctx, 'impact', slash, 0x8a2335, .11, 1 - time);
      stroke(ctx, 'impact', slash, 0xff7049, .061, 1 - time);
    }
  } else {
    glint(ctx, 'impact', at, .27 * (1 - time), ice, 1 - time);
    for (const side of [-1, 1]) {
      const note = pin(at, side * (.26 + .47 * soften(time)), .18 + time * .94, .13);
      const root = pin(note, .092, .033);
      fill(ctx, 'aftermath', upright(note, .107, .077, 0, tau, 7), amber[1], 1 - time);
      stroke(ctx, 'aftermath', [root, pin(root, 0, .266), pin(root, .144, .184)], amber[2], .049, 1 - time);
    }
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
    orbitingTiles(ctx, 'cast', pin(point, 0, .3), ignite, .63 - .41 * ignite, jade, .092, 1 - .62 * ignite);
  }
  const time = age(ctx, opens, 26);
  if (!active(time)) return;
  const at = pin(point, 0, .04);
  const fade = 1 - time ** 1.57;
  const trace = gateTrace(at, .56 + .46 * soften(time), 2.04 + .14 * time);
  stroke(ctx, 'impact', trace, clay, .13, fade * .82);
  stroke(ctx, 'impact', trace, ember, .058, fade);
  stroke(ctx, 'aftermath', trace.slice(3, 9), salt, .025, fade);
  const apex = mix(trace[5], trace[6], .5);
  glint(ctx, 'impact', apex, .31 * fade, amber[2], fade);
  sparkBurst(ctx, 'impact', apex, time * 1.38, amber, .72, 8);
  for (const side of [-1, 1]) {
    const x = side * (.48 + .41 * soften(time));
    const beam = pin(at, x, 0);
    streamer(ctx, 'aftermath', u => pin(beam, -.15 * side * u, u * 1.83),
      [.13, 0, .055], 0x16e0d7, fade * .68);
    glint(ctx, 'impact', pin(beam, 0, 1.72 * out(time * 2)), .172, ice, fade);
  }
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
  const tide = arrival ? 0xffb747 : 0x5ef5ed;
  fill(ctx, 'cast', rim, 0x302467, .56 * fade);
  stroke(ctx, 'cast', rim, 0x24305d, .155, fade);
  stroke(ctx, 'cast', rim, tide, .059, fade);
  const spin = time * (arrival ? -1 : 1) * (ctx.reduced ? .37 : 3.14);
  for (let i = 0; i < (ctx.reduced ? 2 : 3); i++) {
    const spiral = Array.from({ length: 16 }, (_, j) => {
      const f = j / 15, a = spin + i * tau / (ctx.reduced ? 2 : 3) + f * 3.76;
      const r = .88 - .68 * f;
      return pin(center, Math.cos(a) * width * r, Math.sin(a) * height * r, (arrival ? 1 : -1) * f * .45);
    });
    stroke(ctx, 'cast', spiral, 0x825ded, .109, .64 * fade);
    stroke(ctx, 'cast', spiral.slice(0, 11), i === 0 ? tide : 0xbca1ff, .039, .91 * fade);
    glint(ctx, 'cast', spiral[0], .104, ice, fade);
  }
  for (let i = 0; i < 8; i += ctx.reduced ? 2 : 1) {
    const at = rim[i];
    fill(ctx, 'cast', chip(at, .18, .78, 'tile'), amber[1], fade);
    fill(ctx, 'cast', chip(at, .091, .78, 'tile'), salt, fade);
  }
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
