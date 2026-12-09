import { expect, it } from 'vitest';
import { sockets } from './contacts';
import { trialActor, trialContact, trialStage } from './trialPose';
import { createTrial, type TrialAction, type TrialFighter } from './trialSim';

const action = (id: TrialAction['id'], age: number, duration: number, contact?: number): TrialAction =>
  ({ id, age, duration, contact, yaw: 0, resolved: false, side: 0 });

function movingPlayer(patch: Partial<TrialFighter> = {}) {
  return trialActor({ ...createTrial().player, transitionAge: 12, ...patch }, 'player');
}

it('keeps the planted sole at a world position as the guard steps', () => {
  const step = (z: number) => sockets(movingPlayer({ z, vz: .05, phase: z, guard: 1 }))!;
  const planted = step(.12).footLeft;
  const later = step(.32).footLeft;
  expect(later[0]).toBeCloseTo(planted[0], 8);
  expect(later[1]).toBeCloseTo(planted[1], 8);
  expect(later[2]).toBeCloseTo(planted[2], 8);
});

it('keeps both grips throughout the playable movement and reaction poses', () => {
  const player = createTrial().player;
  for (const motion of [null, action('sword-slash-return', 6, 24, 9), action('flinch', 7, 18), action('dodge-left', 8, 20)]) {
    for (const guard of [0, .5, 1]) {
      const actor = trialActor({ ...player, action: motion, guard, vx: .021, phase: .22, transitionAge: 8 }, 'player');
      expect(actor.pose?.sword).toBe('hand');
      expect(actor.pose?.shield).toBe('hand');
    }
  }
});

it('changes the same live blade path from body hit to shield contact when braced', () => {
  const state = createTrial();
  const dad = trialActor({ ...state.dad, z: 2.45, motionTick: 40, transitionAge: 40,
    action: action('sword-heavy-overhead', 34, 68, 36) }, 'dad');
  const open = movingPlayer({ motionTick: 40 });
  const guarded = movingPlayer({ motionTick: 40, guard: 1 });
  const hit = trialContact(dad, open, false);
  const block = trialContact(dad, guarded, true);
  expect(hit?.kind).toBe('hit');
  expect(block?.kind).toBe('block');
  expect(block!.at[2]).toBeGreaterThan(hit!.at[2]);
  expect(trialStage([open, dad]).actors).toEqual([open, dad]);
});
