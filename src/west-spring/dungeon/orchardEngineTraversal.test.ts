import { expect, it } from 'vitest';
import type { Point, RoamInput } from '../../free-roam/sim/types';
import { bellrootLayout, bellrootPoses, bellrootTensionBand, type BellrootRoute, type BellrootState } from './bellroot';
import { orchardScenery } from './orchardArt';
import { createOrchard, stepOrchard } from './orchardSimulation';

const neutral: RoamInput = { x: 0, z: 0, run: false, interact: false, launch: false, ascend: false, descend: false, attack: false };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const southOf = (at: Point, offset: number) => ({ ...at, z: at.z + offset });

function begin() {
  const checkpoint = { room: 'engine', dry: false, route: 'bank', stock: 'dry', seated: 0 } as const;
  let world = createOrchard(false, { water: 'nursery', kiln: 'stoves' }, checkpoint);
  const stage = orchardScenery('engine');
  const press = (input: Partial<RoamInput> = {}) => {
    world = stepOrchard(world, { ...neutral, ...input }, stage);
    expect(world.player.health, world.engine?.notice).toBeGreaterThan(0);
  };
  function walk(point: Point) {
    for (let i = 0; i < 420 && distance(world.player, point) > .12; i++) {
      press({ x: point.x - world.player.x, z: point.z - world.player.z, run: true });
    }
    expect(distance(world.player, point), `Walk to ${point.x},${point.z} from ${world.player.x},${world.player.z}`).toBeLessThanOrEqual(.12);
  }
  function until(predicate: (state: BellrootState) => boolean) {
    for (let i = 0; i < 650 && !predicate(world.engine!); i++) press();
    expect(predicate(world.engine!), `${world.engine?.phase} ${world.engine?.notice}`).toBe(true);
  }
  return { press, walk, until, get world() { return world; } };
}

function dodgePoint(state: BellrootState, player: Point) {
  const lane = state.threat!;
  const dx = lane.to.x - lane.from.x, dz = lane.to.z - lane.from.z, length = Math.hypot(dx, dz);
  const side = Math.sign(-dz * (player.x - lane.from.x) + dx * (player.z - lane.from.z)) || 1;
  return { x: player.x - dz / length * side * (lane.width + .8), z: player.z + dx / length * side * (lane.width + .8) };
}

it('walks from the Orchard checkpoint into each working brake using the authored engine collision', () => {
  const run = begin();
  expect(run.world.player).toMatchObject({ ...bellrootLayout.spawn, health: 6 });
  const routes: BellrootRoute[] = ['lower', 'upper', 'lower'];
  for (const [index, route] of routes.entries()) {
    const pose = bellrootPoses[index][route];
    run.walk(southOf(bellrootLayout.rack, 1.5));
    run.press({ interact: true });
    if (!index) run.press({ cast: true });
    if (index < 2) {
      run.walk(southOf(bellrootLayout.toolBench, 1.5));
      run.press(index === 0 ? { interact: true } : { cast: true });
    }
    run.walk(southOf(pose.footing, 1.45));
    run.press({ interact: true });
    run.until(state => state.phase === 'locked');
    if (index) run.walk(dodgePoint(run.world.engine!, run.world.player));
    run.until(state => state.phase === 'brake');
    run.walk(southOf(pose.brake, 1.23));
    const band = bellrootTensionBand(run.world.engine!);
    run.until(state => state.tension >= band.low && state.tension <= band.high);
    run.press({ x: pose.brake.x - run.world.player.x, z: pose.brake.z - run.world.player.z, attack: true });
    expect(run.world.engine?.seated).toBe(index + 1);
    expect(run.world.checkpoint).toMatchObject({ room: 'engine', seated: index + 1 });
  }
  expect(run.world).toMatchObject({ cleared: true, attempts: 0, player: { health: 6 }, engine: { phase: 'clear', seated: 3 } });
});
