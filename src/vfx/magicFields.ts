import { BEAM_PULSE_TICKS, CHARGE_TICKS, getSpell } from '../free-roam/sim/spells/catalog';
import { fill, mix, offset, ring, stroke } from './art';
import { cue, frameAtTick, study, type EffectContext, type Vec3 } from './model';
import {
  dissipate, enamel, facetedCore, forwardBetween, gathering, local, muzzle, onFloor, orbitingTiles,
  progress, receiverGlyph, sparkBurst, spellPalette, tau, wallContact,
} from './magicArt';

function aimTell(ctx: EffectContext, from: Vec3, target: Vec3, age: number) {
  const start = onFloor(from), end = onFloor(target);
  const direction = forwardBetween(start, end);
  const bright = .36 + age * .54;
  for (const side of [-1, 1]) {
    // Targets are intercepted within the 0.58 world-unit ray corridor.
    const edge = side * .58;
    const points = [local(start, direction, edge, 0), local(end, direction, edge, 0)];
    stroke(ctx, 'tell', points, 0x4b3126, .11, .78, 'ground');
    stroke(ctx, 'tell', points, 0xffd891, .05, bright, 'ground');
  }
  for (const t of [.32, .58, .84]) {
    const point = mix(start, end, t);
    stroke(ctx, 'tell', [local(point, direction, -.19, 0, -.18), local(point, direction, 0, 0, .06),
      local(point, direction, .19, 0, -.18)], 0xffd891, .065, bright, 'ground');
  }
}

function lightningArc(ctx: EffectContext, from: Vec3, target: Vec3, t: number) {
  const palette = spellPalette['ridge-lightning'];
  const bend = forwardBetween(from, target);
  const zigzag: Vec3[] = [from];
  for (let index = 1; index < 11; index++) {
    const beat = (index % 2 ? 1 : -1) * (.12 + (index * 31 % 17) * .019);
    const turn = ctx.reduced ? .55 : 1;
    zigzag.push(local(mix(from, target, index / 11), bend,
      beat * turn, .12 + Math.sin(index * 1.55) * .20 * turn));
  }
  zigzag.push(target);
  const alpha = .96 * (1 - t ** 1.5);
  stroke(ctx, 'travel', zigzag, palette[0], .34, alpha * .76);
  stroke(ctx, 'travel', zigzag, palette[1], .18, alpha);
  stroke(ctx, 'travel', zigzag, palette[2], .068, alpha);
  for (const index of (ctx.reduced ? [4, 8] : [2, 4, 6, 8, 9])) {
    const origin = zigzag[index];
    const sign = index % 3 ? -1 : 1;
    const width = .32 + (index % 3) * .23;
    const elbow = local(origin, bend, sign * width * .53, .2 + (index % 2) * .07, .28);
    const tip = local(origin, bend, sign * width, .48 + (index % 2) * .12, .56);
    stroke(ctx, 'travel', [origin, elbow, tip], palette[1], .067, alpha * .79);
    stroke(ctx, 'travel', [elbow, tip], palette[2], .036, alpha * .58);
  }
}

function ridgeLightning() {
  const spell = getSpell('ridge-lightning');
  const palette = spellPalette[spell.id];
  const chargeReady = frameAtTick(CHARGE_TICKS);
  const release = frameAtTick(spell.release);
  const footprint = spell.range;
  const target: Vec3 = [0, 1.12, 9.6];
  const approach = [
    cue(0, 'Gather charge', 'cast', 0), cue(7, 'Lane warning', 'tell'),
    cue(chargeReady, 'Charge ready', 'cast', CHARGE_TICKS), cue(release, 'Discharge', 'travel', spell.release),
  ];
  return study({
    id: spell.id, label: spell.label, family: 'spells', status: 'playable', target, directional: true,
    frames: Math.max(frameAtTick(spell.duration), release + 17),
    cues: [
      ...approach,
      cue(release, 'Terminal response', 'impact', spell.release), cue(release + 10, 'Decay', 'aftermath'),
    ],
    variants: [
      { id: 'target', label: 'Hit a creature' },
      { id: 'wall', label: 'Stop at a wall', target: [0, 1.12, 7.2] },
      { id: 'receiver', label: 'Spellcraft Yard receiver', target: [0, 1.12, 6.8] },
      { id: 'open-range', label: 'Dissipate at full range', target: [0, 1.12, footprint],
        cues: [...approach, cue(release + 1, 'Open-range dissipation', 'aftermath'), cue(release + 10, 'Decay', 'aftermath')] },
    ],
    actor: {
      species: 'traveler', clip: 'cast-charge',
      segments: [{ clip: 'cast-release', start: chargeReady, keys: [[chargeReady, 0], [release, 9], [release + 16, 26]] }],
    },
    draw(ctx) {
      const { frame, target: point, anchors, variant } = ctx;
      const liveFrom = mix(anchors.hand, anchors.offHand, .38);
      if (frame < release) {
        const t = progress(frame, 0, release);
        gathering(ctx, liveFrom, t, palette);
        if (frame >= 7) aimTell(ctx, ctx.origin, point, t);
        if (frame >= chargeReady) orbitingTiles(ctx, 'cast', liveFrom, t, .46, palette, .16, .8);
      }
      const atRelease = ctx.atFrame(release);
      const from = mix(atRelease.hand, atRelease.offHand, .38);
      const age = frame - release;
      if (age >= 0 && age < 9) lightningArc(ctx, from, point, age / 9);
      muzzle(ctx, from, point, age / 6, palette);
      if (age < 0 || age >= 16) return;
      const t = age / 16;
      const facing = forwardBetween(from, point);
      if (variant.id === 'receiver') return receiverGlyph(ctx, point, t, palette);
      if (variant.id === 'open-range') return dissipate(ctx, point, facing, t, palette);
      if (age > 6) dissipate(ctx, point, facing, (age - 6) / 10, palette);
      if (variant.id === 'wall') return wallContact(ctx, point, facing, t, palette);
      sparkBurst(ctx, 'impact', point, t, palette, 1.42, 14);
    },
  });
}

function faultBoundary(ctx: EffectContext, center: Vec3, radius: number, t: number, impact: boolean) {
  const color = impact ? 0xffcc79 : 0xf9ce94;
  const phase = impact ? 'impact' : 'tell';
  const alpha = impact ? Math.max(0, .91 * (1 - t)) : .56 + t * .26;
  ring(ctx, phase, center, radius, 0x5a3529, .13, alpha, 20);
  ring(ctx, phase, center, radius, color, .059, alpha, 20);
  for (let index = 0; index < 10; index++) {
    const angle = tau * index / 10;
    const direction: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
    const at = local(center, direction, 0, .016, radius - .18);
    stroke(ctx, phase, [local(at, direction, -.16, 0), local(at, direction, 0, 0, -.24),
      local(at, direction, .16, 0)], color, .063, alpha * .89, 'ground');
  }
}

function risingFault(ctx: EffectContext, at: Vec3, radius: number, t: number) {
  const palette = spellPalette['fault-ring'];
  const count = ctx.reduced ? 9 : 15;
  for (let index = 0; index < count; index++) {
    const angle = tau * index / count;
    const direction: Vec3 = [Math.sin(angle), 0, Math.cos(angle)];
    const rise = Math.min(1, t * 8 + .25) * Math.sin((1 - t) * 2);
    const p = local(at, direction, 0, 0, (radius - .68 - (index % 3) * .15) * (.74 + t * .22));
    const width = .18 + (index % 3) * .045;
    const left = local(p, direction, -width, .02);
    const right = local(p, direction, width, .02, -.14);
    const crest = local(p, direction, .014, rise * (.53 + (index % 3) * .18), -.24);
    const brow = local(crest, direction, .15, -.08, -.11);
    fill(ctx, 'impact', [left, crest, brow, right], palette[0], (1 - t) * .93);
    fill(ctx, 'impact', [left, local(p, direction, -.11, rise * .39, -.14), crest, brow], palette[1], (1 - t) * .94);
    stroke(ctx, 'impact', [left, crest, brow], palette[2], .045, (1 - t) * .91);
    stroke(ctx, 'aftermath', [p, local(at, direction, .19, .022, radius * .40), local(at, direction, 0, .022, radius * .18)],
      palette[0], .09, (1 - t) * .78, 'ground');
  }
}

function faultRing() {
  const spell = getSpell('fault-ring'), palette = spellPalette[spell.id];
  const release = frameAtTick(spell.release);
  const aftermath = release + frameAtTick(32);
  return study({
    id: spell.id, label: spell.label, family: 'spells', status: 'playable',
    frames: Math.max(frameAtTick(spell.duration), aftermath + 1), radius: spell.range, directional: true,
    cues: [
      cue(0, 'Gather', 'cast', 0), cue(6, 'Fault boundary', 'tell'),
      cue(release, 'Ground contact', 'impact', spell.release), cue(release + 7, 'Fracture decay', 'aftermath'),
    ],
    actor: { species: 'traveler', clip: spell.clip }, target: [0, 0, 0],
    variants: [
      { id: 'ground', label: 'Empty ground' },
      { id: 'targets', label: 'Creature inside radius', target: [1.26, .25, 1.62] },
      { id: 'receiver', label: 'Spellcraft Yard receiver', target: [0, .25, 2.12] },
    ],
    draw(ctx) {
      const { frame, origin, target, anchors, variant } = ctx;
      const center = onFloor(origin);
      if (frame < release) {
        gathering(ctx, mix(anchors.hand, anchors.offHand, .5), progress(frame, 0, release), palette);
        if (frame >= 6) faultBoundary(ctx, center, spell.range, progress(frame, 6, release), false);
        return;
      }
      if (frame >= aftermath) return;
      const t = progress(frame, release, aftermath);
      faultBoundary(ctx, center, spell.range, t, true);
      risingFault(ctx, center, spell.range, t);
      if (variant.id === 'receiver') receiverGlyph(ctx, target, t, palette);
      if (variant.id === 'targets') sparkBurst(ctx, 'impact', target, t, palette, .86, 10, true);
    },
  });
}

function ribbon(ctx: EffectContext, start: Vec3, end: Vec3, pulse: number, alpha: number) {
  const dir = forwardBetween(start, end);
  const [shade, color, light] = spellPalette['sunthread-beam'];
  const edge = .13 + (1 - pulse) * .11;
  fill(ctx, 'travel', [local(start, dir, -edge, 0), local(end, dir, -edge, 0),
    local(end, dir, edge, 0), local(start, dir, edge, 0)], shade, alpha * .72);
  fill(ctx, 'travel', [offset(start, 0, -.09), offset(end, 0, -.11),
    offset(end, 0, .11), offset(start, 0, .09)], color, alpha * .79);
  stroke(ctx, 'travel', [start, end], light, .09, alpha);
  for (const side of [-1, 1]) {
    const begin = local(start, dir, side * edge, .03);
    const finish = local(end, dir, side * edge, .03);
    stroke(ctx, 'travel', [begin, mix(begin, finish, .64), finish], color, .051, alpha * .89);
  }
  const needle = mix(start, end, pulse);
  facetedCore(ctx, 'travel', needle, dir, .18, .34, [shade, color, light], alpha);
}

function beamOutcome(ctx: EffectContext, target: Vec3, dir: Vec3, pulse: number) {
  const palette = spellPalette['sunthread-beam'];
  if (ctx.variant.id === 'wall') return wallContact(ctx, target, dir, pulse, palette);
  if (ctx.variant.id === 'receiver') return receiverGlyph(ctx, target, pulse, palette);
  if (ctx.variant.id === 'open-range') return dissipate(ctx, target, dir, pulse, palette);
  sparkBurst(ctx, 'impact', target, pulse, palette, .70, 9);
}

function sunthreadBeam() {
  const spell = getSpell('sunthread-beam');
  const cutoff = frameAtTick(spell.duration), interruptedAt = frameAtTick(38);
  const pulseTicks = [0, BEAM_PULSE_TICKS, BEAM_PULSE_TICKS * 2, BEAM_PULSE_TICKS * 3];
  const pulseFrames = pulseTicks.map(frameAtTick);
  const pulseCues = pulseTicks.slice(1).map((tick, index) => cue(frameAtTick(tick), `Contact pulse ${index + 2}`, 'impact', tick));
  const startCues = [
    cue(frameAtTick(spell.release), 'Channel starts', 'cast', spell.release),
    cue(frameAtTick(spell.release), 'Initial contact', 'impact', spell.release),
  ];
  const target: Vec3 = [0, 1.12, 8.8];
  return study({
    id: spell.id, label: spell.label, family: 'spells', status: 'playable', target, directional: true,
    frames: cutoff + 10,
    cues: [...startCues, ...pulseCues, cue(cutoff, 'Release channel', 'aftermath', spell.duration)],
    variants: [
      { id: 'target', label: 'Hit a creature' },
      { id: 'wall', label: 'Stop at a wall', target: [0, 1.12, 7.2] },
      { id: 'receiver', label: 'Spellcraft Yard receiver', target: [0, 1.12, 6.3] },
      { id: 'open-range', label: 'Dissipate at full range', target: [0, 1.12, spell.range],
        cues: [startCues[0], ...pulseTicks.slice(1).map((tick, index) => cue(frameAtTick(tick), `Beam pulse ${index + 2}`, 'travel', tick)),
          cue(cutoff, 'Release channel', 'aftermath', spell.duration)] },
      { id: 'interrupted', label: 'Interrupted channel', target, frames: interruptedAt + 14,
        cues: [...startCues, ...pulseCues.filter(({ frame }) => frame < interruptedAt),
          cue(interruptedAt, 'Channel interruption', 'impact', 38), cue(interruptedAt + 6, 'Residue', 'aftermath')],
        actor: { species: 'traveler', clip: spell.clip,
          segments: [{ clip: 'cast-interrupt', start: interruptedAt, keys: [[interruptedAt, 7], [interruptedAt + 13, 23]] }] } },
    ],
    actor: { species: 'traveler', clip: spell.clip },
    draw(ctx) {
      const { frame, target: end, variant, anchors } = ctx;
      const palette = spellPalette[spell.id];
      const from = mix(anchors.hand, anchors.offHand, .36);
      const direction = forwardBetween(from, end);
      const interrupted = variant.id === 'interrupted';
      const limit = interrupted ? interruptedAt : cutoff;
      if (frame < limit) {
        const current = pulseFrames.reduce((last, start, index) => frame >= start ? index : last, 0);
        const t = progress(frame, pulseFrames[current], pulseFrames[current + 1] ?? cutoff);
        ribbon(ctx, from, end, t, ctx.reduced ? .84 : .96 - .10 * t);
        facetedCore(ctx, 'cast', from, direction, .26, .20, palette, .95);
        beamOutcome(ctx, end, direction, t);
        return;
      }
      const t = (frame - limit) / (interrupted ? 13 : 9);
      if (t >= 1) return;
      const flicker = mix(from, end, interrupted ? .2 * (1 - t) : .55 * (1 - t));
      stroke(ctx, 'aftermath', [from, flicker], enamel[1], .12, (1 - t) * .68);
      if (interrupted) sparkBurst(ctx, 'impact', from, t, palette, .69, 9);
      dissipate(ctx, from, direction, t, palette);
    },
  });
}

export const fieldSpellStudies = [ridgeLightning(), faultRing(), sunthreadBeam()];
