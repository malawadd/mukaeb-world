import { expect, it } from 'vitest';
import { sigils } from '../catalog';
import { distance, hpMax, unit, type Input, type Mark, type Point } from '../game/model';
import { beginTrip, retry, tickTrip, type Trip } from './journey';
import { heightAt } from './routes';

// Use only the touch pad and button inputs. A blocked crossing must time out
// even when the game is still accepting movement along the edge of the floor.
function steer(trip: Trip, target: Point | Mark) {
  const { state, room } = trip;
  const mark = 'value' in target ? target : undefined;
  for (let i = 0; i < 30 * 8; i++) {
    const gap = distance(state.player, target);
    if (trip.room !== room || (mark ? mark.value === 1 : gap < .65)) return;
    if (state.mode !== 'trial') break;
    const input: Input = unit(target.x - state.player.x, target.z - state.player.z);
    if (mark) {
      if (state.id === 'gloves' && gap < 2.8 && !state.cooldown) input.action = 'dash';
      if (state.id === 'gauntlets' && gap < 1.8 && !state.move) input.action = 'gear';
      if (gap < .55 && (state.id === 'bloom' || state.id === 'gauntlets')) input.x = input.z = 0;
    }
    tickTrip(trip, input, 1 / 30);
  }
  const site = trip.route.sites[room];
  throw new Error(`${site.name} (${state.mode}): stuck at ${JSON.stringify(state.player)} toward ${JSON.stringify(target)}`);
}

function cross(trip: Trip) {
  const { room, route } = trip;
  const here = route.sites[room], next = route.sites[room + 1];
  expect(trip.unlocked).toBe(room);
  steer(trip, { x: here.x, z: here.z - here.d / 2 + .5 });
  steer(trip, { x: next.x, z: next.z + next.d / 2 - 2 });
  expect(trip.room).toBe(room + 1);
  expect(trip.altitude).toBe(next.y);
}

function solve(trip: Trip) {
  const { route, room, state } = trip;
  const site = route.sites[room];
  const [first, second, third] = state.marks;
  expect(state.marks).toHaveLength(room);
  expect(heightAt(route, { x: site.x, z: site.z - site.d / 2 - 1 }, trip.unlocked)).toBeUndefined();
  if (site.shape === 'split') {
    // Walk up the first side, cross the far balcony, then double back for the
    // opposite altar. A straight line between the two would cross the void.
    expect(heightAt(route, site, trip.unlocked)).toBeUndefined();
    steer(trip, { x: first.x, z: site.z + 8 });
    steer(trip, first);
    steer(trip, { x: first.x, z: site.z - 8 });
    steer(trip, { x: second.x, z: site.z - 8 });
    steer(trip, second);
    steer(trip, { x: second.x, z: site.z - 8 });
    steer(trip, { x: site.x, z: site.z - 8 });
    if (third) steer(trip, third);
  } else {
    for (const mark of state.marks) {
      steer(trip, site);
      steer(trip, mark);
    }
    if (site.shape === 'crossing' && !third) steer(trip, site);
  }
  expect(state.marks.every(m => m.value === 1)).toBe(true);
  expect(trip.unlocked).toBe(room);
}

for (const id of sigils) it('walks from the ' + id + ' overlook into the sanctum with starter hands', () => {
  const trip = beginTrip(id, 'bare', false);
  expect(trip.room).toBe(0);
  expect(trip.state.sanctum).toBeUndefined();
  cross(trip);
  for (let room = 1; room <= 3; room++) {
    expect(trip.room).toBe(room);
    solve(trip);
    cross(trip);
  }
  expect(trip.state.mode).toBe('arena');
  expect(trip.state.sanctum?.objective).toBe('waiting');
  expect(trip.state.sanctum?.seals.length).toBeGreaterThan(0);
});

for (const id of sigils) it('can reach and leave the hidden spring in ' + id, () => {
  const trip = beginTrip(id, 'bare', false);
  const { spring, sites } = trip.route;
  const site = sites[spring.room];
  while (trip.room < spring.room) {
    if (trip.room > 0) solve(trip);
    cross(trip);
  }
  solve(trip);
  const bank = { x: site.x + Math.sign(spring.x - site.x) * (site.w / 2 - 3), z: site.z };
  if (site.shape === 'split') steer(trip, { x: bank.x, z: site.z - 8 });
  steer(trip, bank);
  trip.state.hp = 2;
  steer(trip, spring);
  expect(trip.remembered).toBe(true);
  expect(trip.state.hp).toBe(hpMax);
  expect(retry(trip).remembered).toBe(true);
  trip.state.hp--;
  steer(trip, bank);
  expect(trip.state.hp).toBe(hpMax - 1);
  if (site.shape === 'split') steer(trip, { x: bank.x, z: site.z - 8 });
  else steer(trip, site);
  cross(trip);
});

it('restores the last gallery after a hazard loss and keeps earlier crossings open', () => {
  const trip = beginTrip('cannon', 'bloom', false);
  cross(trip);
  solve(trip);
  cross(trip);
  const first = trip.state.marks[0];
  steer(trip, { x: first.x, z: trip.route.sites[2].z + 8 });
  steer(trip, first);
  // Stand inside the falling stars until the normal defeat state is reached.
  for (let i = 0; i < 45 && trip.state.mode === 'trial'; i++) tickTrip(trip, { x: 0, z: 0 }, 1);
  expect(trip.state.mode).toBe('lost');
  expect(first.value).toBe(1);
  const restored = retry(trip);
  expect(restored.room).toBe(2);
  expect(restored.unlocked).toBe(1);
  expect(restored.nodes[1][0].value).toBe(1);
  expect(restored.state.marks.map(m => m.value)).toEqual([0, 0]);
  expect(restored.state).toMatchObject({ mode: 'trial', gear: 'bloom', hp: hpMax });
  solve(restored);
  cross(restored);
  expect(restored.room).toBe(3);
});
