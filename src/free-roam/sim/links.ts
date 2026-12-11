import { ATTACK_CONTACT_TICK, ATTACK_TICKS } from './attackTiming';
import type { Player, RoamInput, RoamSnapshot } from './types';
import type { GearId } from '../../dungeons/catalog';

export type Strike = 'slash' | 'return' | 'finish' | 'gear';
export type Link = 'sword' | 'gear';

export function withGear(world: RoamSnapshot, gear: GearId): RoamSnapshot {
  return { ...world, player: { ...world.player, gear } };
}

export function playLink(player: Player, input: RoamInput, tick: number): Player {
  const action = input.hand ? 'gear' : input.attack ? 'sword' : undefined;
  if (player.swingTick !== null) {
    if (!action || player.queued || tick - player.swingTick < ATTACK_CONTACT_TICK) return player;
    return { ...player, queued: action };
  }
  const next = player.queued ?? action;
  if (!next) return player;
  const previous = tick <= (player.linkUntil ?? -1) ? player.strike : undefined;
  const strike = next === 'gear' ? next : previous === 'slash' ? 'return'
    : previous === 'gear' || previous === 'return' ? 'finish' : 'slash';
  return { ...player, strike, queued: undefined, linkUntil: tick + ATTACK_TICKS + 12,
    swingTick: tick, speed: 0, gait: 'idle' };
}

export function contactStyle(player: Player) {
  const hand = player.strike === 'gear' ? player.gear : undefined;
  const heavy = player.strike === 'finish' || hand === 'gauntlets';
  const reach = hand === 'cannon' ? 3.8 : hand === 'bloom' || hand === 'magnet' ? 1.18 : 0;
  const slow = hand === 'frost' ? 108 : hand === 'bloom' ? 72 : hand === 'magnet' ? 40 : 0;
  const wide = hand === 'sun' || hand === 'gauntlets';
  return { damage: heavy || hand === 'gloves' ? 2 : 1, reach, slow, wide };
}
