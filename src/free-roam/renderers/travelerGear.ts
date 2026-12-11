import { MathUtils } from 'three';
import { defineClip, key, sampleClip, type Clip } from '../../character/animations/model';
import { attachAnimationRig } from '../../character/animations/rig';
import type { createMukaeb } from '../../character/rig/character';
import { sampleCombatPose } from '../../combat-motion/poses';
import type { GearId } from '../../dungeons/catalog';
import { charm } from '../../workshop/hands/charms';
import { group } from '../../workshop/hands/forms';
import { mitt } from '../../workshop/hands/mitts';
import { poseAt } from '../../workshop/hands/motion';

// This timeline identifies the baked frames. Both renderers sample the same hand choreography.
export const handClip = defineClip({
  id: 'keeper-hand', label: 'Hand gear', frames: 48, keys: [key(0, {}), key(48, {})],
  cues: [{ frame: 20, name: 'hand-contact' }],
});

export function attachTraveler(rig: ReturnType<typeof createMukaeb>, gear: GearId = 'bare') {
  const animator = attachAnimationRig(rig);
  const mounts = gear === 'bare' ? [] : (['left-hand', 'right-hand'] as const).map((name, index) => {
    const socket = rig.root.getObjectByName(name)!;
    const palm = socket.getObjectByName('hand-visual')!;
    const side = index ? 1 : -1;
    const pivot = group(socket);
    const model = group(pivot);
    const detail = charm(model, gear, side);
    const gloved = gear !== 'magnet' && !(gear === 'cannon' && index);
    const animate = gloved ? mitt(model, gear) : undefined;
    return (hand: ReturnType<typeof poseAt>['hands'][number], grip: boolean, blocked: boolean) => {
      const hide = blocked || (index && grip && !gloved);
      palm.visible = Boolean(hide);
      pivot.visible = !hide;
      if (hide) return;
      const holding = grip && index;
      const size = hand.scale * (holding ? .69 : .87);
      pivot.rotation.set(holding ? 1.57 : 0, holding ? 1.57 : 0, 0);
      model.scale.set((gloved ? -side : side) * size, size, size);
      animate?.(holding ? { ...hand, curl: 1 } : hand);
      detail?.(hand);
    };
  });

  return (clip: Clip, at: number) => {
    const striking = clip === handClip;
    const phase = MathUtils.clamp(at / clip.frames, 0, 1);
    const glove = striking || gear !== 'bare' ? poseAt(gear, striking ? 'attack' : 'idle', phase) : undefined;
    const moving = clip.id === 'walk' || clip.id === 'run';
    const active = moving || clip.id.startsWith('sword-') || clip.id === 'flinch' || clip.id.startsWith('cast-');
    const pose = striking ? glove!.pose : active ? sampleCombatPose(clip, at, 'elastic') : sampleClip(clip, at);
    if (glove && !striking && (moving || clip.id === 'idle')) {
      for (const id of ['leftHand', 'rightHand'] as const) {
        pose[id] = clip.id === 'idle' ? glove.pose[id] : { ...pose[id], rotation: glove.pose[id].rotation };
      }
    }
    animator.apply(pose);
    const blocked = clip.id.includes('carry') || clip.id === 'marsh-oar' || pose.item !== 'none';
    mounts.forEach((update, index) => update(glove!.hands[index], pose.sword === 'hand', blocked));
  };
}
