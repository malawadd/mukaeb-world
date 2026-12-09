import { advanceThreadglassWarden, recordThreadglassTrace } from './threadglassTrace';
import { advanceThreadglassHelper, workThreadglass } from './threadglassWork';
import { threadglassLayout as at, type ThreadglassActor } from './threadglassLayout';
import type { ThreadglassState } from './threadglassState';

export { createThreadglass, threadglassArrival, threadglassProgress } from './threadglassState';
export { readThreadglassCheckpoint, advanceThreadglassCheckpoint } from './threadglassCheckpoint';
export { threadglassGuide } from './threadglassGuide';
export { threadglassBlocked, threadglassLayout, threadglassRoutes } from './threadglassLayout';
export type { ThreadglassActor, ThreadglassBeat, ThreadglassGuide, ThreadglassMode, ThreadglassPhase, ThreadglassPlate, ThreadglassSupply } from './threadglassLayout';
export type { ThreadglassCheckpoint } from './threadglassCheckpoint';
export type { ThreadglassFolio, ThreadglassHelper, ThreadglassSample, ThreadglassState, ThreadglassTrace, ThreadglassWarden } from './threadglassState';

function followFolio(state: ThreadglassState, party: readonly ThreadglassActor[]): ThreadglassState {
  if (!state.folio.carrier) return state;
  const carrier = party.find(actor => actor.id === state.folio.carrier);
  if (!carrier) return { ...state, folio: { ...at.folio, kind: 'ready', carrier: null }, notice: 'The folio is safe on the pedestal. Pick it up to finish the return.' };
  return { ...state, folio: { ...state.folio, x: carrier.x, z: carrier.z } };
}

export function stepThreadglass(previous: ThreadglassState, party: readonly ThreadglassActor[], tick: number): ThreadglassState {
  if (previous.phase === 'clear' || tick <= previous.tick) return previous;
  const ordered = party.length < 2 ? party : [...party].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const worked = workThreadglass({ ...previous, tick }, ordered);
  const recorded = recordThreadglassTrace(worked, ordered);
  const moved = advanceThreadglassWarden(recorded, ordered);
  return followFolio(advanceThreadglassHelper(moved), ordered);
}
