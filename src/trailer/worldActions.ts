import { BASIN_SWORD } from '../free-roam/sim/attackTiming';
import { distance } from '../free-roam/sim/collision';
import { frontierCombat, type FrontierEnemy } from '../free-roam/sim/field/frontier';
import { withPrompt } from '../free-roam/sim/interact';
import { supportBelow } from '../free-roam/sim/spineSurfaces';
import { groundHeight } from '../free-roam/sim/terrain';
import { EMPTY_INPUT, createRoam, stepRoam } from '../free-roam/sim/world';
import type { Point, RoamInput, RoamSnapshot } from '../free-roam/sim/types';

export function stagedPlayer(x: number, z: number, yaw: number, ceiling = 0): RoamSnapshot {
  const world = createRoam();
  const y = ceiling ? supportBelow('basin', x, z, ceiling).y : groundHeight(x, z);
  return withPrompt({ ...world, player: { ...world.player, x, y, z, yaw } });
}

export function seedCaravan(): RoamSnapshot {
  const initial = createRoam();
  const { x, z, yaw } = initial.vehicles.shuttle;
  const boarding = [0, Math.PI / 2, Math.PI, -Math.PI / 2]
    .map((angle) => stagedPlayer(x + Math.cos(angle) * 2.55, z + Math.sin(angle) * 2.55, yaw))
    .find((world) => world.prompt?.kind === 'board');
  if (!boarding) throw new Error('The trailer shuttle has no boarding prompt.');
  let world = stepRoam(boarding, { ...EMPTY_INPUT, interact: true });
  if (world.player.ride !== 'passenger') throw new Error('The trailer shuttle could not be boarded.');
  for (let index = world.tick; index < 467; index++) world = stepRoam(world);
  return world;
}

function move(world: RoamSnapshot, target: Point, run = false): RoamInput {
  return { ...EMPTY_INPUT, x: target.x - world.player.x, z: target.z - world.player.z, run };
}

export function bridgeInput(world: RoamSnapshot, tick: number): RoamInput {
  if (tick < 35 || (tick > 172 && tick < 282) || world.player.x >= 28.8) return EMPTY_INPUT;
  return move(world, { x: 31.6, z: -35.65 });
}

export function ridgeInput(world: RoamSnapshot, tick: number): RoamInput {
  if (world.player.ride !== 'flight') return { ...EMPTY_INPUT, launch: true };
  if (tick < 142) return { ...move(world, { x: 83, z: -113 }), ascend: true };
  return move(world, { x: 145, z: -150 });
}

export function basinRevealInput(world: RoamSnapshot, tick: number): RoamInput {
  if (tick < 200) return ridgeInput(world, tick);
  if (tick < 345) return { ...EMPTY_INPUT, ascend: true };
  return { ...EMPTY_INPUT, x: -.48, z: 1 };
}

export function watchApproach(world: RoamSnapshot): RoamInput {
  const goal = { x: -110, z: -60.1 };
  return distance(world.player, goal) > .12 ? move(world, goal) : EMPTY_INPUT;
}

export function watchEnemies(world: RoamSnapshot) {
  return world.frontier.enemies.filter(({ pocket }) => pocket === 'watch-pack');
}

function nearest(world: RoamSnapshot) {
  return watchEnemies(world).reduce<FrontierEnemy | undefined>((best, enemy) =>
    enemy.health > 0 && (!best || distance(enemy, world.player) < distance(best, world.player)) ? enemy : best, undefined);
}

export function watchBattle() {
  let sword = false, frost = false, fault = false, wantFaultAt = 0;
  return (world: RoamSnapshot, tick: number): RoamInput => {
    const target = nearest(world), player = world.player;
    if (!target || tick < 28) return EMPTY_INPUT;
    const reach = distance(player, target);
    const advance = move(world, target);
    const withdraw = { ...advance, x: -advance.x, z: -advance.z, run: true };
    if (!sword) {
      if (reach > BASIN_SWORD.reach - .33 || !frontierCombat(world)) return advance;
      sword = true;
      return { ...advance, attack: true };
    }
    if (!frost) {
      if (player.swingTick !== null) return EMPTY_INPUT;
      if (reach < 3.2 && tick < 420) return withdraw;
      frost = true;
      wantFaultAt = tick + 40;
      return { ...advance, selectSpell: 'frost-shard', cast: true };
    }
    if (!fault) {
      if (world.magic.cast) return EMPTY_INPUT;
      if (tick < wantFaultAt) return reach < 2.7 ? withdraw : EMPTY_INPUT;
      if (reach > 2.85) return advance;
      fault = true;
      return { ...advance, selectSpell: 'fault-ring', cast: true };
    }
    if (world.magic.cast) return EMPTY_INPUT;
    if (reach > BASIN_SWORD.reach - .35) return advance;
    return { ...advance, attack: true };
  };
}

export function watchBattleAndDepart() {
  const battle = watchBattle();
  return (world: RoamSnapshot, tick: number): RoamInput => {
    if (tick > 251 && !nearest(world)) return move(world, { x: -103, z: -32 }, true);
    return battle(world, tick);
  };
}
