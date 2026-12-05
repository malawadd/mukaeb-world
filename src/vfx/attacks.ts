import { getClip } from '../character/animations/catalog';
import { FPS } from '../character/animations/model';
import { ATTACK_CONTACT_TICK, ATTACK_TICKS } from '../free-roam/sim/combat';
import { BASIN_SWORD, CISTERN_SWORD } from '../free-roam/sim/attackTiming';
import { actorAt, createAnchorSampler } from './anchors';
import { fill, mix, offset, ring, stroke } from './art';
import { crossedSparks, grit, groundContact, smallGlint, trail, type StrikeLook } from './attacksArt';
import { cue, study, type ActorSpec, type Anchors, type EffectContext, type Vec3 } from './model';

const salt = 0xfff4d8, amber = 0xf2ac58, brass = 0xd58a49, teal = 0x3d9f96, paleTeal = 0xdbfff0;
const blueTeal = 0x76d1cd, terra = 0xc66c42, burnt = 0x9e5135;
const windupColor = 0x633a22;

type Profile = StrikeLook & {
  clip: string;
  label: string;
  contactName?: string;
  ground?: 'foot' | 'target' | 'land';
};

const profiles: readonly Profile[] = [
  { clip: 'sword-slash-out', label: 'Outward slash', color: brass, core: salt, tail: 4, breadth: .64, energy: .88, shape: 'sweep' },
  { clip: 'sword-slash-return', label: 'Return slash', color: teal, core: paleTeal, tail: 5, breadth: .52, energy: .76, shape: 'sweep' },
  { clip: 'sword-combo-finisher', label: 'Combo finisher', color: terra, core: salt, tail: 6, breadth: .94, energy: 1.23, shape: 'sweep', ground: 'foot' },
  { clip: 'sword-thrust', label: 'Thrust', color: blueTeal, core: salt, tail: 5, breadth: .30, energy: .73, shape: 'thrust' },
  { clip: 'sword-heavy-overhead', label: 'Heavy overhead cut', color: burnt, core: amber, tail: 7, breadth: .91, energy: 1.34, shape: 'chop', ground: 'target' },
  { clip: 'sword-spin', label: 'Spin cut', color: brass, core: salt, tail: 10, breadth: .69, energy: 1.02, shape: 'spin', contactName: 'blade-active-start' },
  { clip: 'sword-running-cut', label: 'Running cut', color: teal, core: salt, tail: 6, breadth: .76, energy: .96, shape: 'sweep', ground: 'foot' },
  { clip: 'sword-aerial-cut', label: 'Aerial cut', color: blueTeal, core: paleTeal, tail: 7, breadth: .76, energy: 1.02, shape: 'chop', ground: 'land' },
  { clip: 'sword-riposte', label: 'Riposte', color: brass, core: paleTeal, tail: 4, breadth: .32, energy: .83, shape: 'thrust' },
  { clip: 'guard-shield-bash', label: 'Shield bash', color: teal, core: amber, tail: 6, breadth: .92, energy: 1.04, shape: 'bash', contactName: 'shield-contact' },
  { clip: 'punch', label: 'Punch', color: terra, core: salt, tail: 4, breadth: .45, energy: .66, shape: 'punch', contactName: 'punch-contact' },
];

function steppedThrust(ctx: EffectContext, at: Vec3, age: number, look: StrikeLook) {
  if (age < 0 || age > 1) return;
  const alpha = (1 - age) * .72;
  for (const side of [-1, 1]) {
    const size = .18 + age * .19;
    const middle = offset(at, side * (.12 + size * .6), side * size * .24, .06);
    stroke(ctx, 'impact', [
      offset(middle, -side * size, -.045, -.12),
      middle,
      offset(middle, side * size * .55, .09, .3),
    ], look.core, .029, alpha);
  }
}

function contactPoint(sampled: Anchors, look: StrikeLook, live: boolean): Vec3 {
  if (look.shape === 'bash') return sampled.shield;
  if (look.shape === 'punch') return sampled.hand;
  const point = mix(sampled.hilt, sampled.tip, look.shape === 'thrust' ? .9 : .66);
  if (!live) return point;
  const [x,y,z] = point;
  const clampedX = Math.max(-1.7, Math.min(1.7, x));
  const clampedZ = Math.max(.88, Math.min(2.09, z));
  const distance = Math.hypot(clampedX, clampedZ);
  const scale = Math.min(1, CISTERN_SWORD.reach / distance);
  return [clampedX * scale, y, clampedZ * scale];
}

function windup(ctx: EffectContext, at: number, look: StrikeLook) {
  if (ctx.frame >= at) return;
  const progress = ctx.frame / at;
  const point = look.shape === 'punch' ? ctx.anchors.hand : look.shape === 'bash' ? ctx.anchors.shield : ctx.anchors.tip;
  if (look.shape === 'spin') {
    ring(ctx, 'tell', [0, .03, 0], 2.45, windupColor, .065, .38 + progress * .31, 14);
    ring(ctx, 'tell', [0, .035, 0], 2.45, look.color, .028, .52, 14);
  } else if (look.shape === 'chop') {
    const floor: Vec3 = [0, .035, 1.95];
    fill(ctx, 'tell', [offset(floor, -.63, 0, -.53), offset(floor, .63, 0, -.53),
      offset(floor, .78, 0, .48), offset(floor, -.78, 0, .48)], windupColor, .14 + .18 * progress, 'ground');
    stroke(ctx, 'tell', [offset(floor, -.63, 0, -.53), offset(floor, -.78, 0, .48),
      offset(floor, .78, 0, .48), offset(floor, .63, 0, -.53)], look.color, .042, .68, 'ground');
  }
  smallGlint(ctx, 'tell', point, .095 + look.energy * progress * .10, look.core, .31 + progress * .36);
}

function makeAttack(look: Profile) {
  const clip = getClip(look.clip)!;
  const live = clip.id === 'sword-slash-out';
  const authoredContact = clip.cues.find(({ name }) => name === (look.contactName ?? 'blade-contact'));
  if (!authoredContact) throw new Error(`Missing contact cue for ${clip.id}`);
  const contact = live ? Math.round(ATTACK_CONTACT_TICK * FPS / 60) : authoredContact.frame;
  const activeEnd = clip.cues.find(({ name }) => name === 'blade-active-end')?.frame ?? contact + (live ? 2 : 4);
  const end = live ? Math.round(ATTACK_TICKS * FPS / 60) : clip.frames;
  const start = Math.max(1, contact - (look.shape === 'chop' ? 5 : 4));
  const landing = look.ground === 'land' ? clip.cues.find(({ name }) => name === 'land')!.frame : undefined;
  const actor: ActorSpec = live
    ? { species: 'traveler', clip: clip.id, keys: [[0, 0], [contact, authoredContact.frame], [end, clip.frames]] }
    : { species: 'traveler', clip: clip.id, travel: clip.travel.length > 0 };
  const anchors = createAnchorSampler();
  const target = contactPoint(anchors.sample(actorAt(actor, contact, [0, 0, 0])), look, live);
  anchors.destroy();
  const settle = Math.max(activeEnd + 2, (landing ?? 0) + 1);
  const cues = [
    cue(0, 'Anticipation', 'tell'),
    cue(start, 'Weapon trail', 'travel'),
    cue(contact, 'Contact timing', 'impact', live ? ATTACK_CONTACT_TICK : undefined),
    ...(landing ? [cue(landing, 'Landing', 'aftermath')] : []),
    cue(settle, 'Settle', 'aftermath'),
  ];
  return study({
    id: clip.id, label: look.label, family: 'attacks', status: live ? 'playable' : 'library',
    frames: Math.max(end, settle + 10, (landing ?? contact) + (look.ground ? 20 : 13)),
    actor, target,
    directional: true,
    radius: live ? BASIN_SWORD.reach : look.shape === 'spin' ? 3 : 2.5,
    variants: [{ id: 'hit', label: 'Contact' }, { id: 'whiff', label: 'Whiff',
      cues: cues.map((entry) => entry.phase === 'impact' ? cue(entry.frame, 'Passes clear', 'travel', entry.sourceTick) : entry) }],
    cues,
    draw(ctx) {
      windup(ctx, start, look);
      trail(ctx, start, activeEnd, look);
      const impactAge = (ctx.frame - contact) / 10;
      if (ctx.variant.id !== 'whiff') {
        crossedSparks(ctx, ctx.target, impactAge, look.color, look.core, look.energy);
        if (look.shape === 'thrust') steppedThrust(ctx, ctx.target, impactAge, look);
      }
      if (look.ground === 'target') groundContact(ctx, ctx.target, (ctx.frame - contact) / 19, 1.15, true);
      if (look.ground === 'foot') groundContact(ctx, offset(ctx.anchors.root, 0, 0, .73), (ctx.frame - contact) / 15, .71);
      if (landing) groundContact(ctx, [0, 0, .39], (ctx.frame - landing) / 18, 1.12, true);
      if (!look.ground) grit(ctx, ctx.atFrame(activeEnd).tip, (ctx.frame - settle) / 9, .28, look.color);
    },
  });
}

export const playerAttackStudies = profiles.map(makeAttack);
