import { Euler, Quaternion, Vector3 } from 'three';
import { animationJointRests } from '../character/animations/rig';
import { unitScale, type Joint, type JointChannel, type ResolvedPose, type Vec3 } from '../character/animations/model';

export type Placement = { position: Vec3; yaw: number; scale?: number };
const upright = new Vector3(0, 1, 0);
const zero: Vec3 = [0, 0, 0];

export function footSoleOffset(joint: Joint): Vec3 {
  const rotation = new Quaternion().setFromEuler(new Euler(...joint.rotation));
  const up = upright.clone().applyQuaternion(rotation.clone().invert());
  const [x, y, z] = joint.meshScale ?? unitScale;
  const rx = .21 * x, ry = .14 * y, rz = .30 * z;
  const height = Math.hypot(rx * up.x, ry * up.y, rz * up.z);
  return new Vector3(-rx * rx * up.x, -ry * ry * up.y, -rz * rz * up.z)
    .divideScalar(height).applyQuaternion(rotation).toArray();
}

export function sampleCombatSockets(pose: ResolvedPose, { position, yaw, scale = 1 }: Placement) {
  const angle = yaw + pose.turn;
  const root = new Vector3(...position);
  const rotations = new Map<JointChannel, Euler>();
  function rotation(id: JointChannel) {
    let value = rotations.get(id);
    if (!value) {
      value = new Euler(...pose[id].rotation);
      rotations.set(id, value);
    }
    return value;
  }
  function onStage(point: Vector3): Vec3 {
    return point.multiplyScalar(scale).applyAxisAngle(upright, angle).add(root).toArray();
  }
  function jointPosition(id: JointChannel) {
    return new Vector3(...animationJointRests[id]).add(new Vector3(...pose[id].position));
  }
  function point(id: JointChannel, offset: Vec3 = zero, followScale = false) {
    const local = new Vector3(...offset);
    if (followScale && pose[id].meshScale) local.multiply(new Vector3(...pose[id].meshScale));
    return onStage(local.applyEuler(rotation(id)).add(jointPosition(id)));
  }
  function axis(id: JointChannel, offset: Vec3): Vec3 {
    return new Vector3(...offset).applyEuler(rotation(id)).applyAxisAngle(upright, angle).toArray();
  }
  function sole(id: 'leftFoot' | 'rightFoot') {
    return onStage(jointPosition(id).add(new Vector3(...footSoleOffset(pose[id]))));
  }
  const cube = point('body', [0, .825, 0]);
  return {
    root: position, body: cube, cube,
    bodyX: axis('body', [1, 0, 0]), bodyY: axis('body', [0, 1, 0]), bodyZ: axis('body', [0, 0, 1]),
    hand: point('rightHand', [0, 0, .11], true), offHand: point('leftHand', [0, 0, .11], true),
    hilt: point('rightHand'), bladeBase: point('rightHand', [0, .25, 0]), tip: point('rightHand', [0, 1.56, 0]),
    fist: point('rightHand', [0, .04, .12], true),
    shield: point('leftHand', [0, .08, .38]), shieldX: axis('leftHand', [1, 0, 0]),
    shieldY: axis('leftHand', [0, 1, 0]), shieldNormal: axis('leftHand', [0, 0, 1]),
    mouth: point('body', [0, .66, .83]), footLeft: sole('leftFoot'), footRight: sole('rightFoot'),
  };
}
