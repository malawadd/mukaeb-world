import { groundHeight } from './terrain';
import type { Point, Position, RoamSnapshot, VehicleState } from './types';

type FreightPhase = 'loading' | 'delivery' | 'east-stop' | 'unloading' | 'return';
type FreightOwner = 'glasswind-rack' | 'cart' | 'court-rack';
export type SaltFreight = {
  cart: VehicleState;
  phase: FreightPhase;
  owner: FreightOwner;
  completed: number;
  cycle: number;
  phaseTick: number;
};

export const SALT_FREIGHT_DOCKS = {
  glasswind: { x: 80, z: 140 }, east: { x: 77, z: 34 }, court: { x: -7, z: 33 },
} as const;

const rack = {
  'glasswind-rack': { x: 80.9, z: 141.2 }, 'court-rack': { x: -7.9, z: 34.2 },
};
const speed = 7.8;
const dockTicks = 360;
const weighTicks = 270;
const transferTick = 164;

const eastRoute = [
  SALT_FREIGHT_DOCKS.glasswind, { x: 113, z: 131 }, { x: 148, z: 110 }, { x: 148, z: 56 },
  { x: 112.5, z: 31.4 }, { x: 94, z: 32 }, SALT_FREIGHT_DOCKS.east,
];
const courtRoute = [SALT_FREIGHT_DOCKS.east, { x: 61, z: 33.7 }, { x: 22, z: 33.5 }, SALT_FREIGHT_DOCKS.court];
const returnRoute = [SALT_FREIGHT_DOCKS.court, { x: 1, z: 26 }, { x: 60, z: 26.55 }, { x: 94, z: 27.4 }, { x: 110.5, z: 26.6 },
  { x: 144, z: 55 }, { x: 145, z: 108 }, { x: 112, z: 127.5 }, SALT_FREIGHT_DOCKS.glasswind];

function travelRoute(points: readonly Point[]) {
  let duration = 0;
  const legs = points.slice(1).map((end, index) => {
    const start = points[index];
    const dx = end.x - start.x, dz = end.z - start.z;
    const yaw = Math.atan2(dx, dz);
    const ticks = Math.ceil(60 * Math.hypot(dx, dz) / speed);
    const leg = { start, dx, dz, yaw, tick: duration, ticks };
    duration += ticks;
    return leg;
  });
  return { legs, duration };
}

const eastbound = travelRoute(eastRoute), courtbound = travelRoute(courtRoute), home = travelRoute(returnRoute);
export const SALT_FREIGHT_CYCLE_TICKS = dockTicks * 2 + weighTicks + eastbound.duration + courtbound.duration + home.duration;

function cartAt(x: number, z: number, yaw: number, pace: number): VehicleState {
  return { x, z, y: groundHeight(x, z), yaw, speed: pace };
}

function turn(from: number, to: number, amount: number) {
  const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + difference * amount;
}

function drive(route: ReturnType<typeof travelRoute>, tick: number) {
  const index = route.legs.findIndex((leg) => tick < leg.tick + leg.ticks);
  const leg = route.legs[index];
  const progress = (tick - leg.tick) / leg.ticks;
  const limit = .12;
  let { yaw } = leg;
  if (progress < limit && index > 0) yaw = turn(route.legs[index - 1].yaw, yaw, .5 + progress / (limit * 2));
  if (progress > 1 - limit && index + 1 < route.legs.length) {
    yaw = turn(yaw, route.legs[index + 1].yaw, (progress - (1 - limit)) / (limit * 2));
  }
  return cartAt(leg.start.x + leg.dx * progress, leg.start.z + leg.dz * progress, yaw, speed);
}

function parked(at: Point, incoming: ReturnType<typeof travelRoute>, outgoing: ReturnType<typeof travelRoute>, progress: number) {
  return cartAt(at.x, at.z, turn(incoming.legs.at(-1)!.yaw, outgoing.legs[0].yaw, progress), 0);
}

export function saltFreightAt(tick: number): SaltFreight {
  const cycle = Math.floor(tick / SALT_FREIGHT_CYCLE_TICKS);
  let phaseTick = tick % SALT_FREIGHT_CYCLE_TICKS;
  if (phaseTick < dockTicks) {
    const owner = phaseTick < transferTick ? 'glasswind-rack' : 'cart';
    return { cart: parked(SALT_FREIGHT_DOCKS.glasswind, home, eastbound, phaseTick / dockTicks), phase: 'loading', owner, completed: cycle, cycle, phaseTick };
  }
  phaseTick -= dockTicks;
  if (phaseTick < eastbound.duration) return { cart: drive(eastbound, phaseTick), phase: 'delivery', owner: 'cart', completed: cycle, cycle, phaseTick };
  phaseTick -= eastbound.duration;
  if (phaseTick < weighTicks) return { cart: parked(SALT_FREIGHT_DOCKS.east, eastbound, courtbound, phaseTick / weighTicks),
    phase: 'east-stop', owner: 'cart', completed: cycle, cycle, phaseTick };
  phaseTick -= weighTicks;
  if (phaseTick < courtbound.duration) return { cart: drive(courtbound, phaseTick), phase: 'delivery', owner: 'cart', completed: cycle, cycle, phaseTick };
  phaseTick -= courtbound.duration;
  if (phaseTick < dockTicks) {
    const unloaded = phaseTick >= transferTick;
    return { cart: parked(SALT_FREIGHT_DOCKS.court, courtbound, home, phaseTick / dockTicks), phase: 'unloading',
      owner: unloaded ? 'court-rack' : 'cart', completed: cycle + Number(unloaded), cycle, phaseTick };
  }
  phaseTick -= dockTicks;
  return { cart: drive(home, phaseTick), phase: 'return', owner: 'court-rack', completed: cycle + 1, cycle, phaseTick };
}

function rackPosition(owner: Exclude<FreightOwner, 'cart'>): Position {
  const { x, z } = rack[owner];
  return { x, z, y: groundHeight(x, z) };
}

function transfer(from: Position, to: Position, amount: number): Position {
  return { x: from.x + (to.x - from.x) * amount, z: from.z + (to.z - from.z) * amount,
    y: from.y + (to.y - from.y) * amount + Math.sin(amount * Math.PI) * .32 };
}

export function saltFreightPosition(world: Pick<RoamSnapshot, 'life'>, reducedMotion = false): Position {
  const { cart, phase, owner, phaseTick } = world.life.saltFreight;
  const aboard = { x: cart.x - Math.sin(cart.yaw) * 1.04, y: cart.y + 1.08, z: cart.z - Math.cos(cart.yaw) * 1.04 };
  const ratio = (phaseTick - transferTick) / 40;
  if (!reducedMotion && ratio >= 0 && ratio < 1) {
    if (phase === 'loading') return transfer(rackPosition('glasswind-rack'), aboard, ratio);
    if (phase === 'unloading') return transfer(aboard, rackPosition('court-rack'), ratio);
  }
  return owner === 'cart' ? aboard : rackPosition(owner);
}
