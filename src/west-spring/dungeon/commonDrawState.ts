import type { Point, Position } from '../../free-roam/sim/types';
import { readCommonDrawCheckpoint, type CommonDrawCheckpoint, type CommonDrawDelivered } from './commonDrawCheckpoint';
import { commonDrawCharge, commonDrawLayout as at, type CommonDrawChannel, type CommonDrawPhase, type CommonDrawSupply,
  type CommonDrawValves, type CommonDrawValve, type CommonDrawWaterPhase } from './commonDrawLayout';

export type CommonDrawPulse = Point & { channel: CommonDrawChannel; distance: number; volume: number };
export type CommonDrawRam = Position & { tell: 'crossing' | 'lifting' | 'clear'; heading: number; until: number };
export type CommonDrawHelper = Position & { job: CommonDrawValve; heading: number; ready: boolean };
export type CommonDrawLedger = Point & { kind: 'locked' | 'ready' | 'carried' | 'delivered'; carrier: string | null; gates: 0 | 1 | 2 };
export type CommonDrawState = {
  phase: CommonDrawPhase; supply: CommonDrawSupply; tick: number; delivered: CommonDrawDelivered;
  reservoir: number; sump: number; drawn: number; pulse: CommonDrawPulse | null; lastSpill: number;
  valves: CommonDrawValves; ram: CommonDrawRam; helper: CommonDrawHelper | null; ledger: CommonDrawLedger;
  checkpoint?: CommonDrawCheckpoint; faults: number; notice: string; warning: boolean;
};

export const commonDrawWaterPhase = (phase: CommonDrawPhase): CommonDrawWaterPhase | null => phase === 'return' || phase === 'clear' ? null : phase;

export function commonDrawRam(supply: CommonDrawSupply, tick: number): CommonDrawRam {
  const cycle = tick % 480;
  const crossing = supply === 'market' ? 165 : 205;
  const clear = supply === 'market' ? 220 : 285;
  const approach = 65;
  let x = 4.2;
  let heading = Math.PI / 2;
  if (cycle < approach) { x += (at.ramCrossing.x - x) * cycle / approach; heading = -Math.PI / 2; }
  else if (cycle < crossing) { x = at.ramCrossing.x + .34 * Math.sin((cycle - approach) / 19); heading = 0; }
  else if (cycle < clear) x = at.ramCrossing.x + (x - at.ramCrossing.x) * (cycle - crossing) / (clear - crossing);
  const tell = cycle < crossing ? 'crossing' : cycle < clear ? 'lifting' : 'clear';
  return { x, y: 0, z: at.ramCrossing.z, heading, tell, until: tick + (tell === 'crossing' ? crossing : tell === 'lifting' ? clear : 480) - cycle };
}

export function createCommonDraw(supply: CommonDrawSupply, resume?: CommonDrawCheckpoint): CommonDrawState {
  const checkpoint = readCommonDrawCheckpoint(resume);
  const phase = checkpoint?.phase ?? 'prime';
  const delivered = checkpoint?.delivered ?? { cistern: 0, trough: 0, beds: 0, proof: 0 };
  const room = commonDrawWaterPhase(phase);
  const reservoir = room ? commonDrawCharge[room] : 0;
  return { phase, supply, tick: 0, delivered, reservoir, sump: 0, drawn: reservoir + Object.values(delivered).reduce((sum, volume) => sum + volume, 0),
    pulse: null, lastSpill: 0, valves: { prime: 'runoff', first: 'trough', second: 'spill', head: 'ram', tail: 'tailrace' },
    ledger: { ...(phase === 'clear' ? at.ledgerDesk : at.ledger), kind: phase === 'clear' ? 'delivered' : phase === 'return' ? 'ready' : 'locked', carrier: null, gates: 0 },
    ram: commonDrawRam(supply, 0), helper: null, checkpoint, faults: 0, warning: false,
    notice: phase === 'prime' ? 'The first charge starts aimed at runoff. Turn the brass splitter toward the empty cistern.'
      : phase === 'shares' ? delivered.trough
        ? 'The public trough is already booked. Aim the charter fork and the growers’ junction toward the beds for the second share.'
        : 'The cistern opened the middle walk. Deliver the public trough first, then the growers’ beds.'
        : phase === 'weir' ? 'Both shares are booked. Open the proof basin at the tail, then choose a path past the ram.'
          : phase === 'return' ? 'The proof cup rose. Take the ledger and walk it back through both gates to the south desk.'
            : 'The ledger is signed at the south desk.' };
}

export const commonDrawArrival = (state: CommonDrawState): Position => ({ ...at.arrivals[state.phase], y: 0 });
export const commonDrawProgress = (state: CommonDrawState) => state.checkpoint;

export function rechargeCommonDraw(state: CommonDrawState, room: CommonDrawWaterPhase): CommonDrawState {
  const reservoir = commonDrawCharge[room];
  const reclaimed = Math.min(reservoir, state.sump);
  return { ...state, reservoir, sump: state.sump - reclaimed, drawn: state.drawn + reservoir - reclaimed };
}
