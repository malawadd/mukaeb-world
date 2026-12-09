import type { StageActor, StageFrame } from '../creatures/encounterModel';
import { createAnchorSampler } from '../vfx/anchors';
import { offset } from '../vfx/art';
import type { Vec3 } from '../vfx/model';
import { segmentContact, sized, yawBounds, type Bounds, type Sweep } from './contactGeometry';
import type { StrikeBeat } from './scenes';
import { sampleCombatSockets } from './sockets';

type RigAnchors = ReturnType<typeof createAnchorSampler>;
export type Outcome = 'hit' | 'block' | 'parry' | 'cover' | 'whiff';
export type StrikeResult = { beat: StrikeBeat; frame: number; sampleFrame?: number; outcome: Outcome; at?: Vec3 };
export const outcomeLabel: Record<Outcome, string> = { hit: 'Hit', block: 'Blocked', parry: 'Parried', cover: 'Stopped by cover', whiff: 'Whiff' };

export function actorGap(actors: StageFrame['actors'], targetId: string | undefined) {
  const player = actors.find(({ id }) => id === 'player');
  const target = actors.find(({ id }) => id === targetId);
  if (player && target) return Math.hypot(player.position[0] - target.position[0], player.position[2] - target.position[2]);
}

export function sockets(actor: StageActor) {
  return actor.pose && sampleCombatSockets(actor.pose, {
    position: actor.position, yaw: actor.direction * Math.PI / 4, scale: actor.scale,
  });
}

const creatureSizes: Partial<Record<StageActor['species'], { center: Vec3; half: Vec3 }>> = {
  'silt-hound': { center: [0, .70, 0], half: [.48, .54, .95] },
  shardback: { center: [0, .72, -.04], half: [.68, .65, .98] },
  'ridge-kite': { center: [0, .67, 0], half: [.40, .37, .44] },
  warden: { center: [0, 1.17, 0], half: [.66, .97, .40] },
};

export function bodyBounds(actor: StageActor): Bounds[] {
  const scale = actor.scale ?? 1;
  const pose = sockets(actor);
  if (pose) {
    const axes = [pose.bodyX, pose.bodyY, pose.bodyZ] as const;
    const torso = offset(offset(pose.cube, ...sized(pose.bodyY, -1.245 * scale)), ...sized(pose.bodyZ, .16 * scale));
    return [{ center: pose.cube, axes, half: sized([.825, .825, .825], scale) },
      { center: torso, axes, half: sized([.32, .36, .31], scale) }];
  }
  const size = creatureSizes[actor.species] ?? { center: [0, .46, 0] as Vec3, half: [.42, .42, .55] as Vec3 };
  return [yawBounds(offset(actor.position, ...sized(size.center, scale)), sized(size.half, scale), actor.direction)];
}

export function shieldBounds(actor: StageActor): Bounds | undefined {
  const pose = sockets(actor);
  if (pose && actor.pose?.shield === 'hand') {
    return { center: pose.shield, axes: [pose.shieldX, pose.shieldY, pose.shieldNormal], half: sized([.44, .49, .09], actor.scale ?? 1) };
  }
}

export function wallBounds(props: StageFrame['props']) {
  return props.filter(({ kind }) => kind === 'wall').map(({ position, direction = 0 }) => {
    const turn = direction * Math.PI / 4;
    return yawBounds(offset(position, Math.sin(turn) * .16, .995, Math.cos(turn) * .16), [1.11, .995, .23], direction);
  });
}

export function attackSweep(beat: StrikeBeat, actor: StageActor, rigs: RigAnchors): Sweep | undefined {
  const pose = sockets(actor);
  const scale = actor.scale ?? 1;
  if (pose) {
    if (beat.kind === 'blade' && actor.pose?.sword === 'hand') return { from: pose.bladeBase, to: pose.tip, radius: .09 * scale };
    if (beat.kind === 'shield' && actor.pose?.shield === 'hand') return { from: pose.shield, to: pose.shield, radius: .34 * scale };
    if (beat.kind === 'fist') return { from: pose.hand, to: pose.fist, radius: .14 * scale };
    return;
  }
  const anchor = rigs.sample(actor);
  if (actor.species === 'warden') return { from: anchor.hilt, to: anchor.tip, radius: beat.radius ?? .24 };
  const forward = actor.species === 'shardback'
    ? rigs.point(actor, ['shell'], [0, 0, .65]) ?? anchor.mouth
    : actor.species === 'ridge-kite' ? anchor.footLeft : anchor.mouth;
  return { from: forward, to: forward, radius: beat.radius ?? .26 };
}

function resolveAt(beat: StrikeBeat, stage: StageFrame, rigs: RigAnchors) {
  const attacker = stage.actors.find(({ id }) => id === beat.attacker);
  const target = stage.actors.find(({ id }) => id === beat.target);
  if (!attacker || !target) return;
  const sweep = attackSweep(beat, attacker, rigs);
  if (!sweep) return;
  const shape = sweep;
  const shield = beat.defense === 'guard' || beat.defense === 'parry' ? shieldBounds(target) : undefined;
  const contacts: { outcome: Outcome; at: Vec3; entry: number }[] = [];
  function check(bounds: Bounds, outcome: Outcome) {
    const contact = segmentContact(shape, bounds);
    if (contact) contacts.push({ ...contact, outcome });
  }
  for (const cover of wallBounds(stage.props)) check(cover, 'cover');
  if (shield) check(shield, beat.defense === 'parry' ? 'parry' : 'block');
  for (const body of bodyBounds(target)) check(body, 'hit');
  return contacts.sort((a, b) => a.entry - b.entry)[0];
}

export function resolveStrike(beat: StrikeBeat, stageAt: (frame: number) => StageFrame, rigs: RigAnchors): StrikeResult {
  // Sample weapon and opponent together so a fast tip or a moving shield cannot skip contact.
  for (let t = beat.active[0]; t <= beat.active[1]; t += .25) {
    const contact = resolveAt(beat, stageAt(t), rigs);
    if (contact) return { beat, frame: Math.ceil(t), sampleFrame: t, outcome: contact.outcome, at: contact.at };
  }
  return { beat, frame: beat.cue, outcome: 'whiff' };
}
