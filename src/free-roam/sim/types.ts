import type { LifeState } from './lifeTypes';
import type { GearId } from '../../dungeons/catalog';
import type { Link, Strike } from './links';
import type { FieldState } from './field/types';
import type { DistrictVisit } from '../districts/model';
import type { FrontierState } from './field/frontier';
import type { WildlifeState } from './field/wildlife';
import type { SoundState } from './sound';
import type { MagicState, SpellId } from './spells/types';

export type Zone = 'basin' | 'cistern';
export type Ride = 'foot' | 'horse' | 'driver' | 'passenger' | 'flight';
export type Gait = 'idle' | 'walk' | 'run';
export type Checkpoint = 'settlement' | 'road' | 'ridge' | 'dungeon';

export type Point = { x: number; z: number };
export type Position = Point & { y: number };
export type VehicleState = Position & { yaw: number; speed: number };
export type ShuttleState = VehicleState & { stop: number | null };

export type Player = VehicleState & {
  gait: Gait;
  ride: Ride;
  health: number;
  swingTick: number | null;
  gear?: GearId;
  strike?: Strike;
  queued?: Link;
  linkUntil?: number;
  hitTick: number | null;
  dismountQueued: boolean;
};

export type Monument = Position & {
  id: string;
  w: number;
  h: number;
  d: number;
  color: number;
  kind: 'wall' | 'rock' | 'building' | 'roof' | 'trim';
};

export type Npc = Position & {
  id: string;
  name: string;
  zone: Zone;
  yaw: number;
  lines: string;
};

export type Road = {
  id: string;
  kind: 'wagon' | 'canyon' | 'ridge';
  width: number;
  points: readonly Point[];
};

export type BreakableKind = 'pot' | 'crate' | 'barrier';
export type BreakableState = Position & {
  id: string;
  kind: BreakableKind;
  health: number;
  maxHealth: number;
  broken: boolean;
  brokenTick: number | null;
  w: number;
  d: number;
  h: number;
};

export type MonsterMode = 'patrol' | 'chase' | 'windup' | 'recover' | 'defeated';
export type MonsterState = VehicleState & {
  id: string;
  health: number;
  mode: MonsterMode;
  modeTick: number;
  patrolIndex: number;
  hitTick: number | null;
  slowUntil?: number;
};

export type PromptKind = 'talk' | 'close' | 'horse' | 'drive' | 'board' | 'dismount' | 'enter' | 'exit' | 'cargo-pickup' | 'cargo-drop' | 'field' | 'market' | 'district';
export type Prompt = { kind: PromptKind; label: string; id?: string };
export type Dialogue = { speaker: string; text: string; npcId?: string; startedTick?: number; inspectionPoint?: Position };

export type RoamSnapshot = {
  tick: number;
  zone: Zone;
  player: Player;
  vehicles: { horse: VehicleState; cart: VehicleState; shuttle: ShuttleState };
  dialogue: Dialogue | null;
  prompt: Prompt | null;
  marketGate?: 'open' | 'requested';
  district?: DistrictVisit;
  notice: string | null;
  life: LifeState;
  field: FieldState;
  wildlife: WildlifeState;
  frontier: FrontierState;
  magic: MagicState;
  sound: SoundState;
  monsters: MonsterState[];
  breakables: BreakableState[];
};

export type RoamInput = Point & {
  run: boolean;
  interact: boolean;
  launch: boolean;
  ascend: boolean;
  descend: boolean;
  attack: boolean;
  hand?: boolean;
  selectSpell?: SpellId;
  cast?: boolean;
  districtChoice?: string;
};

