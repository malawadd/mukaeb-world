import type { OrchardCeramic } from './orchardCeramic';
import { createOrchardGraft, orchardGraftGuide, stepOrchardGraft, type OrchardGraftState } from './orchardRoomsGraft';
import type { OrchardActor, OrchardRoom, OrchardRoomGuide } from './orchardRoomsLayout';
import { createOrchardSpan, orchardSpanGuide, stepOrchardSpan, type OrchardSpanState } from './orchardRoomsSpan';

export { orchardCrossing, orchardFooting, orchardForks, orchardGraftStations, orchardRoomSpawn, orchardSpanStations, orchardWash, orchardWashBlocked } from './orchardRoomsLayout';
export type { ForkId, OrchardActor, OrchardRoom, OrchardRoomGuide, SpanAnchor, SpanRoute } from './orchardRoomsLayout';
export type { OrchardGraftState } from './orchardRoomsGraft';
export type { OrchardSpanState } from './orchardRoomsSpan';

export type OrchardRoomsState = {
  room: OrchardRoom;
  tick: number;
  dry: boolean;
  partySize: number;
  span: OrchardSpanState;
  graft: OrchardGraftState;
};

export function createOrchardRooms(dry = false, kiln?: OrchardCeramic): OrchardRoomsState {
  return { room: 'span', tick: 0, dry, partySize: 1, span: createOrchardSpan(dry), graft: createOrchardGraft(dry, 0, kiln) };
}

export function stepOrchardRooms(previous: OrchardRoomsState, party: readonly OrchardActor[], tick: number): OrchardRoomsState {
  if (previous.room === 'complete' || tick <= previous.tick) return previous;
  const ordered = party.length < 2 ? party : [...party].sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
  const next = { ...previous, tick, partySize: party.length };
  if (previous.room === 'span') {
    const span = stepOrchardSpan(previous.span, ordered, tick);
    if (span.delivered) return { ...next, room: 'graft', span, graft: createOrchardGraft(previous.dry, tick, previous.graft.kiln) };
    return { ...next, span };
  }
  const graft = stepOrchardGraft(previous.graft, ordered, tick);
  return { ...next, graft, room: graft.delivered ? 'complete' : 'graft' };
}

export function orchardRoomsGuide(state: OrchardRoomsState, actor: OrchardActor): OrchardRoomGuide {
  return state.room === 'span' ? orchardSpanGuide(state.span, actor, state.partySize)
    : orchardGraftGuide(state.graft, actor, state.partySize);
}
