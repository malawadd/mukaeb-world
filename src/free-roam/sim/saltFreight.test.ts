import { expect, it } from 'vitest';
import { canLand, blocked } from './collision';
import { DAY_TICKS } from './npcWork';
import { SALT_FREIGHT_CYCLE_TICKS, SALT_FREIGHT_DOCKS, saltFreightAt, saltFreightPosition } from './saltFreight';
import { createRoam, stepRoam } from './world';

it('loads once in Glasswind, weighs once at East, unloads once at Court and returns for the next crate', () => {
  const world = createRoam();
  const phases: string[] = [], owners: string[] = [];
  let travelled = 0;
  let prior = saltFreightAt(0);
  for (let tick = 0; tick <= SALT_FREIGHT_CYCLE_TICKS; tick++) {
    const freight = saltFreightAt(tick);
    const { x, z, y } = freight.cart;
    const leg = Math.hypot(x - prior.cart.x, z - prior.cart.z);
    travelled += leg;
    expect(leg).toBeLessThan(.15);
    if (tick % 25 === 0) {
      expect(blocked(world, freight.cart, 1.05, 2.65), `${x.toFixed(1)}, ${z.toFixed(1)}, ${y.toFixed(1)}`).toBe(false);
    }
    if (phases.at(-1) !== freight.phase) phases.push(freight.phase);
    if (owners.at(-1) !== freight.owner) owners.push(freight.owner);
    if (freight.completed > prior.completed) expect(freight.cart).toMatchObject(SALT_FREIGHT_DOCKS.court);
    const cargo = saltFreightPosition({ life: { ...world.life, saltFreight: freight } }, true);
    if (freight.phase === 'east-stop') expect(freight.cart).toMatchObject(SALT_FREIGHT_DOCKS.east);
    if (freight.owner === 'cart') expect(cargo.y).toBe(freight.cart.y + 1.08);
    expect(freight.completed - prior.completed).toBeLessThanOrEqual(1);
    prior = freight;
  }
  expect(phases).toEqual(['loading', 'delivery', 'east-stop', 'delivery', 'unloading', 'return', 'loading']);
  expect(owners).toEqual(['glasswind-rack', 'cart', 'court-rack', 'glasswind-rack']);
  expect(prior).toMatchObject({ completed: 1, cycle: 1, cart: SALT_FREIGHT_DOCKS.glasswind });
  expect(travelled).toBeGreaterThan(475);
});

it('advances freight during a Cistern visit and moves six district workers between daytime jobs and night lamps', () => {
  const basin = createRoam();
  const ids = basin.life.npcs.filter(({ role }) => role === 'district-worker').map(({ id }) => id);
  expect(ids).toHaveLength(6);
  for (const worker of basin.life.npcs.filter(({ role }) => role === 'district-worker')) {
    expect(canLand(basin, worker), worker.id).toBe(true);
  }
  let world = createRoam('dungeon');
  const walking = new Set<string>();
  for (let tick = 0; tick < 850; tick++) {
    world = stepRoam(world);
    for (const worker of world.life.npcs) if (worker.role === 'district-worker' && worker.speed > .8) walking.add(worker.id);
  }
  expect(walking.size).toBe(ids.length);
  expect(world.life.saltFreight).toEqual(saltFreightAt(850));
  world = { ...world, tick: Math.floor(DAY_TICKS * .8) };
  for (let tick = 0; tick < 350; tick++) world = stepRoam(world);
  expect(world.life.npcs.filter(({ role }) => role === 'district-worker').every(({ activity }) => activity === 'lantern')).toBe(true);
});
