import type { Npc, Point, Position } from './types';
import type { SaltFreight } from './saltFreight';

export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';
export type DayCycle = { phase: DayPhase; progress: number; daylight: number; lanterns: number };

export type NpcActivity = 'tend' | 'load' | 'drive' | 'carry' | 'walk' | 'lantern' | 'market' | 'well' | 'rest' | 'talk';
export type NpcRole = 'stablehand' | 'driver' | 'keeper' | 'porter' | 'resident' | 'district-worker';

export type LiveNpc = Npc & {
  role: NpcRole;
  activity: NpcActivity;
  speed: number;
  waypoint: number;
  wait: number;
};

export type CargoOwner = 'depot' | 'nima' | 'player' | 'rack' | 'shuttle' | 'crossing' | 'porter' | 'stockpile';
export type SupplyDelivery = {
  owner: CargoOwner;
  ownerTick: number;
  sequence: number;
  helpOwner: CargoOwner;
  helpTick: number;
  helpGround: Position;
  completed: number;
  assisted: number;
  lastArrival: number;
};

export type LifeState = {
  day: DayCycle;
  npcs: readonly LiveNpc[];
  delivery: SupplyDelivery;
  saltFreight: SaltFreight;
  stopSince: number;
};

export type WorkPoint = Point & { work: NpcActivity; wait: number };
