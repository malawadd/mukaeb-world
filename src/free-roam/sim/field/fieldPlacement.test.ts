import { expect, it } from 'vitest';
import { advanceFoot, blocked, canLand } from '../collision';
import { FLIGHT_CEILING } from '../terrain';
import { createRoam } from '../world';
import { FIELD_ACTIVITIES, FIELD_FINDS, FIELD_SITES, FIELD_STORIES } from './content';
import { FIELD_SPELL_TARGETS, fieldNearby } from './field';
import type { FieldPlace } from './types';

it('puts authored interaction points and spell receivers in clear gameplay spaces', () => {
  const worlds = { basin: createRoam(), cistern: createRoam('dungeon') };
  const actionPoints = [
    ...FIELD_SITES.map((point) => [point.id, point] as const),
    ...FIELD_FINDS.map((point) => [point.id, point] as const),
    ...FIELD_STORIES.flatMap((story) => story.steps.flatMap((point, index) =>
      point.spell ? [] : [[`${story.id} step ${index + 1}`, point] as const])),
    ...FIELD_ACTIVITIES.flatMap<readonly [string, FieldPlace]>((activity) => {
      if ('choices' in activity) return activity.choices.map((point) => [point.id, point] as const);
      if ('tracks' in activity) return activity.tracks.map((point, index) => [`Track ${index + 1}`, point] as const);
      return [];
    }),
  ];
  for (const [label, point] of actionPoints) expect(canLand(worlds[point.zone], point), label).toBe(true);
  for (const target of FIELD_SPELL_TARGETS) expect(blocked(worlds[target.zone], target, .12, .15), target.id).toBe(false);
  for (const activity of FIELD_ACTIVITIES) {
    if (!('gates' in activity)) continue;
    for (const gate of activity.gates) {
      expect(gate.y, activity.name).toBeLessThanOrEqual(FLIGHT_CEILING);
      expect(blocked(worlds.basin, gate, .65, 1.75), activity.name).toBe(false);
    }
  }
});

it('indexes field markers across cells with basin and cistern lookups scoped by zone', () => {
  const corner = fieldNearby('basin', { x: -16, z: 10 }, 5);
  expect(corner.sites.some(({ id }) => id === 'court-awning')).toBe(true);
  expect(corner.finds.some(({ id }) => id === 'saffron-bobbin')).toBe(true);
  expect(fieldNearby('cistern', { x: 7.5, z: 13 }, 3).finds.map(({ id }) => id)).toEqual(['brass-gauge']);
  expect(fieldNearby('basin', { x: 7.5, z: 13 }, 3).finds.some(({ id }) => id === 'brass-gauge')).toBe(false);
});

it('can run from Caravan Court to every Northwatch clue without stepping through a wall', () => {
  const world = createRoam();
  const tracking = FIELD_ACTIVITIES.find((activity) => activity.mode === 'tracking');
  if (!tracking) throw new Error('Northwatch tracking is missing');
  const waypoints = [
    { x: -4, z: 32 }, { x: -40, z: 33 }, { x: -78, z: 30 }, { x: -84, z: 15 },
    { x: -92, z: -10 }, { x: -106, z: -28 }, ...tracking.tracks,
  ];
  let at = { x: world.player.x, y: world.player.y, z: world.player.z };
  for (const target of waypoints) {
    for (let tick = 0; tick < 1_400; tick++) {
      const dx = target.x - at.x, dz = target.z - at.z;
      const distance = Math.hypot(dx, dz);
      if (distance < .35) break;
      at = advanceFoot(world, at, dx / distance * .14, dz / distance * .14);
    }
    expect(Math.hypot(at.x - target.x, at.z - target.z)).toBeLessThan(.35);
  }
});
