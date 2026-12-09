import { describe, expect, it } from 'vitest';
import { findMarketRoute } from '../market/marketRoute';
import { WORLD_STEP, type GroundPoint } from '../playground/world';
import { marketBasinGate, marketTourStops, storyMarketModel } from './storyMarketModel';

type Model = ReturnType<typeof storyMarketModel>;
type World = ReturnType<Model['create']>;

function walk(model: Model, world: World, target: GroundPoint) {
  const route = findMarketRoute(world.player, target);
  if (!route) throw new Error('No route to the market stop.');
  for (const point of route.points.slice(1)) {
    for (let tick = 0; tick < 900; tick++) {
      const x = point.x - world.player.x;
      const z = point.z - world.player.z;
      const distance = Math.hypot(x, z);
      if (distance < .12) break;
      world = model.step(world, { x: x / distance, z: z / distance, interact: false }, WORLD_STEP);
    }
    expect(Math.hypot(point.x - world.player.x, point.z - world.player.z)).toBeLessThan(.12);
  }
  return world;
}

const interact = (model: Model, world: World) => model.step(world, { x: 0, z: 0, interact: true }, WORLD_STEP);

describe('story market', () => {
  it('offers the ordered introductions and keeps the gate locked during the tour', () => {
    let index = 0;
    const model = storyMarketModel('tour', () => index);
    const early = walk(model, model.create(), marketTourStops[2]);
    expect(interact(model, early).open).toBeNull();
    let world = model.create();
    for (const stop of marketTourStops) {
      const opened = interact(model, walk(model, world, stop));
      expect(opened.open).toBe(stop.id);
      world = interact(model, opened);
      index = Math.min(index + 1, marketTourStops.length - 1);
    }
    expect(interact(model, walk(model, world, marketBasinGate)).open).toBeNull();
  });

  it('opens the gate on revisits and lets players greet vendors in any order', () => {
    const model = storyMarketModel('revisit', () => 0);
    expect(interact(model, model.create()).open).toBeNull();
    const reverse = [...marketTourStops].reverse();
    let world = model.create();
    for (const stop of reverse) {
      const opened = interact(model, walk(model, world, stop));
      expect(opened.open).toBe(stop.id);
      world = interact(model, opened);
    }
    expect(interact(model, walk(model, world, marketBasinGate)).open).toBe(marketBasinGate.id);
  });
});
