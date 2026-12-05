import { creatureClip, type SpeciesId } from '../creatures/catalog';
import { FRONTIER_ATTACKS, WARDEN_ATTACK } from '../free-roam/sim/attackTiming';
import { clamp, fill, mix, offset, ring, shards, stroke } from './art';
import { crossedSparks, grit, groundContact, smallGlint } from './attacksArt';
import { chipWake, groundTell, jawLines, wardenCrescent } from './enemiesArt';
import { cue, frameAtTick, study, type ActorSpec, type EffectContext, type Vec3 } from './model';

const salt = 0xffefce, amber = 0xf4a552, clay = 0xb9633d, sand = 0xc39560, teal = 0x439f91;
const seaGlass = 0xbbfff2;

type EnemyStudy = {
  id: string;
  label: string;
  species: 'warden' | 'silt-hound' | 'shardback';
  tick: number;
  reach: number;
  halfAngle: number;
  point: Vec3;
  actor: (contact: number) => ActorSpec;
  art: (ctx: EffectContext, contact: number, reach: number, halfAngle: number) => void;
};

function liveEnemy({ id, label, species, tick, reach, halfAngle, point, actor, art }: EnemyStudy) {
  const contact = frameAtTick(tick);
  const stand: Vec3 = [point[0], 0, point[2]];
  const evade: Vec3 = [point[0] + .86, 0, point[2] + .05];
  const warning = species === 'warden' ? 'Sweep warning' : species === 'silt-hound' ? 'Lunge warning' : 'Shell warning';
  const impact = species === 'warden' ? 'Sweep contact' : species === 'silt-hound' ? 'Jaw contact' : 'Shell impact';
  const cues = [
    cue(0, warning, 'tell'),
    cue(contact - 3, 'Forward commitment', 'travel'),
    cue(contact, impact, 'impact', tick),
    cue(contact + 5, 'Recovery', 'aftermath'),
  ];
  return study({
    id, label, family: 'enemies', status: 'playable', frames: contact + 27,
    actor: actor(contact), target: point, directional: true, radius: reach,
    targetActor: { species: 'traveler', clip: 'flinch', position: stand, start: contact },
    variants: [
      { id: 'hit', label: 'Hit' },
      { id: 'evaded', label: 'Evaded',
        targetActor: { species: 'traveler', clip: 'dodge-left', position: evade, start: Math.max(0, contact - 7), travel: true },
        ...(species === 'warden' ? { cues: cues.map((entry) => entry.phase === 'impact'
          ? cue(entry.frame, 'Sweep passes clear', 'travel', entry.sourceTick) : entry) } : {}),
      },
    ],
    cues,
    draw(ctx) {
      groundTell(ctx, reach, halfAngle, contact, species === 'silt-hound' ? 'hound' : species);
      art(ctx, contact, reach, halfAngle);
      if (ctx.variant.id === 'hit') {
        crossedSparks(ctx, ctx.target, (ctx.frame - contact) / 12, clay, salt, species === 'shardback' ? 1.23 : .89);
      }
    },
  });
}

const warden = liveEnemy({
  id: 'cistern-warden-sweep', label: 'Cistern Warden sweep', species: 'warden', tick: WARDEN_ATTACK.contactTick,
  reach: WARDEN_ATTACK.reach, halfAngle: WARDEN_ATTACK.halfAngle, point: [0, 1.04, 1.61],
  actor: (contact) => ({ species: 'warden', clip: 'sweep', keys: [[0, 0], [contact, 10], [contact + 20, 20]] }),
  art(ctx, contact, reach, halfAngle) {
    wardenCrescent(ctx, contact, halfAngle, reach);
    const age = (ctx.frame - contact) / 15;
    grit(ctx, [0, .06, 1.21], age, .77, 0x9c8061);
  },
});

const houndTiming = FRONTIER_ATTACKS['silt-hound'];
const hound = liveEnemy({
  id: 'silt-hound-lunge', label: 'Silt Hound lunge and jaw snap', species: 'silt-hound', tick: houndTiming.contactTick,
  reach: houndTiming.reach, halfAngle: Math.acos(houndTiming.forwardDot), point: [0, .89, 2.18],
  actor: (contact) => ({
    species: 'silt-hound', clip: 'lunge-wind-up',
    keys: [[0, 0], [contact - 4, 22]],
    segments: [
      { clip: 'jaw-snap', start: contact - 3, keys: [[contact - 3, 0], [contact, 9], [contact + 4, 14], [contact + 8, 19]] },
      { clip: 'attack-recovery', start: contact + 9, keys: [[contact + 9, 0], [contact + 26, 24]] },
    ],
  }),
  art(ctx, contact, reach) {
    const surge = (ctx.frame - (contact - 3)) / 8;
    chipWake(ctx, 'travel', mix([0, .04, .4], [0, .04, reach * .78], clamp(surge * 1.3)), surge, 1);
    jawLines(ctx, ctx.atFrame(contact).mouth, (ctx.frame - contact) / 8, true);
    grit(ctx, [0, .04, 1.42], (ctx.frame - contact - 4) / 13, .91);
  },
});

const shardbackTiming = FRONTIER_ATTACKS.shardback;
const shardback = liveEnemy({
  id: 'shardback-charge', label: 'Shardback charge', species: 'shardback', tick: shardbackTiming.contactTick,
  reach: shardbackTiming.reach, halfAngle: Math.acos(shardbackTiming.forwardDot), point: [0, .82, 1.68],
  actor: (contact) => ({
    species: 'shardback', clip: 'shell-raise',
    keys: [[0, 0], [contact - 7, 29]],
    segments: [
      { clip: 'charge', start: contact - 6, keys: [[contact - 6, 0], [contact - 3, 15], [contact - 2, 20]] },
      { clip: 'impact', start: contact - 1, keys: [[contact - 1, 0], [contact, 4], [contact + 11, 20]] },
      { clip: 'charge-recovery', start: contact + 12, keys: [[contact + 12, 0], [contact + 27, 24]] },
    ],
  }),
  art(ctx, contact, reach) {
    const rise = ctx.frame / contact;
    if (rise < .68) {
      for (const side of [-1, 1]) {
        smallGlint(ctx, 'tell', offset(ctx.anchors.root, side * .42, 1.0 + .37 * rise, -.18), .11 + .08 * rise, amber, .52);
      }
    }
    const surge = (ctx.frame - (contact - 3)) / 6;
    chipWake(ctx, 'travel', mix([0, .06, .35], [0, .06, reach * .86], clamp(surge * 1.3)), surge, 1.38);
    const age = (ctx.frame - contact) / 20;
    groundContact(ctx, [0, .04, reach * .83], age, 1.47, true);
    if (age >= 0 && age < 1) {
      shards(ctx, 'impact', [0, .16, reach * .84], age, clay, amber, { count: 11, radius: 1.24, height: .73, size: .16 });
    }
  },
});

function cueFrame(species: SpeciesId, clip: string, name: string) {
  const moment = creatureClip(species, clip).cues.find((entry) => entry.name === name);
  if (!moment) throw new Error(`Missing VFX cue ${species}/${clip}/${name}`);
  return moment.frame;
}

const skitterSnap = cueFrame('salt-skitter', 'warning-snap', 'warning-snap');
const skitter = study({
  id: 'salt-skitter-warning-snap', label: 'Salt Skitter warning snap', family: 'enemies', status: 'library',
  frames: skitterSnap + 17, actor: { species: 'salt-skitter', clip: 'warning-snap' }, target: [0, .29, .72], radius: .83,
  cues: [cue(3, 'Raise claws', 'tell'), cue(skitterSnap, 'Claw snap', 'impact'), cue(skitterSnap + 5, 'Salt scatter', 'aftermath')],
  draw(ctx) {
    if (ctx.frame < skitterSnap) {
      const rise = ctx.frame / skitterSnap;
      for (const side of [-1, 1]) smallGlint(ctx, 'tell', offset(ctx.target, side * .34, rise * .21, -.10), .083, salt, .38 + rise * .43);
    }
    const age = (ctx.frame - skitterSnap) / 9;
    jawLines(ctx, ctx.target, age, false);
    crossedSparks(ctx, ctx.target, age, sand, salt, .59);
    grit(ctx, [0, .05, .53], (ctx.frame - skitterSnap) / 16, .61, 0xe4c79e);
  },
});

const lizardSnap = cueFrame('glass-lizard', 'insect-snap', 'snap-contact');
const lizardBite = study({
  id: 'glass-lizard-insect-snap', label: 'Glass Lizard insect snap', family: 'enemies', status: 'library',
  frames: lizardSnap + 14, actor: { species: 'glass-lizard', clip: 'insect-snap' }, target: [0, .58, .94], radius: .8,
  cues: [cue(2, 'Insect approaches', 'tell'), cue(lizardSnap - 3, 'Snap forward', 'travel'), cue(lizardSnap, 'Insect snap', 'impact')],
  draw(ctx) {
    if (ctx.frame < lizardSnap) {
      const amount = ctx.frame / lizardSnap;
      const at = offset(ctx.target, Math.sin(amount * Math.PI) * .24, (1 - amount) * .37, (1 - amount) * .32);
      smallGlint(ctx, 'tell', at, .081, amber, .83);
      for (const side of [-1, 1]) {
        fill(ctx, 'tell', [at, offset(at, side * .11, .05 + Math.sin(amount * 13) * .025, .045),
          offset(at, side * .092, -.03, .08)], salt, .68);
      }
    }
    const surge = (ctx.frame - (lizardSnap - 3)) / 7;
    if (surge >= 0 && surge < 1) stroke(ctx, 'travel', [offset(ctx.anchors.mouth, 0, 0, -.33), ctx.anchors.mouth, ctx.target],
      seaGlass, .026, (1 - surge) * .71);
    const age = (ctx.frame - lizardSnap) / 8;
    jawLines(ctx, ctx.atFrame(lizardSnap).mouth, age, false);
    crossedSparks(ctx, ctx.target, age, teal, seaGlass, .50);
  },
});

const lizardWarn = cueFrame('glass-lizard', 'tail-warning', 'tail-warning');
const lizardTail = study({
  id: 'glass-lizard-tail-warning', label: 'Glass Lizard tail warning', family: 'enemies', status: 'library',
  frames: lizardWarn + 18, actor: { species: 'glass-lizard', clip: 'tail-warning' }, target: [0, .47, -.89], radius: 1.28,
  cues: [cue(5, 'Fin rises', 'tell'), cue(lizardWarn, 'Tail warning', 'impact'), cue(lizardWarn + 6, 'Tail traces fade', 'aftermath')],
  draw(ctx) {
    if (ctx.frame < lizardWarn) {
      const p = ctx.frame / lizardWarn;
      smallGlint(ctx, 'tell', offset(ctx.anchors.tip, -.03, .12 + .08 * p), .097 + .08 * p, teal, .6);
    }
    const age = (ctx.frame - lizardWarn) / 13;
    if (age < 0 || age > 1) return;
    for (let side = 0; side < (ctx.reduced ? 2 : 4); side++) {
      const angle = .24 + side * .45;
      const sample = ctx.atFrame(lizardWarn - 4 + side).tip;
      const root = offset(sample, -.10 + side * .075, .06 + age * .23, .14);
      const mid = offset(root, -.14 * Math.cos(angle), .29 + age * .15, -.21 - age * .21);
      const tip = offset(root, .07, .47 + age * .15, -.43 - age * .24);
      stroke(ctx, ctx.frame < lizardWarn + 6 ? 'impact' : 'aftermath', [root, mid, tip], side % 2 ? seaGlass : teal, .038, (1 - age) * .69);
    }
  },
});

const thump = cueFrame('dune-hare', 'hind-foot-thump', 'hind-foot-contact');
const secondThump = cueFrame('dune-hare', 'hind-foot-thump', 'second-thump');
const hare = study({
  id: 'dune-hare-thump', label: 'Dune Hare thump', family: 'enemies', status: 'library',
  frames: secondThump + 16, actor: { species: 'dune-hare', clip: 'hind-foot-thump' }, target: [.18, .03, -.31], radius: 1.36,
  cues: [cue(5, 'Hind foot rises', 'tell'), cue(thump, 'First thump', 'impact'), cue(secondThump, 'Second thump', 'impact'),
    cue(secondThump + 6, 'Ground ripples fade', 'aftermath')],
  draw(ctx) {
    if (ctx.frame < thump) {
      stroke(ctx, 'tell', [offset(ctx.target, -.22, 0, .04), offset(ctx.target, 0, 0, -.13), offset(ctx.target, .22, 0, .04)],
        sand, .039, .71, 'ground');
    }
    for (const [frame, power] of [[thump, .98], [secondThump, .73]]) {
      const age = (ctx.frame - frame) / 15;
      if (age >= 0 && age < 1) {
        ring(ctx, 'impact', ctx.target, .18 + age * power, amber, .044, (1 - age) * .79, 10);
        grit(ctx, ctx.target, age, power, sand);
      }
    }
  },
});

const swoop = cueFrame('ridge-kite', 'warning-swoop', 'warning-pass');
const kite = study({
  id: 'ridge-kite-warning-swoop', label: 'Ridge Kite warning swoop', family: 'enemies', status: 'library',
  frames: swoop + 20, actor: { species: 'ridge-kite', clip: 'warning-swoop', travel: true }, target: [.02, .05, 1.86], radius: 2.3,
  cues: [cue(5, 'Approach shadow', 'tell'), cue(swoop - 6, 'Swoop wake', 'travel'),
    cue(swoop, 'Warning pass', 'impact'), cue(swoop + 8, 'Wake clears', 'aftermath')],
  draw(ctx) {
    const flight = offset(ctx.anchors.mouth, 0, .07, -.37);
    const floor = [ctx.anchors.root[0], .031, ctx.anchors.root[2] + .34] as const;
    if (ctx.frame < swoop) {
      fill(ctx, 'tell', [offset(floor, -1.1, 0, -.23), offset(floor, -.31, 0, .24), offset(floor, 0, 0, .31),
        offset(floor, .31, 0, .24), offset(floor, 1.1, 0, -.23), offset(floor, .25, 0, -.05),
        offset(floor, -.25, 0, -.05)], 0x494159, .28, 'ground');
    }
    const air = (ctx.frame - (swoop - 6)) / 20;
    if (air >= 0 && air < 1) {
      for (const side of [-1, 1]) {
        const start = offset(flight, side * 1.20, .11, -.10);
        const bend = offset(flight, side * 1.36, -.01 + air * .28, -.51);
        const end = offset(flight, side * 1.65, -.13 + air * .4, -.91 - air * .42);
        fill(ctx, 'travel', [start, bend, end, offset(bend, side * .17, 0, -.06)], 0x718cba, (1 - air) * .59);
        stroke(ctx, 'travel', [start, bend, end], seaGlass, .030, (1 - air) * .66);
      }
    }
    const age = (ctx.frame - swoop) / 17;
    if (age >= 0 && age <= 1) {
      ring(ctx, 'impact', ctx.target, (.17 + .72 * age), 0x9aafb9, .035, (1 - age) * .63, 10);
      grit(ctx, ctx.target, age, .73, 0xc2b299);
    }
  },
});

export const enemyStudies = [warden, hound, shardback, skitter, lizardBite, lizardTail, hare, kite];
