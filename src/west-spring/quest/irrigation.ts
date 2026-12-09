import type { Player, Point, RoamInput } from '../../free-roam/sim/types';
import { springHeightAt } from '../terrain';
import { irrigationStations } from './irrigationLayout';

export { irrigationStations };
export type IrrigationBed = 'seed' | 'market';
export type IrrigationScenario = 'full' | 'dry' | 'silted';
type IrrigationPhase = 'survey' | 'watering' | 'latched' | 'ready' | 'complete';
type StationId = keyof typeof irrigationStations;
type Operator = Pick<Player, 'x' | 'y' | 'z' | 'ride'>;
type Gauges = Readonly<Record<IrrigationBed, number>>;
type OpenGates = Readonly<Record<IrrigationBed, boolean>>;

export type IrrigationResult = {
  first: IrrigationBed;
  seedReserve: number;
  marketCitrus: number;
  quality: 'clean' | 'recovered';
};

export type Irrigation = {
  scenario: IrrigationScenario;
  phase: IrrigationPhase;
  inletOpen: boolean;
  gates: OpenGates;
  wet: Gauges;
  pressure: number;
  backedUp: number;
  cleared: boolean;
  faults: number;
  releaseTick: number;
  first: IrrigationBed | null;
  notice: string;
  result: IrrigationResult | null;
};

export const irrigationNeed: Gauges = { seed: 510, market: 690 };
const noGates: OpenGates = { seed: false, market: false };
const beds = ['seed', 'market'] as const;
const stationIds = Object.keys(irrigationStations) as StationId[];
const dryReserve = 112, fullReserve = 220, backwashLimit = 168;
const reach = 2.05;
const settleTicks = 155;
const wetEnough = (state: Irrigation, bed: IrrigationBed) => state.wet[bed] >= irrigationNeed[bed];
const capacity = (scenario: IrrigationScenario) => scenario === 'dry' ? dryReserve : fullReserve;

export function newIrrigation(condition: boolean | IrrigationScenario = false): Irrigation {
  const scenario = typeof condition === 'boolean' ? condition ? 'dry' : 'full' : condition;
  return {
    scenario, phase: 'survey', inletOpen: false, gates: noGates, wet: { seed: 0, market: 0 },
    pressure: capacity(scenario), backedUp: 0, cleared: scenario !== 'silted', faults: 0, releaseTick: 0, first: null,
    notice: 'Read the orchard gauge before opening the inlet.', result: null,
  };
}

function promptLabel(state: Irrigation, station: StationId, tick: number) {
  if (station === 'inlet') {
    if (state.phase === 'survey') return 'Read the orchard gauge and open the inlet';
    if (state.phase === 'ready') return 'Record both watered beds';
    if (state.phase === 'latched') return tick < state.releaseTick ? 'Check the settling gauge' : 'Rearm the orchard inlet';
    return state.inletOpen ? 'Pause the orchard inlet' : 'Open the orchard inlet';
  }
  if (station === 'return') {
    return state.cleared ? undefined : 'Lift the silt from the return grate';
  }
  if (state.phase !== 'watering' || wetEnough(state, station)) return;
  const name = station === 'seed' ? 'nursery turnout' : 'citrus turnout';
  return state.gates[station] ? `Close the ${name}` : `Open the ${name}`;
}

export function irrigationPrompt(state: Irrigation, player: Operator, tick: number) {
  if (state.phase === 'complete' || player.ride !== 'foot') return null;
  let nearest: { id: StationId; label: string } | null = null;
  let limit = reach ** 2;
  for (const id of stationIds) {
    const label = promptLabel(state, id, tick);
    if (label === undefined) continue;
    const { x, z } = irrigationStations[id];
    if (Math.abs(springHeightAt(x, z) - player.y) > .95) continue;
    const distance = (player.x - x) ** 2 + (player.z - z) ** 2;
    if (distance > limit) continue;
    nearest = { id, label };
    limit = distance;
  }
  return nearest;
}

function briefing(scenario: IrrigationScenario) {
  if (scenario === 'dry') return 'The low pool supports one turnout at a time. Open either turnout and wait for its flag before opening the other.';
  if (scenario === 'silted') return 'The return grate is silting up. Clear it before running both lines, or finish one bed at a time.';
  return 'The full pool can feed both turnouts. The nursery keeps seed for the next planting. The citrus terrace packs fruit for market.';
}

function useStation(state: Irrigation, station: StationId, tick: number): Irrigation {
  if (station === 'return') {
    return { ...state, cleared: true, backedUp: 0, notice: 'The grate is clear. Both lines can now run together when the inlet has enough head.' };
  }
  if (station !== 'inlet') {
    const open = !state.gates[station];
    return { ...state, gates: { ...state.gates, [station]: open },
      notice: open ? state.inletOpen ? 'Water is entering the channel. Watch the wet markers at the bed.' : 'The turnout is open. Reopen the inlet to send water.'
        : 'This turnout is closed. The water already in the roots stays there.' };
  }
  if (state.phase === 'ready') {
    const first = state.first!;
    const result: IrrigationResult = { first, quality: state.faults ? 'recovered' : 'clean',
      seedReserve: first === 'seed' ? 5 : 3, marketCitrus: first === 'market' ? 5 : 3 };
    return { ...state, phase: 'complete', result,
      notice: first === 'seed' ? 'Both beds are watered. The nursery reserves the first draw for next season.' :
        'Both beds are watered. The citrus growers can send an extra crate to market.' };
  }
  if (state.phase === 'survey') return { ...state, phase: 'watering', inletOpen: true, notice: briefing(state.scenario) };
  if (state.phase === 'latched') {
    return tick < state.releaseTick ? { ...state, notice: 'Let the pressure needle settle before resetting the inlet.' } :
      { ...state, phase: 'watering', inletOpen: true, notice: 'The inlet is reset. Water already delivered to either bed still counts.' };
  }
  return { ...state, inletOpen: !state.inletOpen,
    notice: state.inletOpen ? 'The inlet is closed. The reserve is recovering while the turnouts stay set.' : 'Head pressure is back on the turnouts.' };
}

function advanceWater(state: Irrigation, tick: number): Irrigation {
  if (state.phase !== 'watering' && state.phase !== 'latched') return state;
  const demand = state.inletOpen ? Number(state.gates.seed) + Number(state.gates.market) : 0;
  const supply = state.scenario === 'dry' ? 1 : 2;
  const pressure = Math.min(capacity(state.scenario), state.pressure + (state.inletOpen ? supply - demand : 3));
  const backedUp = Math.max(0, state.backedUp + (demand === 2 && !state.cleared ? 2 : -2));
  if (pressure <= 0 || backedUp >= backwashLimit) {
    return { ...state, phase: 'latched', pressure: Math.max(0, pressure), backedUp: 0,
      inletOpen: false, gates: noGates, faults: state.faults + 1, releaseTick: tick + settleTicks,
      notice: pressure <= 0 ? 'The inlet latched as the reserve ran down. Let it settle, then use one turnout at a time.' :
        'Backwash shut the inlet. Clear the return grate or water one bed at a time after the gauge settles.' };
  }
  if (!demand || (demand > supply && tick % 2 !== 0)) {
    return pressure === state.pressure && backedUp === state.backedUp ? state : { ...state, pressure, backedUp };
  }
  const wet: Gauges = {
    seed: Math.min(irrigationNeed.seed, state.wet.seed + Number(state.gates.seed)),
    market: Math.min(irrigationNeed.market, state.wet.market + Number(state.gates.market)),
  };
  const newlyReady = beds.find((bed) => wet[bed] >= irrigationNeed[bed] && !wetEnough(state, bed));
  const first = state.first ?? newlyReady ?? null;
  const gates = newlyReady ? { seed: state.gates.seed && wet.seed < irrigationNeed.seed,
    market: state.gates.market && wet.market < irrigationNeed.market } : state.gates;
  if (wet.seed === irrigationNeed.seed && wet.market === irrigationNeed.market) {
    return { ...state, pressure, backedUp, wet, first, gates, inletOpen: false, phase: 'ready',
      notice: 'Both wet flags are up. Return to the inlet and record the draw.' };
  }
  const notice = newlyReady === 'seed' ? 'The nursery flag rose and closed its turnout. Send water to the citrus bed.' :
    newlyReady === 'market' ? 'The citrus flag rose and closed its turnout. Send water to the nursery bed.' : state.notice;
  return { ...state, pressure, backedUp, wet, first, gates, notice };
}

export function stepIrrigation(state: Irrigation, player: Operator, input: Pick<RoamInput, 'interact'>, tick: number) {
  const use = input.interact ? irrigationPrompt(state, player, tick) : null;
  const next = use ? useStation(state, use.id, tick) : state;
  return { state: advanceWater(next, tick), consumed: use !== null };
}

export function irrigationGuide(state: Irrigation, tick: number) {
  const pressure = Math.round(state.pressure * 100 / capacity(state.scenario));
  const read = (bed: IrrigationBed) => Math.floor(state.wet[bed] * 100 / irrigationNeed[bed]);
  let next: Point = irrigationStations.inlet;
  let instruction = state.notice;
  let warning = false;
  if (state.phase === 'watering' && state.inletOpen) {
    if (state.backedUp > 0) {
      next = irrigationStations.return;
      instruction = 'The return is backing up. Clear the grate or close one turnout.';
      warning = true;
    } else if (state.scenario === 'dry' && state.gates.seed && state.gates.market) {
      next = irrigationStations.seed;
      instruction = 'Both turnouts are draining the low reserve. Close either one.';
      warning = true;
    } else {
      const dryBed = beds.find((bed) => !wetEnough(state, bed) && !state.gates[bed]);
      const running = beds.find((bed) => state.gates[bed]);
      next = irrigationStations[dryBed ?? running ?? 'inlet'];
    }
  } else if (state.phase === 'latched') {
    const seconds = Math.max(0, Math.ceil((state.releaseTick - tick) / 60));
    instruction = seconds ? `The inlet is settling. Rearm in ${seconds} seconds.` : 'Use the inlet to rearm it. The beds keep their water.';
    warning = true;
  }
  return { title: 'Orchard waterworks', instruction, next, warning, pressure, nursery: read('seed'), citrus: read('market') };
}
