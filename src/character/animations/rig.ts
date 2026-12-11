import { Group, type Object3D } from 'three';
import type { FaceReaction } from '../faceDrawing';
import type { createMukaeb } from '../rig/character';
import { jointChannels, unitScale, type Face, type Joint, type JointChannel, type ResolvedPose, type Vec3 } from './model';
import { makeItem, makeShield, makeSword } from './props';

const nodeNames: Record<JointChannel, string> = {
  body: 'rigid-cube', leftHand: 'left-hand', rightHand: 'right-hand', leftFoot: 'left-foot',
  rightFoot: 'right-foot', leftCoat: 'left-coat', rightCoat: 'right-coat',
};
export const animationJointRests: Readonly<Record<JointChannel, Vec3>> = {
  body: [0, 1.36, 0], leftHand: [-1.15, .98, .40], rightHand: [1.15, .98, .40],
  leftFoot: [-.32, .16, .14], rightFoot: [.32, .16, .14], leftCoat: [-.63, -.04, 0], rightCoat: [.63, -.04, 0],
};

const reactions: Record<Face, FaceReaction> = {
  neutral: {}, focused: { expression: 'focused', blink: .18 }, hurt: { expression: 'hurt', blink: .86 },
  effort: { expression: 'effort', blink: .3 }, happy: { happy: true }, blink: { blink: 1 },
  rest: { blink: 1 },
};

function applyJoint(node: Object3D, rest: Vec3, joint: Joint) {
  const [x, y, z] = joint.position;
  node.position.set(rest[0] + x, rest[1] + y, rest[2] + z);
  node.rotation.set(...joint.rotation);
}

function scaleableVisual(id: JointChannel, node: Object3D) {
  if (id === 'leftFoot' || id === 'rightFoot') return { node, size: node.scale.toArray() };
  if (id !== 'leftHand' && id !== 'rightHand') return undefined;
  const visual = new Group();
  visual.name = 'hand-visual';
  if (node.children.length) visual.add(...[...node.children]);
  node.add(visual);
  return { node: visual, size: unitScale };
}

function attachEquipment(actor: Group, getNode: (id: JointChannel) => Object3D) {
  const left = getNode('leftHand'), right = getNode('rightHand'), body = getNode('body');
  const drawn = makeSword(), sheathed = makeSword();
  drawn.name = 'drawn-sword';
  right.add(drawn);
  sheathed.position.set(.58, .10, -.88);
  sheathed.rotation.z = -.59;
  body.add(sheathed);
  const shield = makeShield(), stowed = makeShield();
  left.add(shield);
  stowed.position.set(-.49, .06, -.93);
  stowed.rotation.y = Math.PI;
  body.add(stowed);

  const cargo = makeItem('cube');
  actor.add(cargo);
  const foods = (['bread', 'bitten-bread', 'bottle'] as const).map((id) => {
    const prop = makeItem(id);
    prop.position.set(0, .10, .105);
    right.add(prop);
    return { id, prop };
  });

  return (pose: ResolvedPose) => {
    drawn.visible = pose.sword === 'hand';
    sheathed.visible = pose.sword === 'back';
    shield.visible = pose.shield === 'hand';
    stowed.visible = pose.shield === 'back';
    cargo.visible = pose.item === 'cube';
    cargo.position.copy(left.position).lerp(right.position, .5);
    cargo.position.z += .15;
    cargo.rotation.set(0, .37, 0);
    foods.forEach(({ id, prop }) => { prop.visible = id === pose.item; });
  };
}

export function attachAnimationRig(rig: ReturnType<typeof createMukaeb>, options: { equipment?: boolean } = {}) {
  const actor = new Group();
  actor.name = 'animation-actor';
  actor.add(...[...rig.root.children]);
  rig.root.add(actor);
  function getNode(id: JointChannel) {
    const node = actor.getObjectByName(nodeNames[id]);
    const target = id === 'body' ? node?.parent : node;
    if (!target) throw new Error(`Missing character animation joint ${id}`);
    return target;
  }
  const joints = jointChannels.map((id) => {
    const node = getNode(id);
    return { id, node, rest: animationJointRests[id], visual: scaleableVisual(id, node) };
  });
  const equipment = options.equipment !== false ? attachEquipment(actor, getNode) : undefined;
  return {
    apply(pose: ResolvedPose) {
      actor.rotation.y = pose.turn;
      actor.visible = !pose.hidden;
      for (const { id, node, rest, visual } of joints) {
        const joint = pose[id];
        applyJoint(node, rest, joint);
        if (visual) {
          const [x, y, z] = joint.meshScale ?? unitScale;
          visual.node.scale.set(visual.size[0] * x, visual.size[1] * y, visual.size[2] * z);
        }
      }
      equipment?.(pose);
      if (pose.faceReaction) rig.setFaceReaction(`face:${JSON.stringify(pose.faceReaction)}`, pose.faceReaction);
      else rig.setFaceReaction(`animation:${pose.face}`, reactions[pose.face]);
    },
  };
}
