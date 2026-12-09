import type { Position } from '../../free-roam/sim/types';
import type { AshglassCheckpoint } from '../quest/ashglassCheckpoint';
import { kilnBand, kilnStrikeWindow, newKilnHeat, stepKilnHeat, type KilnHeat } from './kilnHeat';
import { fanNames, kilnDistance, kilnSectors, kilnStations, labelSector, nearestSector, nextBellows, underKilnEntranceCover, ventNames,
  type KilnActor, type KilnGuide, type Sector } from './kilnLayout';
import { flyTo, newCinderwing, stepCinderwing, stepKilnWards, type Cinderwing, type KilnWard } from './kilnWing';

export { kilnBand, kilnStrikeWindow, kilnSectors, kilnStations };
export { sweepRadius } from './kilnWing';
export type { Cinderwing, KilnActor, KilnWard, Sector };

type Assist = { sector: Sector; executeAt: number };
export type KilnState = KilnHeat & {
  phase: 'glaze' | 'release' | 'complete';
  tick: number;
  dry: boolean;
  cinderwing: Cinderwing;
  wards: Readonly<Record<string, KilnWard>>;
  hits: readonly string[];
  releaseLeg: number;
  turbulence: number;
  ventFaults: number;
  recoilUntil: number;
  assist: Assist | null;
  lastAssist: Assist | null;
};

const roost = { x: 0, y: 2.6, z: 3 };
const pockets: Record<Sector, Position> = { west: { x: -8.4, y: 3.35, z: -.3 }, east: { x: 8.4, y: 3.35, z: -.3 },
  north: { ...kilnStations.exit, y: 3.2 } };

export function kilnReleaseLine(dry: boolean): readonly Sector[] {
  return dry ? ['east', 'west', 'north'] : kilnSectors;
}

export function createKiln(dry = false, checkpoint?: AshglassCheckpoint): KilnState {
  dry = checkpoint?.dry ?? dry;
  const fresh: KilnState = { ...newKilnHeat(dry), phase: 'glaze', tick: 0, dry, cinderwing: newCinderwing(), wards: {}, hits: [],
    releaseLeg: 0, turbulence: 0, ventFaults: 0, recoilUntil: 0, assist: null, lastAssist: null };
  if (!checkpoint) return fresh;
  const fractures = { ...fresh.fractures };
  for (const sector of kilnSectors) {
    const layers = checkpoint[sector];
    fractures[sector] = { ...fractures[sector], layers, phase: layers === 2 ? 'sealed' : 'bare' };
  }
  if (!kilnSectors.every(sector => fractures[sector].layers === 2)) {
    return { ...fresh, fractures, notice: 'Finished coats are still in place. Pick up fresh sheets at the green edge of the forming bench.' };
  }
  const line = kilnReleaseLine(dry), last = line[checkpoint.pockets - 1], position = last ? pockets[last] : roost;
  const release = enterRelease({ ...fresh, fractures, releaseLeg: checkpoint.pockets });
  const complete = checkpoint.pockets === line.length;
  return { ...release, phase: complete ? 'complete' : 'release',
    cinderwing: { ...release.cinderwing, ...position, origin: position, target: position, behavior: complete ? 'gone' : 'riding' },
    notice: complete ? 'The Cinderwing is gone and the ashglass pane is ready.' : 'The Cinderwing is waiting at its last pocket. Set the vents to continue.' };
}

function enterRelease(state: KilnState): KilnState {
  return { ...state, phase: 'release', bellows: { west: 0, east: 0, north: 0 },
    cinderwing: { ...state.cinderwing, behavior: 'riding', origin: roost, target: roost }, hits: [],
    notice: 'All seams are cool. Push air toward the first blue pocket and exhaust through the other bellows.' };
}

function near(actor: KilnActor, target: { x: number; z: number }, limit: number) {
  return Math.abs(actor.y) <= 1.05 && kilnDistance(actor, target) <= limit;
}

function moveVents(state: KilnState, party: readonly KilnActor[], next: Sector, previous: Sector | undefined): KilnState {
  const touched = new Set<Sector>();
  for (const actor of party) {
    if (!actor.interact) continue;
    const vent = nearestSector(actor, kilnStations.bellows);
    if (vent && !touched.has(vent)) {
      touched.add(vent);
      const mode = nextBellows(state.bellows[vent]);
      state = { ...state, bellows: { ...state.bellows, [vent]: mode }, notice: `${labelSector(vent)} bellows set to ${ventNames[mode]}.` };
    }
    if (party.length === 1 && near(actor, kilnStations.prep, 2.5)) {
      const vent = previous ?? kilnSectors.find(vent => vent !== next)!;
      state = { ...state, assist: { sector: vent, executeAt: state.tick + 110 },
        notice: `The kiln keeper is heading to the ${vent} exhaust. Operate the ${next} push from its bellows.` };
    }
  }
  if (state.assist && state.tick >= state.assist.executeAt) {
    const vent = state.assist.sector === next ? previous ?? kilnSectors.find(vent => vent !== next)! : state.assist.sector;
    state = { ...state, bellows: { ...state.bellows, [vent]: 2 }, assist: null, lastAssist: { sector: vent, executeAt: state.tick },
      notice: `The kiln keeper opened the ${vent} exhaust.` };
  }
  return state;
}

function advanceRelease(state: KilnState, party: readonly KilnActor[]): KilnState {
  const route = kilnReleaseLine(state.dry), next = route[state.releaseLeg]!, previous = route[state.releaseLeg - 1];
  const pocket = pockets[next], start = previous ? pockets[previous] : roost;
  state = moveVents(state, party, next, previous);
  const sideVents = kilnSectors.filter(vent => vent !== next).map(vent => state.bellows[vent]);
  const pushing = state.bellows[next] === 1, opposed = pushing && sideVents.includes(1), vented = sideVents.includes(2);
  const fumes = pushing && !vented && (state.dry || next === 'north');
  const turbulence = Math.max(0, state.turbulence + (opposed ? .016 : fumes ? .012 : -.035));
  if (turbulence >= 1) {
    return { ...state, turbulence: 0, ventFaults: state.ventFaults + 1, recoilUntil: state.tick + 65,
      bellows: { ...state.bellows, [next]: 0 },
      notice: 'Air buckled. The Cinderwing retreated to its last pocket. Exhaust on a side bellows before pushing again.' };
  }
  if (state.tick < state.recoilUntil || opposed || !pushing) {
    const cinderwing = flyTo({ ...state.cinderwing, origin: start, target: pocket }, start, opposed ? .031 : .078);
    return { ...state, turbulence, cinderwing };
  }
  const speed = fumes ? .018 : vented ? .14 : .076;
  const cinderwing = flyTo({ ...state.cinderwing, origin: start, target: pocket }, pocket, speed);
  if (Math.hypot(cinderwing.x - pocket.x, cinderwing.y - pocket.y, cinderwing.z - pocket.z) > .12) return { ...state, cinderwing, turbulence };
  if (next === 'north') return { ...state, cinderwing: { ...cinderwing, behavior: 'gone' }, phase: 'complete',
    releaseLeg: route.length, turbulence: 0, notice: 'The Cinderwing took the cold flue. It left a pane of clean ashglass on the hearth.' };
  return { ...state, cinderwing, releaseLeg: state.releaseLeg + 1, turbulence: 0,
    notice: `${labelSector(next)} pocket reached. Turn its bellows to exhaust and push the next line.` };
}

export function stepKiln(previous: KilnState, party: readonly KilnActor[], tick: number): KilnState {
  if (previous.phase === 'complete' || tick <= previous.tick) return previous;
  if (party.length > 1) party = [...party].sort((first, second) => first.id.localeCompare(second.id));
  const bellows = { ...previous.bellows };
  let banked = false;
  const setters = party.map(actor => {
    const fan = previous.phase === 'glaze' && actor.attack ? nearestSector(actor, kilnStations.bellows) : null;
    if (!fan || !previous.bellows[fan]) return actor;
    bellows[fan] = 0;
    banked = true;
    return { ...actor, attack: false };
  });
  const wards = stepKilnWards(previous.wards, party, tick);
  if (previous.phase === 'release') return advanceRelease({ ...previous, tick, wards, hits: [] }, party);
  const source = banked ? { ...previous, bellows, notice: 'The bellows are banked. The seam holds near its current temperature.' } : previous;
  const heat = stepKilnHeat(source, setters, tick, previous.dry);
  const threat = stepCinderwing(previous.cinderwing, heat, party, wards, tick);
  const state = { ...previous, ...heat, ...threat, wards, tick };
  return kilnSectors.every(sector => state.fractures[sector].phase === 'sealed') ? enterRelease(state) : state;
}

function glazePrompt(state: KilnState, actor: KilnActor): string | null {
  const fan = nearestSector(actor, kilnStations.bellows), seam = nearestSector(actor, kilnStations.seams);
  if (near(actor, kilnStations.prep, 2.5)) return 'Take two sheets';
  if (kilnStations.shields.some(shield => near(actor, shield, 2.2))) return 'Brace here or cast a group ward';
  if (fan) return `${labelSector(fan)} bellows · ${fanNames[state.bellows[fan]]} → ${fanNames[nextBellows(state.bellows[fan])]}`;
  if (!seam) return null;
  const fracture = state.fractures[seam];
  if (fracture.phase !== 'bare') return null;
  const band = kilnBand(seam, fracture.layers, state.dry);
  return `${labelSector(seam)} ${Math.round(fracture.temperature)}° · seat a sheet at ${band.low}–${band.high}°`;
}

export function kilnGuide(state: KilnState, actor: KilnActor): KilnGuide {
  if (state.phase === 'complete') return { objective: 'Bring a pane of ashglass back to the Spring.',
    detail: 'The kiln is sealed and the Cinderwing is free.', prompt: 'Return to West Spring', notice: state.notice, warning: false };
  if (state.phase === 'release') {
    const next = kilnReleaseLine(state.dry)[state.releaseLeg]!;
    const fan = nearestSector(actor, kilnStations.bellows);
    const prompt = fan ? `${labelSector(fan)} airflow · ${ventNames[state.bellows[fan]]} → ${ventNames[nextBellows(state.bellows[fan])]}` :
      near(actor, kilnStations.prep, 2.5) ? 'Ask the kiln keeper to exhaust a side vent' : null;
    return { objective: `Guide the Cinderwing through the ${next} pocket.`,
      detail: `${state.releaseLeg}/3 pockets reached. Push ${next}, turn a side bellows to exhaust and avoid opposing airflow.`,
      prompt, notice: state.notice, warning: state.turbulence > .33 || state.tick < state.recoilUntil };
  }
  const covered = underKilnEntranceCover(actor);
  const threat = !covered && (state.cinderwing.behavior === 'warning' || state.cinderwing.behavior === 'sweeping');
  const progress = kilnSectors.reduce((total, seam) => total + state.fractures[seam].layers, 0);
  const nearFan = nearestSector(actor, kilnStations.bellows);
  const nearSeam = nearestSector(actor, kilnStations.seams);
  const work = nearSeam && state.fractures[nearSeam];
  const strike = nearFan && state.bellows[nearFan] ? 'Bank heat'
    : work && (work.phase === 'warped' ? 'Peel glaze' : kilnStrikeWindow(work, state.tick) ? 'Set glaze' : undefined);
  const setCue = strike ? ` ${strike} with J.` : work && work.phase === 'bonding' ? ' Watch for the pale strike line.' : '';
  const readySeam = kilnSectors.find(seam => {
    const fracture = state.fractures[seam], band = kilnBand(seam, fracture.layers, state.dry);
    return fracture.phase === 'bare' && fracture.temperature >= band.low && fracture.temperature <= band.high;
  });
  const gauges = kilnSectors.map(seam => {
    const fracture = state.fractures[seam], heat = kilnBand(seam, fracture.layers, state.dry);
    const trend = state.bellows[seam] === 1 ? ' ↑' : state.bellows[seam] === 2 ? ' ↓' : '';
    return `${labelSector(seam)} ${fracture.layers === 2 ? 'sealed' : `${Math.round(fracture.temperature)}°${trend} (${heat.low}–${heat.high}°)`}`;
  }).join(' · ');
  return { objective: threat ? 'Step out of the marked lane or ward at a shield.' : `Seal the kiln fractures · ${progress}/6 coats.`,
    detail: `${gauges}. ${state.carriers[actor.id] ?? 0} sheets.${setCue || (readySeam && state.carriers[actor.id] ? ` ${labelSector(readySeam)} seam ready for a sheet.` : '')}${covered ? ' Under cover.' : ''}`,
    prompt: glazePrompt(state, actor), notice: state.notice, warning: threat, strike: strike || undefined };
}
