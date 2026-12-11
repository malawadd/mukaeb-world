import { expect, it } from 'vitest';
import { avatarPlayback } from '../renderers/avatarPose';
import { linkTrail } from '../renderers/keeperEffects';
import { ATTACK_CONTACT_TICK, ATTACK_TICKS } from './attackTiming';
import { withGear } from './links';
import { createRoam, EMPTY_INPUT, stepRoam } from './world';
import type { RoamSnapshot } from './types';

const frame = { elapsed: 0, reducedMotion: false, load: 'baseline' as const };
function run(state: RoamSnapshot, ticks: number) {
  for (let i = 0; i < ticks; i++) state = stepRoam(state);
  return state;
}

it('queues hand gear between sword clips on the playable Basin clock', () => {
  const start = withGear(createRoam('dungeon'), 'gloves');
  const sword = stepRoam(start, { ...EMPTY_INPUT, attack: true });
  const peak = run(sword, ATTACK_CONTACT_TICK);
  expect(avatarPlayback(peak, frame).at).toEqual(10);
  expect(linkTrail(peak, frame)).toHaveLength(10);
  const queued = stepRoam(peak, { ...EMPTY_INPUT, hand: true });
  const mixed = run(queued, ATTACK_TICKS - ATTACK_CONTACT_TICK - 1);
  expect(mixed.player.strike).toBe('gear');
  expect(avatarPlayback(mixed, frame).clip.id).toBe('keeper-hand');
  const held = run(mixed, ATTACK_CONTACT_TICK);
  expect(linkTrail(held, { ...frame, reducedMotion: true })).toHaveLength(3);
  const finish = run(stepRoam(held, { ...EMPTY_INPUT, attack: true }), ATTACK_TICKS - ATTACK_CONTACT_TICK - 1);
  expect(avatarPlayback(finish, frame).clip.id).toBe('sword-combo-finisher');
  expect(run(finish, ATTACK_TICKS).player.swingTick).toBeNull();
  expect(start.player.swingTick).toBeNull();
});

it('frost slows a nearby cistern guardian on the contact tick and never during anticipation', () => {
  const room = withGear(createRoam('dungeon'), 'frost');
  room.monsters = [{ ...room.monsters[0], x: room.player.x, z: room.player.z - 1.36 }];
  const opening = stepRoam(room, { ...EMPTY_INPUT, hand: true });
  const early = run(opening, ATTACK_CONTACT_TICK - 1);
  expect(early.monsters[0].health).toBe(3);
  const contact = stepRoam(early);
  expect(contact.monsters[0].health).toBe(2);
  expect(contact.monsters[0].slowUntil).toBeGreaterThan(contact.tick);
});
