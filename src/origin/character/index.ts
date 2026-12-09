import { sampleConversation } from '../../character/animations/conversation';
import type { MukaebAppearance } from '../../character/appearance';
import { babyReveal, childMark, childScale, childhoodCut, fatherBlocking, fatherReveal, localToWorld, motherMark, swaddleBlocking, type Placement } from './blocking';
import { childPose, fatherPose, lanternAnchor, motherPose, parentIdle } from './performances';
import { makeNewborn, makePerformer } from './rigs';
import { childhoodDialogue, type ChildhoodConversation } from '../childhoodDialogue';

type YardListener = { x: number; z: number; conversation?: ChildhoodConversation };
type ChildFrame = YardListener & { yaw: number; moving: boolean; holding: boolean; elapsed: number; reducedMotion?: boolean };

const yardParents = {
  mom: { point: [3.7, 0, 2.7], yaw: -2.28, scale: .71 },
  dad: { point: [3.4, 0, 7.25], yaw: 3.36, scale: .76 },
} satisfies Record<ChildhoodConversation['speaker'], Placement>;

export function makeChildAvatar(appearance: MukaebAppearance) {
  const child = makePerformer('child', appearance);
  return {
    root: child.root,
    draw({ x, z, yaw, moving, holding, elapsed, reducedMotion, conversation }: ChildFrame) {
      const target = conversation ? yardParents[conversation.speaker].point : null;
      const placement: Placement = { point: [x, 0, z], yaw: target ? Math.atan2(target[0] - x, target[2] - z) : yaw, scale: childScale };
      const base = childPose(placement, moving, holding, reducedMotion ? 0 : elapsed);
      const listener = conversation ? sampleConversation({ role: 'listen', seconds: conversation.seconds, reducedMotion,
        text: childhoodDialogue[conversation.speaker], style: 'warm' }) : base;
      child.draw(placement, holding ? { ...listener, leftHand: base.leftHand, rightHand: base.rightHand } : listener);
      return localToWorld(placement, lanternAnchor);
    },
    destroy: child.destroy,
  };
}

function castResources() {
  const owned: Array<() => void> = [];
  return {
    add<Actor extends { destroy(): void }>(actor: Actor) {
      owned.push(actor.destroy);
      return actor;
    },
    destroy() {
      for (const release of owned.splice(0).reverse()) release();
    },
  };
}

export function makeOriginCharacters(appearance: MukaebAppearance, grown = false) {
  const resources = castResources();
  try {
    const mother = resources.add(makePerformer('mother', appearance));
    const father = resources.add(makePerformer('father', appearance));
    const newborn = resources.add(makeNewborn(appearance));
    const child = resources.add(makeChildAvatar(appearance));
    const adult = grown ? resources.add(makePerformer('adult', appearance)) : null;
    return {
      objects: [mother.root, father.root, newborn.root, child.root, ...(adult ? [adult.root] : [])],
      draw(seconds: number, reducedMotion = false) {
        const childhood = seconds >= childhoodCut;
        mother.root.visible = !childhood;
        father.root.visible = seconds >= fatherReveal && !childhood;
        newborn.root.visible = seconds >= babyReveal && !childhood;
        child.root.visible = childhood && !adult;
        if (adult) adult.root.visible = childhood;
        if (childhood) {
          if (adult) {
            const mark = { ...childMark, scale: 1 };
            const elapsed = reducedMotion ? 0 : seconds - childhoodCut;
            adult.draw(mark, childPose(mark, false, true, elapsed));
            return localToWorld(mark, lanternAnchor);
          }
          child.draw({ x: childMark.point[0], z: childMark.point[2], yaw: childMark.yaw, moving: false, holding: false,
            elapsed: seconds - childhoodCut, reducedMotion });
          return;
        }
        const baby = swaddleBlocking(seconds, reducedMotion);
        mother.draw(motherMark, motherPose(seconds, baby, reducedMotion));
        if (newborn.root.visible) newborn.draw(seconds, baby, reducedMotion);
        if (father.root.visible) {
          const dad = fatherBlocking(seconds);
          father.draw(dad, fatherPose(seconds, dad, baby, reducedMotion));
        }
      },
      destroy: resources.destroy,
    };
  } catch (error) {
    resources.destroy();
    throw error;
  }
}

export function makeYardParents(appearance: MukaebAppearance) {
  const resources = castResources();
  try {
    const mother = resources.add(makePerformer('mother', appearance));
    const father = resources.add(makePerformer('father', appearance));
    return {
      objects: [mother.root, father.root],
      draw(seconds: number, reducedMotion = false, listener?: YardListener) {
        const conversation = listener?.conversation;
        for (const role of ['mom', 'dad'] as const) {
          const { point, yaw, scale } = yardParents[role];
          const speaks = listener && conversation?.speaker === role;
          const targetYaw = speaks ? Math.atan2(listener.x - point[0], listener.z - point[2]) : yaw;
          const pose = speaks ? sampleConversation({ role: 'speak', seconds: conversation.seconds, text: childhoodDialogue[role],
            style: role === 'mom' ? 'warm' : 'steady', intent: role === 'mom' ? 'explain' : 'praise', reducedMotion })
            : parentIdle(seconds, role === 'mom', reducedMotion);
          (role === 'mom' ? mother : father).draw({ point, yaw: targetYaw, scale }, pose);
        }
      },
      destroy: resources.destroy,
    };
  } catch (error) {
    resources.destroy();
    throw error;
  }
}
