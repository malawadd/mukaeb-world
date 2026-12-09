import { expect, it } from 'vitest';
import type { Point, RoamInput } from '../../free-roam/sim/types';
import { glassbackBeats, glassbackLayout as layout, type GlassbackSide, type GlassbackState } from './glassback';
import { lanternScenery } from './lanternArt';
import { createLantern, lanternGuide, stepLantern } from './lanternSimulation';

const neutral: RoamInput = { x: 0, z: 0, run: false, interact: false, launch: false, ascend: false, descend: false, attack: false };
const resume = { room: 'matron', dry: false, cargo: { shipment: 'light', yard: 'bank', gallery: 'quiet', integrity: 100 }, cleared: 0 } as const;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const south = (at: Point, clearance = 1.43) => ({ x: at.x, z: at.z + clearance });

function begin() {
  let world = createLantern(false, 'reserve', resume);
  const scene = lanternScenery('matron');
  function press(input: Partial<RoamInput> = {}) {
    world = stepLantern(world, { ...neutral, ...input }, scene);
    expect(world.player.health, world.matron?.notice).toBeGreaterThan(0);
  }
  function walk(at: Point, run = true) {
    for (let tick = 0; tick < 500 && distance(world.player, at) > .12; tick++) {
      press({ x: at.x - world.player.x, z: at.z - world.player.z, run });
    }
    expect(distance(world.player, at), `Walk to ${at.x},${at.z} from ${world.player.x},${world.player.z}`).toBeLessThanOrEqual(.12);
  }
  function until(predicate: (state: GlassbackState) => boolean) {
    for (let tick = 0; tick < 500 && !predicate(world.matron!); tick++) press();
    expect(predicate(world.matron!), `${world.matron?.phase}: ${world.matron?.notice}`).toBe(true);
  }
  return { read: () => world, press, walk, until };
}

it('moves from the persisted freight checkpoint through the entire Matron encounter in authored collision', () => {
  const run = begin();
  expect(run.read().player).toMatchObject({ ...layout.spawn, health: 6 });
  run.walk(south(layout.supply, 1.15));
  run.press({ interact: true });
  for (const [index, side] of (['west', 'east'] as GlassbackSide[]).entries()) {
    const beat = glassbackBeats[index];
    const bell = beat.bells[side];
    const bellFront = south(bell);
    run.walk({ x: bell.x, z: index === 0 ? 12.8 : 9.82 });
    run.walk(bellFront);
    run.press({ cast: true });
    run.until(state => state.lit === side);
    expect(lanternGuide(run.read()).attack).toBe(`Ring ${side} bell`);
    run.press({ attack: true });
    run.until(state => state.phase === 'locked');
    run.walk(south(bell, 3.65));
    run.until(state => state.phase === 'opening');
    run.walk(south(beat.work[side]));
    run.press(index === 0 ? { interact: true } : { attack: true });
    expect(run.read().checkpoint).toMatchObject({ room: 'matron', cleared: index + 1 });
  }
  const final = glassbackBeats[2];
  run.walk(south(layout.panels.east));
  run.press({ interact: true });
  expect(run.read().matron?.lit).toBeNull();
  run.walk(south(final.bells.east), false);
  expect(lanternGuide(run.read()).prompt).toBe('Lay reserve shoot');
  run.press({ interact: true });
  run.until(state => state.phase === 'opening');
  run.walk(south(final.work.east));
  run.press({ interact: true });
  expect(run.read()).toMatchObject({ cleared: true, attempts: 0, player: { health: 6 }, matron: { phase: 'clear', cleared: 3 },
    checkpoint: { room: 'matron', cleared: 3, cargo: { integrity: 100 } } });
  const restored = createLantern(false, 'reserve', run.read().checkpoint);
  expect(restored.player).toMatchObject(layout.spawn);
  expect(lanternGuide(restored).prompt).toBe('Return to West Spring');
});
