import { getClip } from '../character/animations/catalog';
import { CHARGE_TICKS } from '../free-roam/sim/spells/catalog';
import { clamp, fill, mix, offset, ring, stroke } from './art';
import { cue, study, type EffectContext, type Vec3 } from './model';
import { glint, out, streamer } from './spellShapes';
import {
  dissipate, enamel, facetedCore, gathering, local, muzzle, onFloor, orbitingTiles,
  progress, sparkBurst, spellPalette, tau, type MagicPalette,
} from './magicArt';

const amber: MagicPalette = [0x995e33, 0xf2b761, 0xfff0be];
const turquoise: MagicPalette = [0x192d72, 0x17c9da, 0xc5fff5];
const sage: MagicPalette = [0x116852, 0x54e283, 0xf4ffc4];
const chalk: MagicPalette = [0x796a56, 0xc2ac89, 0xffe9c8];

const caster = (clip: string) => ({ species: 'traveler' as const, clip });
const duration = (clip: string) => getClip(clip)?.frames ?? 0;
function cueFrame(clip: string, name: string, fallback: number) {
  return getClip(clip)?.cues.find((marker) => marker.name === name)?.frame ?? fallback;
}
const palmCenter = ({ anchors }: EffectContext) => mix(anchors.hand, anchors.offHand, .5);

function facetedWard(ctx: EffectContext, center: Vec3, t: number, alpha: number) {
  const width = 1.2 + out(t * 3) * .45;
  const bottom = offset(center, 0, .19);
  const lift = ctx.reduced ? 1 : (.46 + .54 * out(t * 4.22)) * (1 - clamp((t - .76) / .24) ** 2);
  function post(index: number, y: number, ratio: number): Vec3 {
    const angle = (index + .5) * tau / 8;
    return offset(bottom, Math.cos(angle) * width * ratio, y * lift, Math.sin(angle) * width * ratio);
  }
  ring(ctx, 'impact', onFloor(center), width + .06, turquoise[0], .09, alpha * .79, 8);
  ring(ctx, 'impact', onFloor(center), width + .06, turquoise[2], .043, alpha * .85, 8);
  for (let index = 0; index < 8; index++) {
    const a = post(index, 0, 1), b = post(index + 1, 0, 1);
    const c = post(index + 1, 1.29, 1.13), d = post(index, 1.29, 1.13);
    const e = post(index, 2.45, .67), f = post(index + 1, 2.45, .67);
    fill(ctx, 'impact', [a, b, c, d], turquoise[index % 2], alpha * .22);
    fill(ctx, 'impact', [d, c, f, e], turquoise[1], alpha * .22);
    stroke(ctx, 'impact', [a, d, e, f], turquoise[2], .054, alpha * .77);
    const inset = mix(mix(a, d, .49), mix(b, c, .49), .50);
    const notch = mix(d, c, .5);
    const jewel = mix(mix(d, e, .42), mix(c, f, .42), .5);
    const crest = mix(e, f, .5);
    const gleam = ctx.reduced ? .6 : .5 + .5 * Math.cos(t * tau * 1.4 - index * Math.PI / 4);
    const lozenge = [notch, mix(jewel, d, .41), crest, mix(jewel, c, .41)];
    fill(ctx, 'impact', lozenge, turquoise[0], alpha * .42);
    stroke(ctx, 'impact', [...lozenge, notch], turquoise[1], .045, alpha * .87);
    if (!ctx.reduced) {
      stroke(ctx, 'impact', [e, f], amber[2], .086, alpha * gleam);
      glint(ctx, 'impact', jewel, .186 * gleam, turquoise[2], alpha);
    }
    stroke(ctx, 'impact', [mix(d, inset, .45), inset, mix(c, inset, .45), notch],
      turquoise[1], .049, alpha * .86);
  }
}

function healingFoliage(ctx: EffectContext, root: Vec3, t: number) {
  if (t < 0 || t >= 1) return;
  ring(ctx, 'impact', onFloor(root), .59 + t * 1.11, sage[0], .13, (1 - t) * .76, 10);
  ring(ctx, 'impact', onFloor(root), .59 + t * 1.11, sage[2], .071, (1 - t) * .75, 10);
  for (let i = 0; i < (ctx.reduced ? 2 : 4); i++) {
    const vine = (u: number) => {
      const angle = tau * (i * .25 + .321 * u + (ctx.reduced ? 0 : .36 * t));
      const r = (.81 + .21 * Math.sin(u * 4)) * (1 - u * .29);
      return offset(root, r * Math.cos(angle), .11 + 2.62 * u * (.18 + .82 * out(t * 1.26)), r * Math.sin(angle));
    };
    const alpha = 1 - t ** 1.47;
    streamer(ctx, 'impact', vine, [.038, .096, .055], 0x19ad79, alpha * .77, 13);
    stroke(ctx, 'impact', Array.from({ length: 14 }, (_, j) => vine(j / 13)), 0xc6ff78, .034, alpha);
    glint(ctx, 'impact', vine(1), .17, sage[2], alpha);
  }
  const count = ctx.reduced ? 5 : 12;
  for (let index = 0; index < count; index++) {
    const angle = index * tau / count + t * (ctx.reduced ? .3 : 2.2);
    const arc = .88 - .19 * t + (index % 3) * .12;
    const y = .20 + t * (1.48 + (index % 4) * .31) + (index % 3) * .19;
    const direction: Vec3 = [Math.sin(angle), 0, Math.cos(angle)];
    const p = offset(root, Math.cos(angle) * arc, y, Math.sin(angle) * arc);
    const stem = local(p, direction, 0, -.22);
    const tip = local(p, direction, .06, .12, .08);
    const side = local(p, direction, .14, -.01, .03);
    fill(ctx, 'impact', [stem, local(p, direction, -.10, -.05, -.08), tip, side], sage[1], (1 - t) * .85);
    stroke(ctx, 'impact', [stem, p, tip], sage[2], .039, (1 - t) * .96);
    if (!ctx.reduced && index % 3 === 0) glint(ctx, 'impact', offset(p, 0, .24), .121, sage[2], 1 - t);
  }
}

const chargeClip = 'cast-charge';
const chargeReady = cueFrame(chargeClip, 'charge-ready', 20);
const charge = study({
  id: 'charge', label: 'Charge', family: 'magic', status: 'playable', actor: caster(chargeClip), frames: duration(chargeClip),
  cues: [cue(0, 'Gather', 'cast'), cue(chargeReady, 'Charge ready', 'cast', CHARGE_TICKS), cue(29, 'Residual charge', 'aftermath')],
  draw(ctx) {
    const t = progress(ctx.frame, 0, chargeReady), tail = progress(ctx.frame, 27, duration(chargeClip));
    const center = palmCenter(ctx);
    if (tail >= 1) return;
    gathering(ctx, center, t, amber, 1 - tail);
    if (t > .35) orbitingTiles(ctx, 'cast', center, t, .47 - .19 * t, enamel, .15, (.4 + t * .55) * (1 - tail));
    if (ctx.frame > 27) dissipate(ctx, center, [0, 0, 1], tail, amber);
  },
});

const wardClip = 'cast-ward';
const wardStart = cueFrame(wardClip, 'release', 15);
const ward = study({
  id: 'ward', label: 'Ward', family: 'magic', status: 'library', actor: caster(wardClip), frames: duration(wardClip),
  cues: [cue(0, 'Gather shell', 'cast'), cue(wardStart, 'Ward opens', 'impact'), cue(28, 'Shell fades', 'aftermath')],
  draw(ctx) {
    const { frame, origin } = ctx;
    if (frame < wardStart) return gathering(ctx, palmCenter(ctx), progress(frame, 0, wardStart), turquoise);
    const lifetime = progress(frame, wardStart, duration(wardClip));
    if (lifetime >= 1) return;
    facetedWard(ctx, origin, lifetime, .92 * (1 - lifetime ** 3));
    if (frame >= 28) orbitingTiles(ctx, 'aftermath', offset(origin, 0, 1.4), lifetime, 1.68, turquoise, .14, (1 - lifetime) * .86);
  },
});

const healClip = 'cast-heal';
const healStart = cueFrame(healClip, 'release', 25);
const heal = study({
  id: 'heal', label: 'Heal', family: 'magic', status: 'library', actor: caster(healClip), frames: duration(healClip),
  cues: [cue(0, 'Gather healing', 'cast'), cue(healStart, 'Healing rises', 'impact'), cue(35, 'Last motes', 'aftermath')],
  draw(ctx) {
    if (ctx.frame < healStart) return gathering(ctx, palmCenter(ctx), progress(ctx.frame, 0, healStart), sage);
    const t = progress(ctx.frame, healStart, duration(healClip));
    healingFoliage(ctx, ctx.origin, t);
    if (t > .51) orbitingTiles(ctx, 'aftermath', offset(ctx.origin, 0, 2.2), t, .33 + t * .34, sage, .12, (1 - t) * .82);
  },
});

const enchantClip = 'cast-enchant';
const enchantStart = cueFrame(enchantClip, 'effect-start', 15);
const enchantTouch = cueFrame(enchantClip, 'release', 24);
const enchant = study({
  id: 'enchant', label: 'Enchant', family: 'magic', status: 'library', actor: caster(enchantClip), frames: duration(enchantClip),
  cues: [cue(enchantStart, 'Trace weapon', 'cast'), cue(enchantTouch, 'Blade lights', 'impact'), cue(30, 'Enchantment settles', 'aftermath')],
  draw(ctx) {
    const { frame, anchors } = ctx;
    if (frame < enchantStart || frame >= duration(enchantClip)) return;
    const t = progress(frame, enchantStart, enchantTouch);
    const alpha = 1 - progress(frame, enchantTouch + 5, duration(enchantClip));
    const trace = mix(anchors.hilt, anchors.tip, t);
    const phase = frame < enchantTouch ? 'cast' : frame < 30 ? 'impact' : 'aftermath';
    stroke(ctx, phase, [anchors.hilt, trace], amber[0], .21, .76 * alpha);
    stroke(ctx, phase, [anchors.hilt, trace], amber[2], .085, .9 * alpha);
    if (frame < enchantTouch) gathering(ctx, anchors.offHand, t, enamel);
    const lead = mix(anchors.hilt, anchors.tip, Math.max(.12, t));
    orbitingTiles(ctx, phase, lead, t, .20, enamel, .11, alpha);
  },
});

const summonClip = 'cast-summon';
const summonTell = cueFrame(summonClip, 'effect-start', 17);
const summonStart = cueFrame(summonClip, 'release', 25);
const summon = study({
  id: 'summon', label: 'Summon', family: 'magic', status: 'library', actor: caster(summonClip), frames: duration(summonClip),
  target: [0, 0, 2.45], radius: 1.30,
  cues: [cue(0, 'Gather charge', 'cast'), cue(summonTell, 'Summoning seal', 'tell'),
    cue(summonStart, 'Seal opens', 'impact'), cue(34, 'Seal settles', 'aftermath')],
  draw(ctx) {
    const { frame, target } = ctx;
    const ground = onFloor(target);
    if (frame < summonStart) gathering(ctx, palmCenter(ctx), progress(frame, 0, summonStart), amber);
    if (frame < summonTell || frame >= duration(summonClip)) return;
    const after = progress(frame, summonStart, duration(summonClip));
    const drawIn = progress(frame, summonTell, summonStart);
    const phase = frame < summonStart ? 'tell' : frame < 34 ? 'impact' : 'aftermath';
    const alpha = (.44 + .49 * drawIn) * (1 - after);
    ring(ctx, phase, ground, 1.30, amber[0], .13, alpha, 8);
    ring(ctx, phase, ground, 1.30, amber[2], .062, alpha, 8);
    ring(ctx, phase, ground, .76, turquoise[1], .062, alpha, 4);
    const inlay = Array.from({ length: 17 }, (_, i) => {
      const a = tau * i / 16 + (ctx.reduced ? 0 : .32 * drawIn - .46 * after);
      const r = (i % 2 === 0 ? 1.013 : .547) * (.38 + .62 * out(drawIn));
      return offset(ground, Math.cos(a) * r, .014, Math.sin(a) * r);
    });
    fill(ctx, phase, inlay, turquoise[0], .28 * alpha, 'ground');
    stroke(ctx, phase, inlay, 0xffca59, .04, alpha, 'ground');
    for (let index = 0; index < 4; index++) {
      const a = tau * index / 4;
      const dir: Vec3 = [Math.cos(a), 0, Math.sin(a)];
      const tip = local(ground, dir, 0, .02, 1.16);
      stroke(ctx, phase, [local(tip, dir, -.22, 0, -.19), tip, local(tip, dir, .22, 0, -.19)],
        amber[2], .059, alpha, 'ground');
    }
    if (frame < summonStart) return;
    const petal = offset(ground, 0, .22 + Math.sin(after * Math.PI * .7) * 1.30);
    for (let i = 0; i < (ctx.reduced ? 4 : 8); i++) {
      const a = tau * i / (ctx.reduced ? 4 : 8) + (ctx.reduced ? 0 : after * 1.5);
      const dir: Vec3 = [Math.cos(a), 0, Math.sin(a)];
      const tip = local(petal, dir, 0, .142 + .39 * out(after * 3), .34 + .433 * after);
      fill(ctx, phase, [petal, local(petal, dir, -.148, .08, .29), tip], enamel[1], alpha);
      fill(ctx, phase, [petal, local(petal, dir, .148, .08, .29), tip], enamel[0], alpha * .83);
      stroke(ctx, phase, [petal, tip], enamel[2], .032, alpha);
    }
    glint(ctx, phase, petal, .29, amber[2], alpha);
    facetedCore(ctx, phase, petal, [0, 0, 1], .23, .21, enamel, alpha);
    orbitingTiles(ctx, phase, petal, after, .36 + after * .33, amber, .13, alpha);
  },
});

const blinkOut = 'cast-blink-out', blinkIn = 'cast-blink-in';
const leaving = cueFrame(blinkOut, 'vanish', 15), appearing = cueFrame(blinkIn, 'appear', 7);
const blink = study({
  id: 'blink', label: 'Blink', family: 'magic', status: 'library', frames: duration(blinkOut),
  directional: false, actor: caster(blinkOut),
  cues: [cue(8, 'Fold inward', 'cast'), cue(leaving, 'Depart', 'impact'), cue(20, 'Afterimage', 'aftermath')],
  variants: [
    { id: 'departure', label: 'Departure' },
    { id: 'arrival', label: 'Arrival', actor: caster(blinkIn), frames: duration(blinkIn),
      cues: [cue(0, 'Fold opens', 'cast'), cue(appearing, 'Arrive', 'impact'), cue(14, 'Trace fades', 'aftermath')] },
  ],
  draw(ctx) {
    const arrival = ctx.variant.id === 'arrival';
    const first = arrival ? 0 : 8, middle = arrival ? appearing : leaving;
    const last = duration(arrival ? blinkIn : blinkOut);
    if (ctx.frame < first || ctx.frame >= last) return;
    const t = progress(ctx.frame, first, middle), tail = progress(ctx.frame, middle, last);
    const phase = ctx.frame < middle ? 'cast' : ctx.frame > middle + 4 ? 'aftermath' : 'impact';
    const wt = arrival ? .23 + .98 * t + .51 * tail : 1.18 - .91 * t + .22 * tail;
    const alpha = (.34 + t * .57) * (1 - tail);
    const at = onFloor(ctx.origin);
    ring(ctx, phase, at, wt, turquoise[1], .075, alpha, 8);
    ring(ctx, phase, at, wt * .67, chalk[2], .046, alpha, 8);
    for (let index = 0; index < (ctx.reduced ? 4 : 8); index++) {
      const angle = tau * index / (ctx.reduced ? 4 : 8);
      const fold = (u: number) => {
        const a = angle + (arrival ? -1 : 1) * (u * 1.56 + (ctx.reduced ? 0 : .98 * (t + tail)));
        const r = wt * (1 - .76 * Math.sin(Math.PI * u) - .15 * u);
        return offset(at, r * Math.cos(a), .015 + (2.18 + .51 * t) * u, r * Math.sin(a));
      };
      const path = Array.from({ length: 12 }, (_, j) => fold(j / 11));
      streamer(ctx, phase, fold, [.073, .036, -.079], index % 2 ? 0x307dee : turquoise[1], alpha * .73, 12);
      stroke(ctx, phase, path, index % 2 ? turquoise[2] : chalk[2], .038, alpha);
      if (!ctx.reduced) glint(ctx, phase, fold(arrival ? 1 - t : t), .13, turquoise[2], alpha);
    }
    if (ctx.frame >= middle) sparkBurst(ctx, phase, offset(at, 0, .39), tail, turquoise, .97, 11);
  },
});

const fizzleClip = 'cast-interrupt';
const disrupted = cueFrame(fizzleClip, 'cast-interrupted', 7);
const fizzle = study({
  id: 'fizzle', label: 'Fizzle', family: 'magic', status: 'playable', frames: 19, actor: caster('idle'),
  cues: [cue(1, 'Low Focus', 'impact'), cue(7, 'Dying embers', 'aftermath')],
  variants: [
    { id: 'low-focus', label: 'Low Focus' },
    { id: 'interrupted', label: 'Interrupted cast', actor: caster(fizzleClip), frames: duration(fizzleClip),
      cues: [cue(0, 'Cast starts', 'cast'), cue(disrupted, 'Cast breaks', 'impact'), cue(disrupted + 6, 'Dying embers', 'aftermath')] },
  ],
  draw(ctx) {
    const active = ctx.variant.id === 'interrupted';
    const start = active ? disrupted : 1, end = active ? duration(fizzleClip) : 18;
    if (ctx.frame < start) {
      if (active) gathering(ctx, palmCenter(ctx), progress(ctx.frame, 0, start), amber);
      return;
    }
    if (ctx.frame >= end) return;
    const t = progress(ctx.frame, start, end);
    const at = active ? palmCenter(ctx) : ctx.anchors.hand;
    if (active) {
      muzzle(ctx, at, offset(at, 0, .2, 1), t * 3, spellPalette['ember-bolt']);
      sparkBurst(ctx, 'impact', at, t, amber, .65, 8);
    } else {
      stroke(ctx, 'impact', [offset(at, -.13, .14), offset(at, 0, .21), offset(at, .13, .14)], chalk[2], .044, (1 - t) * .88);
    }
    dissipate(ctx, at, [0, 0, 1], t, active ? enamel : chalk);
  },
});

export const magicUtilityStudies = [charge, ward, heal, enchant, summon, blink, fizzle];
