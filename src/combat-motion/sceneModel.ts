import type { Vec3 } from '../character/animations/model';
import type { Encounter } from '../creatures/encounterModel';
import type { SpellId } from '../free-roam/sim/spells/types';

export type CombatRole = 'player' | 'father' | 'ochre-bandit' | 'indigo-bandit' | 'creature';

export type StrikeBeat = {
  attacker: string;
  target: string;
  cue: number;
  active: readonly [start: number, end: number];
  kind: 'blade' | 'shield' | 'fist' | 'natural';
  defense?: 'guard' | 'parry' | 'dodge';
  reaction?: string;
  radius?: number;
};

type EffectPlacement = { actor: string; start: number; target?: string; point?: Vec3 };
export type SpellBeat = EffectPlacement & { spell: SpellId; outcome: string };
export type EffectBeat = EffectPlacement & { study: string; variant?: string };

export type CombatScene = Encounter & {
  roles: Readonly<Record<string, CombatRole>>;
  strikes: readonly StrikeBeat[];
  casts?: readonly SpellBeat[];
  effects?: readonly EffectBeat[];
  gap?: { target: string; initial: number };
};

export function combatScene(scene: Omit<CombatScene, 'playback'>): CombatScene {
  return { ...scene, playback: 'once' };
}

export function strike(attacker: string, target: string, cue: number, options: {
  kind?: StrikeBeat['kind'];
  active?: StrikeBeat['active'];
  defense?: StrikeBeat['defense'];
  reaction?: string;
  radius?: number;
} = {}): StrikeBeat {
  const { active = [cue - 1, cue + 1], kind = 'blade', ...rest } = options;
  return { attacker, target, cue, active, kind, ...rest };
}
