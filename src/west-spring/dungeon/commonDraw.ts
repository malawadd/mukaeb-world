import { type CommonDrawActor } from './commonDrawLayout';
import { commonDrawRam, type CommonDrawState } from './commonDrawState';
import { advanceCommonDrawPulse } from './commonDrawWater';
import { advanceCommonDrawHelper, workCommonDraw } from './commonDrawWork';

export { createCommonDraw, commonDrawArrival, commonDrawProgress } from './commonDrawState';
export { readCommonDrawCheckpoint, advanceCommonDrawCheckpoint } from './commonDrawCheckpoint';
export { commonDrawGuide } from './commonDrawGuide';
export { commonDrawBlocked, commonDrawChannels, commonDrawLayout } from './commonDrawLayout';
export type { CommonDrawCheckpoint, CommonDrawDelivered } from './commonDrawCheckpoint';
export type { CommonDrawActor, CommonDrawChannel, CommonDrawGuide, CommonDrawPhase, CommonDrawSupply, CommonDrawValve } from './commonDrawLayout';
export type { CommonDrawState, CommonDrawPulse, CommonDrawRam, CommonDrawHelper, CommonDrawLedger } from './commonDrawState';

export function stepCommonDraw(previous: CommonDrawState, party: readonly CommonDrawActor[], tick: number): CommonDrawState {
  if (previous.phase === 'clear' || tick <= previous.tick) return previous;
  const ordered = party.length < 2 ? party : [...party].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const state = { ...previous, tick, ram: commonDrawRam(previous.supply, tick) };
  return advanceCommonDrawPulse(advanceCommonDrawHelper(workCommonDraw(state, ordered)));
}
