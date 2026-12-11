import { Euler, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FPS } from '../../character/animations/model';
import { animationJointRests } from '../../character/animations/rig';
import { hands, motionSeconds, type Motion } from '../catalog';
import { poseAt } from './motion';

function sample(id: string, motion: Motion, phase: number, side: number) {
  const { pose, hands } = poseAt(id, motion, phase);
  const name = side < 0 ? 'leftHand' : 'rightHand';
  const joint = pose[name];
  const rotation = new Euler(...joint.rotation);
  return {
    position: new Vector3(...joint.position).add(new Vector3(...animationJointRests[name])),
    knuckles: new Vector3(0, 1, 0).applyEuler(rotation),
    back: new Vector3(0, 0, 1).applyEuler(rotation),
    curl: hands[side < 0 ? 0 : 1].curl,
  };
}

describe('hand gear poses in actor space', () => {
  it('rests beside the coat with fingers down and eases back there after each clip', () => {
    for (const { id } of hands) for (const side of [-1, 1]) {
      const idle = sample(id, 'idle', 0, side);
      expect(side * idle.position.x, id).toBeGreaterThan(1);
      expect(idle.position.y, id).toBeLessThan(1.1);
      expect(idle.position.z, id).toBeLessThan(.4);
      if (id === 'cannon' && side > 0) expect(idle.back.y).toBeLessThan(-.65);
      else if (id !== 'bare') {
        expect(idle.knuckles.y, id).toBeLessThan(-.7);
        expect(side * idle.back.x, id).toBeGreaterThan(.4);
      }
      for (const motion of ['equip', 'celebrate', 'action', 'attack', 'special'] as const) {
        const end = sample(id, motion, 1, side);
        expect(end.position.distanceTo(idle.position), id).toBeLessThan(1e-6);
        expect(end.knuckles.dot(idle.knuckles), id).toBeCloseTo(1);
        expect(end.back.dot(idle.back), id).toBeCloseTo(1);
      }
    }
  });

  it('turns both Cloud gloves knuckles-first while the other glove stays raised', () => {
    const contacts = [
      ['action', 14, -1], ['action', 26, 1],
      ['special', 21, -1], ['special', 28, 1], ['special', 35, -1], ['special', 45, 1],
    ] as const;
    for (const [motion, frame, side] of contacts) {
      const t = frame / (motionSeconds[motion] * FPS);
      const fist = sample('gloves', motion, t, side);
      expect(fist.knuckles.z).toBeGreaterThan(.85);
      expect(fist.back.y).toBeGreaterThan(.7);
      expect(fist.curl).toBeGreaterThan(.9);
      expect(sample('gloves', motion, t, -side).knuckles.y).toBeGreaterThan(.65);
    }
    const hook = sample('gloves', 'attack', 20 / 48, 1);
    expect(hook.knuckles.x).toBeLessThan(-.75);
    expect(hook.back.y).toBeGreaterThan(.8);
  });

  it('carries the Vine glove through a high arc, a closed grip and a low follow-through', () => {
    const high = sample('bloom', 'attack', 15 / 48, 1);
    const sweep = sample('bloom', 'attack', 20 / 48, 1);
    const low = sample('bloom', 'attack', 26 / 48, 1);
    expect(high.knuckles.y).toBeGreaterThan(.7);
    expect(sweep.knuckles.x).toBeLessThan(-.6);
    expect(sweep.curl).toBeGreaterThan(.75);
    expect(low.knuckles.y).toBeLessThan(-.7);
    expect(low.curl).toBeLessThan(sweep.curl);
  });
});
