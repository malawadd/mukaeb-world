import type { Position } from '../../free-roam/sim/types';
import { mothglassLayout as at, mothglassNear, type MothglassRoom, type MothglassSide } from './mothglassLayout';
import { mothglassLotName, readyMothglassLot, type MothglassState } from './mothglassState';

export type MothglassActor = Position & { id: string; interact: boolean; attack: boolean; cast: boolean };
type Work = { action: 'prism' | 'source' | 'ward' | 'assist' | 'take' | 'file'; label: string; side?: MothglassSide };
export const oppositeMothglass = (side: MothglassSide) => side === 'west' ? 'east' : 'west';

export function mothglassWork(state: MothglassState, actor: MothglassActor, party: number) {
  const phase = state.phase;
  const room: MothglassRoom = phase === 'nursery' ? 'nursery' : 'gallery';
  const out: { use?: Work; tool?: Work; cast?: Work } = {};
  if (phase === 'return') {
    if (state.tray.owner === actor.id && mothglassNear(actor, at.desk, 2.12)) out.use = { action: 'file', label: 'Set the seed tray on the receiving desk' };
    if (state.tray.kind === 'ready' && state.tray.site && mothglassNear(actor, state.tray, 2.1)) {
      out.use = { action: 'take', side: state.tray.site, label: 'Lift the sealed seed tray' };
    }
    return out;
  }
  if (phase === 'clear') return out;
  if (mothglassNear(actor, at.prism[room])) out.use = { action: 'prism', label: `Turn the prism ${oppositeMothglass(state.ports[room])}` };
  if (mothglassNear(actor, at.source[room], 2.15)) out.tool = { action: 'source', label: `Slide in the ${state.tones[room] === 'blue' ? 'amber' : 'blue'} glass` };
  if (phase !== 'gallery') return out;
  if (mothglassNear(actor, at.ward, 2.05)) out.tool = { action: 'ward', label: state.shadeUntil > state.tick ? 'Wind up the shade shutter' : 'Close the shade shutter' };
  if (party === 1 && state.keeper.job === 'idle' && actor.z < 1) out.cast = { action: 'assist', label: 'Ask Tamin to hold the shade plate' };
  for (const side of ['west', 'east'] as const) if (mothglassNear(actor, at.harvest[side], 2.35) && readyMothglassLot(state.bloomed, side)) {
    out.use = { action: 'take', side, label: `Lift the ${mothglassLotName(side)}` };
  }
  return out;
}

function perform(state: MothglassState, actor: MothglassActor, order: Work): MothglassState {
  const room = state.phase === 'nursery' ? 'nursery' : 'gallery';
  switch (order.action) {
    case 'source': {
      const tone = state.tones[room] === 'blue' ? 'amber' : 'blue';
      return { ...state, tones: { ...state.tones, [room]: tone }, notice: `${tone === 'blue' ? 'Blue' : 'Amber'} glass seated in the lamp.` };
    }
    case 'prism': {
      const side = oppositeMothglass(state.ports[room]);
      return { ...state, ports: { ...state.ports, [room]: side }, notice: `Prism turned. The beam crosses to the ${side}.` };
    }
    case 'ward': return { ...state, shadeUntil: state.tick + 630, notice: 'The shade shutter is closed for ten seconds. The exposed far bed is sheltered.' };
    case 'assist': return { ...state, keeper: { ...state.keeper, job: 'walking' }, notice: 'Tamin is walking to the shade plate. Watch for the shutter before starting the exposed run.' };
    case 'take': {
      const site = order.side!;
      return { ...state, phase: 'return', tray: { ...at.harvest[site], site, owner: actor.id, kind: 'carried' },
        notice: `You lifted the ${mothglassLotName(site)}. Carry the sealed tray back through the open center passage.` };
    }
    case 'file': return { ...state, phase: 'clear', tray: { ...state.tray, ...at.desk, owner: null, kind: 'filed' }, notice: 'Seed custody signed. Take this lot’s tally back to Laleh in West Spring.' };
  }
}

export function applyMothglassWork(previous: MothglassState, party: readonly MothglassActor[]): MothglassState {
  let state = previous;
  for (const actor of party) {
    const available = mothglassWork(state, actor, party.length);
    const order = actor.interact && available.use || actor.attack && available.tool || actor.cast && available.cast;
    if (order) state = perform(state, actor, order);
  }
  const tray = state.tray;
  const owner = tray.owner && party.find(actor => actor.id === tray.owner);
  if (owner) return { ...state, tray: { ...tray, x: owner.x, z: owner.z, y: owner.y + .75 } };
  if (tray.owner) return { ...state, tray: { ...tray, kind: 'ready', owner: null } };
  return state;
}
