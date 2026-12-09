import { getClip } from '../character/animations/catalog';
import { jointChannels, unitScale, type Joint, type ResolvedPose, type Vec3 } from '../character/animations/model';
import type { StageActor, StageFrame } from '../creatures/encounterModel';
import { mix, offset } from '../vfx/art';
import { segmentContact } from './contactGeometry';
import { bodyBounds, shieldBounds, sockets } from './contacts';
import { ease } from './posePaths';
import { sampleCombatPose } from './poses';
import { footSoleOffset } from './sockets';
import type { TrialAction, TrialFighter } from './trialSim';

const playerScale = .89;
const dadScale = .76;

function elastic(id: string, frame: number) {
  const clip = getClip(id)!;
  return sampleCombatPose(clip, frame, 'elastic');
}

function blendJoint(from: Joint, to: Joint, weight: number): Joint {
  return { position: mix(from.position, to.position, weight), rotation: mix(from.rotation, to.rotation, weight),
    meshScale: mix(from.meshScale ?? unitScale, to.meshScale ?? unitScale, weight) };
}

function blendPose(from: ResolvedPose, to: ResolvedPose, weight: number) {
  if (weight <= 0) return from;
  if (weight >= 1) return to;
  const pose = { ...to };
  for (const channel of jointChannels) pose[channel] = blendJoint(from[channel], to[channel], weight);
  pose.turn = from.turn + (to.turn - from.turn) * weight;
  return pose;
}

function nudge(joint: Joint, position: Vec3, rotation: Vec3 = [0, 0, 0]): Joint {
  return { ...joint, position: offset(joint.position, ...position), rotation: offset(joint.rotation, ...rotation) };
}

function centeredShield(pose: ResolvedPose) {
  return { ...pose, leftHand: nudge(pose.leftHand, [.36, -.12, -.76], [.06, .09, -.04]) };
}

function stance(phase: number, tick: number, guard: number, dad: boolean): ResolvedPose {
  const breath = Math.sin(tick * (dad ? .066 : .103));
  const ready = elastic('sword-ready', (tick * .4) % 36);
  const resting = dad ? {
    ...ready,
    body: nudge(ready.body, [-.05, -.055, -.06], [-.04, .07, .035]),
    leftFoot: nudge(ready.leftFoot, [-.11, 0, .04]), rightFoot: nudge(ready.rightFoot, [.10, 0, -.10]),
    rightHand: nudge(ready.rightHand, [.07, .04, -.12], [-.08, -.07, -.10]),
  } : {
    ...ready,
    body: nudge(ready.body, [breath * .022, breath * .029, 0], [breath * .027, 0, -.025]),
    leftHand: nudge(ready.leftHand, [.18, breath * .025 - .05, .14], [.05, -.12, .19]),
  };
  return guard > 0 && !dad ? blendPose(resting, centeredShield(elastic('guard-hold', phase * 12 % 32)), ease(guard)) : resting;
}

function actionFrame(action: TrialAction) {
  const clip = getClip(action.id)!;
  const opening = action.id === 'sword-slash-return' ? 5 : 0;
  const contact = action.contact;
  const cue = clip.cues.find(({ name }) => name === 'blade-contact')?.frame;
  if (contact === undefined || cue === undefined) return clip.frames * Math.min(1, action.age / action.duration);
  if (action.age <= contact) return opening + (cue - opening) * Math.min(1, action.age / contact);
  const recover = Math.min(1, (action.age - contact) / (action.duration - contact));
  return cue + recover * (clip.frames - cue);
}

function swingResponse(pose: ResolvedPose, action: TrialAction) {
  if (action.contact === undefined || !action.result || action.age <= action.contact + 2) return pose;
  const progress = (action.age - action.contact - 2) / (action.duration - action.contact - 2);
  const wave = Math.sin(Math.PI * Math.min(1, progress));
  const deflected = action.result === 'block' || action.result === 'parry';
  const carries = action.result === 'whiff' || action.result === 'evade';
  const reach = (deflected ? -.36 : carries ? .19 : -.13) * wave;
  const rise = (deflected ? .18 : carries ? -.07 : .06) * wave;
  const tilt = (deflected ? -.14 : carries ? .08 : -.04) * wave;
  return { ...pose, rightHand: nudge(pose.rightHand, [0, rise, reach], [tilt, 0, 0]),
    body: nudge(pose.body, [0, rise * .2, reach * .32], [tilt, 0, 0]),
    rightCoat: nudge(pose.rightCoat, [0, 0, 0], [tilt * -.8, 0, 0]) };
}

function actionPose(action: TrialAction, base: ResolvedPose, dad: boolean) {
  const pose = elastic(action.id, actionFrame(action));
  const time = action.age / action.duration;
  let next = pose;
  if (action.id === 'flinch') {
    const reset = elastic('flinch', 0);
    next = { ...base, face: time < .78 ? 'hurt' : base.face };
    const recoil = dad ? .94 : 1.18;
    for (const channel of jointChannels) {
      const from = reset[channel], to = pose[channel], rest = base[channel];
      const delta = (a: Vec3, b: Vec3): Vec3 => [(a[0] - b[0]) * recoil, (a[1] - b[1]) * recoil, (a[2] - b[2]) * recoil];
      next[channel] = nudge(rest, delta(to.position, from.position), delta(to.rotation, from.rotation));
    }
  }
  if (action.id === 'guard-block-recoil') next = centeredShield(pose);
  if (dad && action.id === 'sword-heavy-overhead') {
    const crosses = ease(time * 3) * (1 - ease((time - .70) / .30));
    next = { ...next, rightHand: nudge(next.rightHand, [-.56 * crosses, 0, 0]) };
  }
  if (action.id === 'sword-riposte') {
    const drive = ease(time * 3) * (1 - ease((time - .43) / .40));
    next = { ...next, rightHand: nudge(next.rightHand, [-.40 * drive, .04 * drive, -.12 * drive]) };
  }
  if (!dad && action.id === 'sword-slash-out') {
    const drive = Math.sin(Math.PI * time) ** 2;
    next = { ...next, body: nudge(next.body, [-.05 * drive, -.08 * drive, .12 * drive], [.07 * drive, 0, -.04 * drive]),
      leftHand: nudge(next.leftHand, [-.14 * drive, .03 * drive, -.07 * drive]),
      leftFoot: nudge(next.leftFoot, [-.04 * drive, 0, .12 * drive]),
    };
  }
  return blendPose(swingResponse(next, action), base, ease((time - .82) / .18));
}

function strideFoot(foot: Joint, distance: number, dx: number, dz: number, scale: number, weight: number, step: number) {
  const phase = ((distance / step) % 1 + 1) % 1;
  const planted = .58;
  const span = step * planted / scale;
  const cadence = (phase - planted) / (1 - planted);
  const advance = phase <= planted ? span / 2 - phase * step / scale : span * (ease(cadence) - .5);
  const lift = phase <= planted ? 0 : Math.sin(cadence * Math.PI) * .24;
  const before = footSoleOffset(foot);
  const next = nudge(foot, [dx * advance * weight, lift * weight, dz * advance * weight], [dz * lift * .5 * weight, 0, -dx * lift * .5 * weight]);
  const after = footSoleOffset(next);
  return nudge(next, [before[0] - after[0], before[1] - after[1], before[2] - after[2]]);
}

function footwork(pose: ResolvedPose, fighter: TrialFighter, yaw: number, dad: boolean, scale: number) {
  const { vx, vz, phase, action } = fighter;
  const speed = Math.hypot(vx, vz);
  if (speed < .0005 || action?.id.startsWith('dodge-')) return pose;
  const weight = ease(speed / .029) * (action?.contact === undefined ? 1 : .65);
  const dx = (vx * Math.cos(yaw) - vz * Math.sin(yaw)) / speed;
  const dz = (vx * Math.sin(yaw) + vz * Math.cos(yaw)) / speed;
  const step = dad ? 1.17 : 1.05;
  const support = Math.cos(phase / step * Math.PI * 2);
  return {
    ...pose,
    leftFoot: strideFoot(pose.leftFoot, phase, dx, dz, scale, weight, step),
    rightFoot: strideFoot(pose.rightFoot, phase + step / 2, dx, dz, scale, weight, step),
    body: nudge(pose.body, [(.055 * support + .10 * dx) * weight, -.035 * Math.abs(support) * weight, .08 * dz * weight],
      [.12 * dz * weight, 0, -(.13 * dx + .048 * support) * weight]),
    leftCoat: nudge(pose.leftCoat, [0, 0, 0], [.09 * dz * weight, 0, -.11 * dx * weight]),
    rightCoat: nudge(pose.rightCoat, [0, 0, 0], [.12 * dz * weight, 0, -.08 * dx * weight]),
  };
}

export function trialActor(fighter: TrialFighter, role: 'player' | 'dad'): StageActor {
  const dad = role === 'dad';
  const scale = dad ? dadScale : playerScale;
  const { x, z, yaw, phase, guard, motionTick, action, previousAction, transitionAge } = fighter;
  const base = stance(phase, motionTick, guard, dad);
  let pose = action ? actionPose(action, base, dad) : base;
  if (previousAction && transitionAge < 5) {
    pose = blendPose(actionPose(previousAction, base, dad), pose, ease(transitionAge / 5));
  } else if (action && transitionAge < 4) {
    pose = blendPose(base, pose, ease(transitionAge / 4));
  }
  pose = footwork(pose, fighter, yaw, dad, scale);
  pose = { ...pose, sword: 'hand', shield: dad ? 'none' : 'hand' };
  const actionKey = (entry: TrialAction | null | undefined) => entry &&
    `${entry.id}:${entry.age}:${entry.duration}:${entry.contact ?? ''}:${entry.result ?? ''}`;
  const poseKey = [role, motionTick, phase, guard, fighter.vx, fighter.vz, actionKey(action),
    transitionAge < 5 ? `${transitionAge}/${actionKey(previousAction) ?? ''}` : ''].join('/');
  return { id: role, species: 'traveler', clip: action?.id ?? 'sword-ready', frame: action ? actionFrame(action) : 0,
    position: [x, 0, z], direction: yaw * 4 / Math.PI, scale, wardrobe: dad ? 'father' : undefined, pose, poseKey };
}

export function trialContact(attacker: StageActor, target: StageActor, defending: boolean) {
  const blade = sockets(attacker);
  if (!blade) return;
  const sweep = { from: blade.bladeBase, to: blade.tip, radius: .08 * (attacker.scale ?? 1) };
  const shield = defending ? shieldBounds(target) : undefined;
  const guard = shield && segmentContact(sweep, shield);
  const body = bodyBounds(target).flatMap((bounds) => segmentContact(sweep, bounds) ?? []).sort((a, b) => a.entry - b.entry)[0];
  if (guard && (!body || guard.entry <= body.entry)) return { kind: 'block' as const, at: guard.at };
  if (body) return { kind: 'hit' as const, at: body.at };
}

export function trialStage(actors: readonly StageActor[], direction = 1.5): StageFrame {
  const [player, dad] = actors;
  const [ax, , az] = player.position, [bx, , bz] = dad.position;
  const width = Math.max(8.65, Math.hypot(ax - bx, az - bz) * 1.08 + 3.4);
  return { actors, direction, center: [(ax + bx) * .5, (az + bz) * .5],
    view: { width, height: Math.max(5.4, width * .63), targetY: 1.16 },
    props: [{ kind: 'lantern', position: [-2.5, 0, .2] }, { kind: 'salt', position: [1.64, 0, .35] },
      { kind: 'salt', position: [1.64, 0, 2.28] }], effects: [], vfx: [] };
}
