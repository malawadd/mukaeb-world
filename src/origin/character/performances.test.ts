import { describe, expect, it } from 'vitest';
import type { Joint, Vec3 } from '../../character/animations/model';
import { animationJointRests } from '../../character/animations/rig';
import { babyReveal, childScale, fatherBlocking, fatherReveal, localToWorld, motherMark, swaddleBlocking, swaddleGrip, swaddlePoint, type Placement } from './blocking';
import { childPose, fatherPose, lanternAnchor, motherPose } from './performances';

function palm(placement: Placement, joint: Joint, side: 'leftHand' | 'rightHand'): Vec3 {
  const [x, y, z] = animationJointRests[side];
  const [dx, dy, dz] = joint.position;
  return localToWorld(placement, [x + dx, y + dy, z + dz]);
}

describe('Origin character blocking', () => {
  it('pins both palms to the swaddle from the reveal through the embrace', () => {
    for (const reduced of [false, true]) {
      for (const seconds of [babyReveal, 19, 24.4, 45.2, 52.9]) {
        const baby = swaddleBlocking(seconds, reduced);
        const pose = motherPose(seconds, baby, reduced);
        for (const [hand, side] of [['leftHand', -1], ['rightHand', 1]] as const) {
          const anchor = swaddleGrip(baby, side);
          const actual = palm(motherMark, pose[hand], hand);
          actual.forEach((value, axis) => expect(value).toBeCloseTo(anchor[axis], 10));
        }
      }
    }
  });

  it('starts Dad from the doorway and retains his bed mark throughout the embrace', () => {
    expect(fatherBlocking(fatherReveal).point).toEqual([2.4, 0, 2.12]);
    expect(fatherBlocking(33.5).point).toEqual(fatherBlocking(35).point);
    expect(fatherBlocking(37).distance).toBeGreaterThan(fatherBlocking(35).distance);
    expect(fatherBlocking(47).point).toEqual(fatherBlocking(54.5).point);
    const dad = fatherBlocking(49);
    const baby = swaddleBlocking(49, false);
    const pose = fatherPose(49, dad, baby, false);
    const contact = swaddlePoint(baby, [.31, -.21, .18]);
    palm(dad, pose.rightHand, 'rightHand').forEach((value, axis) => expect(value).toBeCloseTo(contact[axis], 10));
  });

  it('holds the lantern between the palms while the player turns and changes gait', () => {
    for (const yaw of [0, Math.PI * .32, Math.PI, -2]) {
      const placement: Placement = { point: [2.4, 0, 3.8], yaw, scale: childScale };
      const anchor = localToWorld(placement, lanternAnchor);
      const palms = (moving: boolean, time: number) => {
        const pose = childPose(placement, moving, true, time);
        return (['leftHand', 'rightHand'] as const).map((hand) => palm(placement, pose[hand], hand));
      };
      const planted = palms(false, 0);
      expect(palms(true, 1.37)).toEqual(planted);
      for (const hand of planted) expect(Math.hypot(hand[0] - anchor[0], hand[1] - anchor[1], hand[2] - anchor[2])).toBeLessThan(.18);
    }
  });
});
