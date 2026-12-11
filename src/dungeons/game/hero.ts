import * as T from 'three';
import { getClip } from '../../character/animations/catalog';
import type { ResolvedPose } from '../../character/animations/model';
import { attachAnimationRig } from '../../character/animations/rig';
import type { MukaebAppearance } from '../../character/appearance';
import { createMukaeb } from '../../character/rig/character';
import { moves } from '../../combat-motion/combos/sequence';
import { blendPose } from '../../combat-motion/curves';
import { sampleCombatPose } from '../../combat-motion/poses';
import { sampleCombatSockets } from '../../combat-motion/sockets';
import { charm } from '../../workshop/hands/charms';
import { makeMoveEffects } from '../../workshop/hands/effects';
import { pulse, ribbon, type Tick } from '../../workshop/hands/effects/flow';
import { group } from '../../workshop/hands/forms';
import { mitt } from '../../workshop/hands/mitts';
import { poseAt } from '../../workshop/hands/motion';
import type { GearId } from '../catalog';
import type { GameState, Move } from './model';

const { smoothstep } = T.MathUtils;
const sample = (id: string, time: number) => sampleCombatPose(getClip(id)!, time, 'elastic');
type Frame = ReturnType<typeof poseAt>;

function action(move: Move, gear: GearId, idle: Frame) {
  const t = Math.min(1, move.age / move.length);
  if (move.clip) {
    const m = moves[move.clip];
    const pose = sample(m.clip!, t * m.length);
    return { ...idle, pose, grip: 1 };
  }
  return { ...poseAt(gear, move.key === 'special' ? 'special' : 'attack', t), grip: 0 };
}

function locomotion(s: GameState) {
  const idle = poseAt(s.gear, s.mode === 'won' ? 'celebrate' : 'idle',
    s.mode === 'won' ? s.resultTime / 1.6 : s.time / 3 % 1);
  const run = sample('run', s.step * 5.34 % 20);
  const amount = smoothstep(s.speed, .08, 4.1);
  const moving = blendPose(idle.pose, run, amount);
  for (const key of ['leftHand', 'rightHand'] as const) {
    moving[key] = { ...moving[key], rotation: idle.pose[key].rotation };
  }
  const base = { ...idle, pose: moving, grip: 0 };
  if (s.mode === 'lost') return { ...base, pose: sample('defeat', s.resultTime * 24) };
  if (s.mode === 'won' && s.resultTime > .18) return { ...idle, grip: 0 };
  if (s.dash > 0) return { ...base, pose: sample('dodge-forward-roll', 30 * (1 - s.dash / .32)) };
  const from = s.previous && s.combo > 0 ? action(s.previous, s.gear, idle) : base;
  const to = s.move ? action(s.move, s.gear, idle) : base;
  const w = s.move ? smoothstep(s.move.age, 0, .145) : smoothstep(.74 - s.combo, 0, .22);
  const pose = blendPose(from.pose, to.pose, w);
  const grip = T.MathUtils.lerp(from.grip, to.grip, w);
  if (s.hurt > 0) {
    const reaction = sample('flinch', (.34 - s.hurt) * 30);
    return { ...to, grip, pose: blendPose(pose, reaction, .67 * Math.sin(s.hurt / .34 * Math.PI)) };
  }
  return { ...to, grip, pose };
}

function swordTrail(root: T.Group, low: boolean) {
  const samples: Tick[] = [];
  let points: T.Vector3[] = [];
  const cache = new Map<string, T.Vector3[]>();
  const fx = { root, low, add: (fn: Tick) => samples.push(fn) };
  ribbon(fx, '#ff9229', '#fff5c9', .265, t => pulse(t, -.21, .01, .23), (out, t, u) => {
    const index = Math.max(0, Math.min(points.length - 1, 20 + (t - (1 - u) * .146) * 96));
    const i = Math.min(points.length - 2, Math.floor(index));
    out.copy(points[i]).lerp(points[i + 1], index - i);
  });
  return (move?: Move) => {
    root.visible = !!move?.clip;
    if (!move?.clip) return;
    const m = moves[move.clip];
    const clip = m.clip!;
    if (!cache.has(clip)) {
      cache.set(clip, Array.from({ length: 42 }, (_, i) => {
        const pose = sample(clip, Math.max(0, m.hits[0] + (i - 20) * m.length / move.length / 96));
        return new T.Vector3(...sampleCombatSockets(pose, { position: [0, 0, 0], yaw: 0 }).tip);
      }));
    }
    points = cache.get(clip)!;
    for (const update of samples) update(move.age - move.hits[0]);
  };
}

export function makeHero(appearance: MukaebAppearance, id: GearId, low: boolean) {
  const rig = createMukaeb(appearance);
  const animation = attachAnimationRig(rig);
  const actor = rig.root.getObjectByName('animation-actor') as T.Group;
  const sword = actor.getObjectByName('drawn-sword')!;
  const wrists = (['left-hand', 'right-hand'] as const).map((name, index) => {
    const socket = actor.getObjectByName(name)!;
    const original = socket.getObjectByName('hand-visual')!;
    const side = index ? 1 : -1;
    const mount = group(socket);
    const gear = group(mount);
    gear.name = 'hand-gear';
    const ornate = charm(gear, id, side);
    const gloved = id !== 'bare' && id !== 'magnet' && !(id === 'cannon' && index);
    const glove = gloved ? mitt(gear, id) : undefined;
    original.visible = id === 'bare';
    return (hand: Frame['hands'][number], grip: number) => {
      const hold = index ? grip : 0;
      const scale = hand.scale * (1 - .26 * hold);
      mount.rotation.set(1.57 * hold, 1.57 * hold, 0);
      gear.scale.set((gloved ? -side : side) * scale, scale, scale);
      if (id === 'bare') original.scale.setScalar(hand.scale);
      glove?.({ ...hand, curl: T.MathUtils.lerp(hand.curl, 1, hold) });
      ornate?.(hand);
    };
  });
  const regular = makeMoveEffects(actor, id, 'attack', low);
  const special = makeMoveEffects(actor, id, 'special', low);
  const arc = swordTrail(group(rig.root), low);
  rig.root.scale.setScalar(.76);
  return { root: rig.root, sample(s: GameState) {
    const { pose, hands, grip } = locomotion(s);
    const [pitch, yaw, roll] = pose.body.rotation;
    const open = s.mode === 'arena' && !s.dash ? .98 * Math.sin(s.facing) : 0;
    const model: ResolvedPose = { ...pose, sword: grip > .01 ? 'hand' : 'none', shield: 'none',
      body: { ...pose.body, rotation: [pitch, yaw - open, roll] } };
    animation.apply(model);
    sword.scale.setScalar(grip);
    wrists.forEach((animate, i) => animate(hands[i], grip));
    const move = s.mode === 'arena' || s.mode === 'trial' ? s.move : undefined;
    regular(move?.key === 'gear' ? move.age / move.length : 0);
    special(move?.key === 'special' ? move.age / move.length : 0);
    arc(move);
    rig.root.position.set(s.player.x, 0, s.player.z);
    rig.root.rotation.y = s.facing;
  } };
}
