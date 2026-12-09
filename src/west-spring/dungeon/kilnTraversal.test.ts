import { describe, expect, it } from 'vitest';
import type { Point, RoamInput } from '../../free-roam/sim/types';
import { kilnScenery } from './kilnArt';
import { createAshglass, stepAshglass, type AshglassState } from './kilnSimulation';
import { kilnBand, kilnReleaseLine, kilnSectors, kilnStations, kilnStrikeWindow, sweepRadius, type Sector } from './kilnTrial';

const neutral: RoamInput = { x: 0, z: 0, run: false, interact: false, launch: false,
  ascend: false, descend: false, attack: false };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

function enterKiln(dry: boolean) {
  let state = createAshglass(dry);
  const scene = kilnScenery(), read = () => state;
  function frame(input: Partial<RoamInput> = {}) {
    const { cinderwing, wards } = state.kiln;
    const cast = cinderwing.behavior === 'sweeping' && distance(state.player, cinderwing) < sweepRadius + 1.15
      && state.tick >= (wards.guest?.ready ?? 0);
    state = stepAshglass(state, { ...neutral, cast, ...input }, scene);
  }
  function until(predicate: (world: AshglassState) => boolean, label: string, cap = 420) {
    for (let i = 0; i < cap && !predicate(state) && state.player.health; i++) frame();
    expect(predicate(state), `${label}, tick ${state.tick}: ${state.kiln.notice}`).toBe(true);
  }
  function move(target: Point) {
    for (let i = 0; i < 340 && distance(state.player, target) > .17 && state.player.health; i++) {
      frame({ x: target.x - state.player.x, z: target.z - state.player.z, run: true });
    }
    expect(distance(state.player, target), `Walk to ${JSON.stringify(target)} from ${JSON.stringify(state.player)}`).toBeLessThan(.17);
  }
  function tap() { frame({ interact: true }); }
  return { read, frame, until, move, tap };
}

type Expedition = ReturnType<typeof enterKiln>;

function atBench({ read, move, tap }: Expedition) {
  if (read().player.z < 6.65) move({ x: 0, z: 6.65 });
  move({ x: 0, z: 8.76 });
  tap();
  move({ x: 0, z: 6.65 });
}

function stepToward(from: Point, toward: Point, stride: number) {
  const span = distance(from, toward);
  return { x: from.x + (toward.x - from.x) * stride / span, z: from.z + (toward.z - from.z) * stride / span };
}

function operate(expedition: Expedition, sector: Sector, mode: 0 | 1 | 2) {
  const fan = kilnStations.bellows[sector], shelf = kilnStations.seams[sector];
  expedition.move(stepToward(fan, shelf, 1.63));
  for (let turn = 0; turn < 3 && expedition.read().kiln.bellows[sector] !== mode; turn++) expedition.tap();
  expect(expedition.read().kiln.bellows[sector]).toBe(mode);
}

function setCoat(expedition: Expedition, sector: Sector, layer: 0 | 1) {
  const { read, tap, move, until, frame } = expedition;
  const band = kilnBand(sector, layer, read().kiln.dry);
  const lower = band.low + 6, upper = band.high - 4;
  const current = read().kiln.fractures[sector].temperature;
  if (current < lower || current > upper) {
    operate(expedition, sector, current < lower ? 1 : 2);
    until(world => {
      const temp = world.kiln.fractures[sector].temperature;
      return temp >= lower && temp <= upper;
    }, `${sector} coat ${layer + 1} reaches heat band`);
    operate(expedition, sector, 0);
  }
  move(stepToward(kilnStations.seams[sector], kilnStations.bellows[sector], 1.13));
  tap();
  expect(read().kiln.fractures[sector].phase, read().kiln.notice).toBe('bonding');
  until(world => kilnStrikeWindow(world.kiln.fractures[sector], world.tick), `${sector} strike line`);
  frame({ attack: true });
  expect(read().kiln.fractures[sector].layers, read().kiln.notice).toBe(layer + 1);
}

function flyColdFlue(expedition: Expedition) {
  const { read, until } = expedition;
  const route = kilnReleaseLine(read().kiln.dry);
  atBench(expedition);
  expect(read().kiln.assist).not.toBeNull();
  for (const [leg, sector] of route.entries()) {
    if (leg > 0) operate(expedition, route[leg - 1], 2);
    operate(expedition, sector, 1);
    until(world => world.kiln.releaseLeg === leg + 1, `cinderwing reaches ${sector}`);
  }
}

describe('Ashglass Kiln traversal', () => {
  it.each([false, true])('repairs the kiln and guides the creature from spawn with real player input, dry=%s', dry => {
    const expedition = enterKiln(dry);
    for (const sector of kilnSectors) {
      atBench(expedition);
      expect(expedition.read().kiln.carriers.guest).toBe(2);
      setCoat(expedition, sector, 0);
      setCoat(expedition, sector, 1);
    }
    expect(expedition.read().kiln.phase).toBe('release');
    flyColdFlue(expedition);
    const result = expedition.read();
    expect(result).toMatchObject({ cleared: true, attempts: 0 });
    expect(result.kiln).toMatchObject({ phase: 'complete', releaseLeg: 3, glazeFaults: 0, ventFaults: 0 });
    expect(result.player.health).toBeGreaterThan(0);
  });
});
