import { describe, expect, it } from 'vitest';
import type { Point, RoamInput } from '../../free-roam/sim/types';
import { bossConductorSites } from './boss';
import { animalHome, animalStations, waterStations, waterTargets } from './rooms';
import { vaultScenery } from './vaultArt';
import { createVault, stepVault, type VaultState } from './vaultSimulation';

const neutral: RoamInput = { x: 0, z: 0, run: false, interact: false, launch: false,
  ascend: false, descend: false, attack: false };
const distance = (from: Point, to: Point) => Math.hypot(from.x - to.x, from.z - to.z);

function begin(dry: boolean) {
  let state = createVault(dry);
  const read = () => state;
  function press(input: Partial<RoamInput> = {}) {
    state = stepVault(state, { ...neutral, ...input }, vaultScenery(state.room));
    return state;
  }
  function until(predicate: (state: VaultState) => boolean, label: string, limit = 600, input: Partial<RoamInput> = {}) {
    for (let frame = 0; frame < limit && !predicate(state); frame++) press(input);
    expect(predicate(state), `${label} at tick ${state.tick}: ${state.notice || state.rooms.water.notice}`).toBe(true);
  }
  function move(target: Point, run = true, tolerance = .13) {
    const room = state.room;
    for (let frame = 0; frame < 500 && state.room === room && distance(state.player, target) > tolerance; frame++) {
      press({ x: target.x - state.player.x, z: target.z - state.player.z, run });
    }
    expect(distance(state.player, target), `${room} route to ${JSON.stringify(target)} from ${JSON.stringify(state.player)}`).toBeLessThanOrEqual(tolerance);
  }
  function use(target?: Point) {
    if (target) move(target);
    return press({ interact: true });
  }
  return { read, press, until, move, use };
}

type Expedition = ReturnType<typeof begin>;

function openPumps(expedition: Expedition, dry: boolean) {
  const { read, until, use, move } = expedition;
  const { feed, relayLeft, relayRight } = waterStations;
  use(relayLeft);
  use(relayRight);
  move(feed);
  until(state => state.rooms.water.left === 1 && state.rooms.water.right === 1, 'fill valves open');
  use();
  until(state => state.rooms.water.leftFill >= 30.8 && state.rooms.water.rightFill >= 30.8, 'first marks');
  use();
  use();
  until(state => state.rooms.water.round === 1, 'first latch seated');

  const low = dry ? 'left' : 'right', high = dry ? 'rightFill' : 'leftFill';
  const sign = dry ? -1 : 1;
  const meterStanding = { x: 1.22 * sign, z: 7.21 }, runnerStanding = { x: 1.55 * sign, z: 6.78 };
  move(meterStanding);
  use();
  use(runnerStanding);
  until(state => state.rooms.water[low] === 2, 'drain starts');
  use();
  move(meterStanding);
  const required = waterTargets(read().rooms.water)[dry ? 'right' : 'left'];
  until(state => state.rooms.water[high] >= required - .3, 'second marks');
  use();
  use();
  until(state => state.room === 'animal', 'second latch seated');
  expect(read().rooms.water.faults).toBe(0);
}

function rescueBrineback(expedition: Expedition) {
  const { read, move, press, until, use } = expedition;
  use(animalStations.bell);
  expect(read().rooms.animal.aidReady).toBe(true);
  use(animalHome);
  expect(read().rooms.animal.leader).toBe('guest');
  move(animalStations.hearth, false);
  until(state => state.rooms.animal.stage === 2 && distance(state.rooms.animal.pup, animalStations.hearth) < 3,
    'pup reaches hearth');
  press({ interact: true });
  expect(read().room).toBe('boss');
  expect(read().rooms.animal.retreats).toBe(0);
  expect(read().rooms.animal.pup.behavior).toBe('rescued');
}

function defeatCopperback(expedition: Expedition) {
  const { read, move, press, until } = expedition;
  for (let coil = 0; coil < 3; coil++) {
    const conductor = bossConductorSites(read().boss).find(site => site.active)!;
    const outward = { x: conductor.x / 7.5, z: conductor.z / 7.5 };
    const lure = { x: conductor.x + outward.x * 1.6, z: conductor.z + outward.z * 1.6 };
    move(lure);
    until(state => state.boss.phase === 'windup' || state.boss.phase === 'locked', 'start windup');
    press({ interact: true });
    until(state => state.boss.phase === 'locked', 'charge locks');
    move({ x: lure.x + outward.z * 2.38, z: lure.z - outward.x * 2.38 });
    until(state => state.boss.phase === 'exposed', 'conductor grounds charge', 145);

    const target = read().boss, player = read().player, d = distance(player, target);
    move({ x: target.x + (player.x - target.x) / d * 1.35, z: target.z + (player.z - target.z) / d * 1.35 });
    until(state => state.boss.stage > coil, `break coil ${coil + 1}`, 168, { attack: true });
  }
}

describe('Undertow Vault traversal', () => {
  it.each([false, true])('clears all three chambers with movement and action input, dry=%s', dry => {
    const expedition = begin(dry);
    openPumps(expedition, dry);
    rescueBrineback(expedition);
    defeatCopperback(expedition);
    const result = expedition.read();
    expect(result).toMatchObject({ room: 'boss', cleared: true, epoch: 2, attempts: 0 });
    expect(result.boss).toMatchObject({ stage: 3, phase: 'defeated' });
    expect(result.player.health).toBeGreaterThan(0);
  });
});

it('restores health at the entrance after a defeat and leaves the completed coils grounded', () => {
  const start = createVault();
  const fallen = { ...start, room: 'boss' as const, dressingUsed: true, boss: { ...start.boss, stage: 2, conductor: 3 },
    player: { ...start.player, health: 0 } };
  const next = stepVault(fallen, { ...neutral, interact: true }, vaultScenery('boss'));
  expect(next).toMatchObject({ attempts: 1, dressingUsed: false, boss: { phase: 'idle', stage: 2, conductor: 3 }, player: { health: 6 } });
});
