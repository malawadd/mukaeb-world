import type { Position } from '../types';

export type ProjectileSpell = 'ember-bolt' | 'frost-shard' | 'clay-orb';
export type SpellId = ProjectileSpell | 'ridge-lightning' | 'fault-ring' | 'sunthread-beam';

export type SpellCast = {
  id: SpellId;
  startedTick: number;
  origin: Position;
  yaw: number;
};

export type SpellProjectile = {
  key: string;
  id: ProjectileSpell;
  position: Position;
  previous: Position;
  origin: Position;
  yaw: number;
  startedTick: number;
};

export type SpellEffect = {
  key: string;
  id: SpellId;
  kind: 'release' | 'impact' | 'beam';
  at: Position;
  origin: Position;
  yaw: number;
  startedTick: number;
  endTick: number;
};

export type MagicState = {
  selected: SpellId;
  focus: number;
  cast: SpellCast | null;
  projectiles: SpellProjectile[];
  effects: SpellEffect[];
  quietSince: number;
};
