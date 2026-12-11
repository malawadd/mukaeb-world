import { MathUtils } from 'three';
import { attachAnimationRig } from '../../character/animations/rig';
import type { MukaebAppearance } from '../../character/appearance';
import { createMukaeb } from '../../character/rig/character';
import { group } from '../../workshop/hands/forms';
import { mitt } from '../../workshop/hands/mitts';
import { playerAngle, playerScale, type Performance } from './performance';

export const playerX = (advance: number) => -1.91 + advance;

export function createPlayer(appearance: MukaebAppearance) {
  const rig = createMukaeb(appearance);
  const animation = attachAnimationRig(rig);
  const { root } = rig;
  root.scale.setScalar(playerScale);
  root.rotation.y = playerAngle;
  const sword = root.getObjectByName('drawn-sword')!;
  const arms = (['left-hand', 'right-hand'] as const).map((name, index) => {
    const socket = root.getObjectByName(name)!;
    socket.getObjectByName('hand-visual')!.visible = false;
    const hand = group(socket);
    const gear = (['gloves', 'gauntlets', 'frost'] as const).map(id => {
      const mount = group(hand);
      const animate = mitt(mount, id);
      return (frame: Performance, clock: number) => {
        const weight = frame[id];
        mount.visible = weight > .01;
        if (!mount.visible) return;
        const gesture = frame.hands[index];
        const size = Math.sqrt(weight) * gesture.scale;
        mount.scale.set(index ? -size : size, size, size);
        animate({ ...gesture, clock });
      };
    });
    return (frame: Performance, clock: number) => {
      const grip = index ? frame.sword : 0;
      hand.rotation.set(1.57 * grip, 1.57 * grip, 0);
      hand.position.z = -.074 * grip;
      for (const update of gear) update(frame, clock);
    };
  });

  function apply(frame: Performance, phase: number) {
    animation.apply({ ...frame.pose, sword: frame.sword > .005 ? 'hand' : 'none' });
    sword.scale.setScalar(MathUtils.smoothstep(frame.sword, .01, .98));
    root.position.set(playerX(frame.advance), 0, -.16);
    arms.forEach((update, i) => update(frame, phase * Math.PI * 2 + i));
  }
  return { root, apply };
}
