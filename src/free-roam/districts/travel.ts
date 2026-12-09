import type { RoamSnapshot } from '../sim/types';

export function districtCargoWeight(world: RoamSnapshot) {
  const run = world.district?.runs.east;
  if (!run || run.completed || typeof run.facts.weight !== 'number') return 0;
  const cart = world.vehicles.cart;
  return Math.abs(cart.x - 76) < 22 && Math.abs(cart.z - 29) < 24 ? run.facts.weight : 0;
}

export function districtClothWeight(world: RoamSnapshot) {
  const run = world.district?.runs.court;
  if (!run || run.completed || Math.abs(world.player.x + 31) > 27 || Math.abs(world.player.z - 8) > 29) return 0;
  return run.facts.cloth === 'doubled' ? 2 : run.facts.cloth === 'open' ? 1 : 0;
}

export function ridgeGust(world: RoamSnapshot) {
  const run = world.district?.runs.ridge;
  const { x, y, z } = world.player;
  if (!run?.changed || run.completed || x < 106 || x > 147 || z > -131 || y < 44) return 0;
  return (.72 + Math.sin(world.tick * .013) * .43) / 60;
}
