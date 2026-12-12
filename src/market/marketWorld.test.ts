import { describe, expect, it } from 'vitest';
import { WORLD_STEP } from '../playground/world';
import { guildCourtDoor, guildCrossing, guildDesks, guildEntrance, guildGoodsLane, guildPitches, pitchFacing } from './guild/guildLayout';
import { createMarketWorld, marketPlaces, stepMarket, type MarketWorld } from './marketWorld';

function go(world: MarketWorld, axis: 'x' | 'z', target: number) {
  const direction = Math.sign(target - world.player[axis]);
  const movement = { x: 0, z: 0, interact: false, [axis]: direction };
  for (let frame = 0; frame < 600 && (target - world.player[axis]) * direction > 0; frame++) {
    world = stepMarket(world, movement, WORLD_STEP);
  }
  return world;
}

function expectGuildInteraction(counter: MarketWorld, place: typeof guildPitches[number]) {
  const waypoint = { ...place, label: place.service };
  expect(counter.nearby).toBe(place.id);
  const joined = stepMarket({ ...counter, waypoint }, { x: 0, z: 0, interact: true }, WORLD_STEP);
  expect(joined.open).toBe(place.id);
  expect(joined.waypoint).toEqual(waypoint);
}

describe('Caravan Exchange streets', () => {
  it('connects the market counters by walking through the main lane', () => {
    let world = createMarketWorld();
    for (const place of marketPlaces) {
      world = go(world, 'x', 0);
      world = go(world, 'z', place.z + (place.id === 'rack' || place.id === 'faucet' ? -.85 : .95));
      world = go(world, 'x', place.x);
      expect(world.nearby).toBe(place.id);
      world = stepMarket(world, { x: 0, z: 0, interact: true }, WORLD_STEP);
      expect(world.open).toBe(place.id);
      expect(stepMarket(world, { x: 1, z: 1, interact: false }, WORLD_STEP)).toBe(world);
      world = stepMarket(world, { x: 0, z: 0, interact: true }, WORLD_STEP);
    }
  });

  it('blocks the bank hall and opens the forecourt straight to the Guild entrance', () => {
    const south = go(createMarketWorld(), 'z', -15.6);
    expect(south.player.z).toBeGreaterThan(-10.15);
    const atBank = go(createMarketWorld(), 'z', -6.85);
    const front = go(atBank, 'x', guildEntrance.x);
    expect(front.player.x).toBeGreaterThanOrEqual(guildEntrance.x);
    expect(go(front, 'z', -13.3).player.z).toBeLessThanOrEqual(-13.3);
  });

  it('connects the main square, Guild desks and all six pitches through the public doors', () => {
    const crossing = go(createMarketWorld(), 'z', guildCrossing.z);
    const entrance = go(crossing, 'x', guildEntrance.x);
    const hall = go(entrance, 'z', guildCourtDoor.z);
    for (const place of guildDesks) {
      const row = go(hall, 'z', place.publicPoint.z);
      expectGuildInteraction(go(row, 'x', place.publicPoint.x), place);
    }
    const cartRoad = go(hall, 'x', guildGoodsLane.x);
    expect(cartRoad.player.x).toBeGreaterThan(guildCourtDoor.x);
    const court = go(cartRoad, 'z', guildGoodsLane.z);
    for (const place of guildPitches.slice(0, 6)) {
      const aisle = go(court, 'x', place.x);
      expectGuildInteraction(go(aisle, 'z', place.z + pitchFacing(place.pitch) * .82), place);
    }
  });
});
