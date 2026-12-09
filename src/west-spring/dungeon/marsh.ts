import { marshAdvanceIntake } from './marshIntake';
import type { MarshActor } from './marshLayout';
import { marshAdvanceRaft } from './marshRaft';
import { marshAdvanceRelease } from './marshRelease';
import { createMarsh, marshProgress, type MarshState } from './marshState';
import { marshAdvanceHelpers, marshCall, marshUseTool, marshWork } from './marshWork';

export { marshGuide } from './marshGuide';
export type { MarshGuide } from './marshGuide';
export { marshHeight, marshIntakeNames, marshLayout, marshOutcomeNames, marshWalkable, marshWeights, marshWeightNames } from './marshLayout';
export type { MarshActor, MarshIntake, MarshOutcome, MarshWeight } from './marshLayout';
export { marshCurrent } from './marshRaft';
export { createMarsh, marshDismount, marshProgress, marshRaftIntegrity, marshSeat } from './marshState';
export type { MarshHelper, MarshHeron, MarshOptions, MarshPhase, MarshProgress, MarshRaft,
  MarshShell, MarshShoal, MarshState } from './marshState';

export function retryMarsh(state: MarshState): MarshState {
  return { ...createMarsh(state.options, marshProgress(state)), tick: state.tick, attempts: state.attempts,
    notice: state.solved === 3 ? state.notice : 'The crew reset this work area. The completed work is secure.' };
}

export function stepMarsh(previous: MarshState, actors: readonly MarshActor[], tick: number): MarshState {
  if (previous.phase === 'clear' || tick <= previous.tick) return previous;
  const solo = actors.length === 1;
  const party = solo ? actors : [...actors].sort((a, b) => a.id.localeCompare(b.id));
  const held = Object.fromEntries(Object.entries(previous.held).filter(([id]) => party.some(actor => actor.id === id)));
  let state = marshAdvanceHelpers({ ...previous, tick, held, hits: [], impulses: {} }, solo);
  for (const actor of party) {
    if (actor.interact) state = marshWork(state, actor);
    if (actor.attack) state = marshUseTool(state, actor);
    if (actor.cast && solo) state = marshCall(state, actor);
  }
  if (state.phase === 'intake') return marshAdvanceIntake(state, party);
  return state.phase === 'crossing' ? marshAdvanceRaft(state, party) : marshAdvanceRelease(state);
}
