import { sampleCombatPose } from '../../combat-motion/poses';
import { sampleCombatSockets } from '../../combat-motion/sockets';
import type { GearId } from '../../dungeons/catalog';
import { poseAt } from '../../workshop/hands/motion';
import type { RoamFrame } from '../sceneTypes';
import { ATTACK_CONTACT_TICK } from '../sim/attackTiming';
import type { Position, RoamSnapshot } from '../sim/types';
import { avatarPlayback, avatarScale } from './avatarPose';
import { box, finish, type CubeArt } from './cubeArt';

const tones: Record<GearId, number> = {
  gloves: 0x93ecff, gauntlets: 0xffaa36, frost: 0x5bceff, cannon: 0xcdb5ff,
  bloom: 0x92eb7a, sun: 0xffcc4d, magnet: 0xff6bb5, bare: 0xffe3a0,
};

function light(x: number, y: number, z: number, size: number, color: number, alpha: number) {
  return { ...finish(box(x, y, z, size, size, size, color, .77), 'lamp', 'outcrop'), alpha };
}

// World-space segments use the same joint path for the mesh camera and sprite camera.
export function linkTrail(world: RoamSnapshot, frame: RoamFrame) {
  const { player, tick } = world;
  const pieces: CubeArt[] = [];
  if (player.swingTick === null) return pieces;
  const age = tick - player.swingTick - ATTACK_CONTACT_TICK;
  if (age < -6 || age > 11) return pieces;
  const hand = player.strike === 'gear';
  const tone = hand ? tones[player.gear ?? 'bare'] : player.strike === 'return' ? 0x72f5db : 0xffbe66;
  const count = frame.reducedMotion ? 3 : 10;
  const { x, y, z, yaw } = player;
  const { clip, at } = avatarPlayback(world, frame);
  const strength = Math.min(1, (age + 7) / 5, (12 - age) / 9);
  for (let i = 0; i < count; i++) {
    const t = Math.max(0, at - (hand ? 8 : 4) * i / count);
    const pose = hand ? poseAt(player.gear ?? 'bare', 'attack', t / clip.frames).pose : sampleCombatPose(clip, t, 'elastic');
    const sockets = sampleCombatSockets(pose, { position: [x, y, z], scale: avatarScale, yaw });
    const point = hand ? sockets.fist : sockets.tip;
    const f = strength * (1 - i / count);
    pieces.push(light(...point, .12 + f * .14, i === 0 ? 0xfff5db : tone, .82 * f));
  }
  if (age >= 0) {
    const impact = [...world.frontier.enemies, ...world.monsters].find(m =>
      m.hitTick !== null && m.hitTick === tick - age && Math.hypot(x - m.x, z - m.z) < 7);
    if (impact) {
      const t = age / 12;
      for (let i = 0; i < (frame.reducedMotion ? 3 : 9); i++) {
        const a = i * 2.4;
        const r = .34 + t * (i % 2 ? 1.1 : .78);
        pieces.push(light(impact.x + Math.cos(a) * r, impact.y + .85 + Math.sin(t * Math.PI) * .53 + .26 * Math.sin(a * 4),
          impact.z + Math.sin(a) * r, .17 * (1 - t), i % 3 ? tone : 0xfff6e7, 1 - t));
      }
    }
  }
  return pieces;
}

export function firelight({ x, y, z }: Position, time: number, reduced: boolean) {
  const pieces: CubeArt[] = [];
  const t = reduced ? 0 : time;
  for (let i = 0; i < (reduced ? 3 : 5); i++) {
    const angle = i * 2.4;
    const px = x + Math.sin(angle) * .18, pz = z + Math.cos(angle) * .17;
    const rise = .30 + .11 * Math.sin(t * 6.6 + i * 2) + (i === 0 ? .23 : 0);
    const tip = .09 * Math.sin(t * 4 + i);
    pieces.push(finish(box(px, y + .16, pz, .23, rise, .23, i % 2 ? 0xff7b30 : 0xef4734, angle), 'lamp', 'outcrop'),
      finish(box(px + tip, y + rise * .8 + .15, pz, .136, .23, .141, 0xffba3a, angle), 'lamp', 'outcrop'));
    if (!reduced) {
      const age = (t * .72 + i * .21) % 1;
      pieces.push(light(px + tip + age * .31, y + .57 + age * 1.09, pz + .16 * age, .065 * (1 - age), 0xffd55d, 1 - age));
    }
  }
  pieces.push(finish(box(x, y + .18, z, .34, .57 + Math.sin(t * 8) * .11, .32, 0xffef85), 'lamp', 'outcrop'));
  return pieces;
}
