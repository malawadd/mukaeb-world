import type { SpellId } from './spells/types';
import type { Position, RoamSnapshot } from './types';

export type SoundCue = `${SpellId}-${'release' | 'impact'}`
  | 'ridge-lightning-charge' | 'sunthread-beam-loop' | 'cast-fizzle'
  | 'salt-skitter' | 'glass-lizard' | 'dune-hare' | 'lantern-moth' | 'ridge-kite'
  | 'silt-hound-tell' | 'shardback-tell' | 'field-discovery' | 'field-pickup' | 'field-activity'
  | 'field-chime-low' | 'field-chime-middle' | 'field-chime-high'
  | 'sword-swing' | 'sword-hit' | 'shield-block' | 'player-hit' | 'father-tell' | 'practice-success' | 'restore-focus';

export type SoundEvent = { id: number; tick: number; cue: SoundCue; at: Position };
export type SoundState = { nextId: number; events: SoundEvent[] };
const queueLimit = 20;

export function createSound(): SoundState {
  return { nextId: 1, events: [] };
}

export function emitSound(world: RoamSnapshot, cue: SoundCue, at: Position = world.player): RoamSnapshot {
  const { nextId, events } = world.sound;
  const { x, y, z } = at;
  if (events.some((event) => event.tick === world.tick && event.cue === cue
    && event.at.x === x && event.at.y === y && event.at.z === z)) return world;
  const event = { id: nextId, tick: world.tick, cue, at: { x, y, z } };
  return { ...world, sound: { nextId: nextId + 1, events: [...events.slice(-(queueLimit - 1)), event] } };
}
