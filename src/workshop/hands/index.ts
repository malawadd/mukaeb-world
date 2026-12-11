import type { Group } from 'three';
import type { MukaebAppearance } from '../../character/appearance';
import { attachAnimationRig } from '../../character/animations/rig';
import { createMukaeb } from '../../character/rig/character';
import type { StudioKit, Study } from '../types';
import { charm } from './charms';
import { makeMoveEffects } from './effects';
import { group, shadows } from './forms';
import { mitt } from './mitts';
import { poseAt } from './motion';
import { sparks } from './sparks';

export function makeHands(id: string, kit: StudioKit, appearance: MukaebAppearance, motion: string): Study {
  const rig = createMukaeb(appearance);
  const animator = attachAnimationRig(rig, { equipment: false });
  kit.root.add(rig.root);
  const actor = rig.root.getObjectByName('animation-actor') as Group;
  const shadow = shadows(actor);
  const activeMove = motion === 'attack' || motion === 'special';
  const ground = shadow(0, .06, 3.28, 1.84, .32);
  const hands = (['left', 'right'] as const).map((name) => {
    const side = name === 'right' ? 1 : -1;
    const socket = rig.root.getObjectByName(name + '-hand') as Group;
    const original = socket.getObjectByName('hand-visual')!;
    const foot = rig.root.getObjectByName(name + '-foot')!;
    const sole = shadow(0, 0, .806, .846, .58);
    const handShade = shadow(0, 0, id === 'bare' ? .49 : 1.137, .721, .19);
    const mount = group(socket);
    const gear = group(mount);
    gear.name = 'hand-gear';
    const animateCharm = charm(gear, id, side);
    const gloved = id !== 'bare' && id !== 'magnet' && !(id === 'cannon' && side > 0);
    const animateGlove = gloved ? mitt(gear, id) : undefined;
    const animateSparks = activeMove ? undefined : sparks(mount, id, kit.low);
    return (pose: ReturnType<typeof poseAt>['hands'][number], leap: number) => {
      const { reveal, scale, burst, clock, power } = pose;
      original.visible = id === 'bare' || reveal < .88;
      const palmScale = motion === 'equip' ? 1 + burst * .68 : scale;
      original.scale.setScalar(id === 'bare' ? palmScale : 1 - .85 * reveal);
      gear.visible = reveal > .004;
      // The mitt mesh has its thumb on -X. At rest both thumbs point forward.
      gear.scale.set((gloved ? -side : side) * reveal * scale, reveal * scale, reveal * scale);
      animateGlove?.(pose);
      animateCharm?.(pose);
      animateSparks?.(clock, id === 'bare' ? 0 : power, burst, reveal, socket.position.y);
      sole.position.set(foot.position.x, .014, foot.position.z);
      sole.material.opacity = .61 - leap * .506;
      handShade.position.set(socket.position.x, .015, socket.position.z);
      handShade.material.opacity = .196 / Math.max(.89, socket.position.y);
    };
  });
  const move = activeMove ? makeMoveEffects(actor, id, motion, kit.low) : undefined;
  function sample(phase: number) {
    const frame = poseAt(id, motion, phase);
    animator.apply(frame.pose);
    const [x, , z] = frame.pose.body.position;
    ground.position.set(x, .012, z + .06);
    ground.material.opacity = .324 - frame.leap * .096;
    hands.forEach((animate, i) => animate(frame.hands[i], frame.leap));
    move?.(phase);
  }
  sample(0);
  return { sample };
}
