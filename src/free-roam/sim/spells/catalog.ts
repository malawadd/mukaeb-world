import type { EffectId } from '../../../character/animations/model';
import type { SpellId } from './types';

export const MAX_FOCUS = 8;
export const FOCUS_TICKS = 120;
export const CHARGE_TICKS = 50;
export const BEAM_PULSE_TICKS = 18;
export const FROST_SLOW_TICKS = 120;
export const PROJECTILE_TRAVEL = {
  'ember-bolt': { stride: .47 },
  'frost-shard': { stride: .4 },
  'clay-orb': { ticks: 42, arc: 7.4, splashRadius: 2.4 },
} as const;

type Spell = {
  id: SpellId;
  label: string;
  cost: number;
  clip: string;
  effect: EffectId;
  release: number;
  duration: number;
  range: number;
  damage: number;
};

export const SPELLS: readonly Spell[] = [
  { id: 'ember-bolt', label: 'Ember Bolt', cost: 1, clip: 'cast-bolt', effect: 'fire-bolt',
    release: 23, duration: 55, range: 14, damage: 1 },
  { id: 'frost-shard', label: 'Frost Shard', cost: 1, clip: 'cast-bolt', effect: 'frost-shard',
    release: 23, duration: 55, range: 13, damage: 1 },
  { id: 'clay-orb', label: 'Clay Orb', cost: 2, clip: 'cast-lob', effect: 'lobbed-orb',
    release: 40, duration: 70, range: 7.6, damage: 2 },
  { id: 'ridge-lightning', label: 'Ridge Lightning', cost: 3, clip: 'cast-release', effect: 'lightning-release',
    release: CHARGE_TICKS + 23, duration: CHARGE_TICKS + 68, range: 16, damage: 3 },
  { id: 'fault-ring', label: 'Fault Ring', cost: 2, clip: 'cast-ground-burst', effect: 'earth-burst',
    release: 48, duration: 83, range: 3.2, damage: 2 },
  { id: 'sunthread-beam', label: 'Sunthread Beam', cost: 3, clip: 'cast-channel', effect: 'beam',
    release: 0, duration: 72, range: 12, damage: 1 },
];

const byId = new Map(SPELLS.map((spell) => [spell.id, spell]));
export function getSpell(id: SpellId) { return byId.get(id)!; }
