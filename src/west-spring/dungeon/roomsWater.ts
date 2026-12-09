import { nearestRoomStation, waterStations, type RoomActor, type RoomGuide, type WaterStation } from './roomsLayout';

type Valve = 0 | 1 | 2;
type Side = 'left' | 'right';
type Shift = 0 | 1 | 2;
const valveNames = ['closed', 'fill', 'drain'];
const inletNames = ['off', 'metered', 'surge'];
const sides = ['left', 'right'] as const;
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const cycle = (valve: Valve) => ((valve + 1) % 3) as Valve;

export type WaterRoom = {
  dry: boolean;
  round: Shift;
  inlet: Valve;
  left: Valve;
  right: Valve;
  leftFill: number;
  rightFill: number;
  pressure: number;
  lockedUntil: number;
  stableTicks: number;
  orders: Readonly<Partial<Record<Side, { at: number; valve: Valve }>>>;
  faults: number;
  notice: string;
};

export const newWaterRoom = (dry: boolean): WaterRoom => ({ dry, round: 0, inlet: 0, left: 0, right: 0,
  leftFill: 0, rightFill: 0, pressure: 0, lockedUntil: 0, stableTicks: 0, orders: {}, faults: 0,
  notice: 'Open both turnouts before starting the inlet. Match the blue marks, then turn the inlet off to seat the latch.' });

export function waterTargets(state: WaterRoom) {
  return state.round === 0 ? { left: 31, right: 31 } : state.dry ? { left: 25, right: 51 } : { left: 51, right: 25 };
}

function waterStation(actor: RoomActor, partySize: number) {
  const { feed, left, right, relief, relayLeft, relayRight } = waterStations;
  return partySize <= 1 ? nearestRoomStation(actor, { feed, left, right, relief, relayLeft, relayRight })
    : nearestRoomStation(actor, { feed, left, right, relief });
}

function action(state: WaterRoom, station: WaterStation, tick: number): WaterRoom {
  if (station === 'relief') {
    if (state.lockedUntil && tick < state.lockedUntil) return { ...state, notice: 'The pressure catch is settling. The relief handle will lift again.' };
    return { ...state, pressure: 0, lockedUntil: 0,
      notice: state.lockedUntil ? 'Relief lifted. The drum levels stayed in place. Reset the inlet when a turnout is open.'
        : 'The relief line vented the pressure. The drum levels stayed in place.' };
  }
  if (state.lockedUntil) return { ...state, notice: 'The pressure catch tripped. Use the relief handle across the floor to reset it.' };
  if (station === 'feed') return { ...state, inlet: cycle(state.inlet), notice: `Inlet ${inletNames[cycle(state.inlet)]}. Surge requires both fill turnouts.` };
  if (station === 'left' || station === 'right') return { ...state, [station]: cycle(state[station]), orders: { ...state.orders, [station]: undefined },
    notice: `${station === 'left' ? 'West' : 'East'} turnout set to ${valveNames[cycle(state[station])]}.` };
  const side = station === 'relayLeft' ? 'left' : 'right';
  const valve = cycle(state.orders[side]?.valve ?? state[side]);
  return { ...state, orders: { ...state.orders, [side]: { valve, at: tick + 42 } },
    notice: `${side === 'left' ? 'West' : 'East'} runner will set the turnout to ${valveNames[valve]}.` };
}

function settleOrders(state: WaterRoom, tick: number) {
  for (const side of sides) {
    const order = state.orders[side];
    if (!order || order.at > tick) continue;
    state = { ...state, [side]: order.valve, orders: { ...state.orders, [side]: undefined } };
  }
  return state;
}

function advanceFlow(state: WaterRoom, tick: number): WaterRoom {
  if (state.lockedUntil || state.round === 2) return state;
  const fillCount = Number(state.left === 1) + Number(state.right === 1);
  const flow = state.inlet === 0 || fillCount === 0 ? 0 : (state.inlet === 1 ? .168 : .41) / fillCount;
  const delta = (valve: Valve) => valve === 1 ? flow : valve === 2 ? -.24 : 0;
  const leftFill = clamp(state.leftFill + delta(state.left), 0, 76);
  const rightFill = clamp(state.rightFill + delta(state.right), 0, 76);
  const choke = state.inlet === 2 ? (fillCount < 2 ? .41 : -.19) : state.inlet === 1 && fillCount === 0 ? .21 : -.31;
  const spill = (state.inlet > 0 && (leftFill === 76 && state.left === 1 || rightFill === 76 && state.right === 1)) ? .72 : 0;
  const pressure = clamp(state.pressure + choke + spill, 0, 100);
  if (pressure === 100) {
    const spilled = leftFill >= rightFill ? 'leftFill' : 'rightFill';
    return { ...state, leftFill, rightFill, [spilled]: Math.max(0, Math.max(leftFill, rightFill) - 12), inlet: 0, pressure: 100,
      left: 0, right: 0, stableTicks: 0, lockedUntil: tick + 102, faults: state.faults + 1, orders: {},
      notice: 'Backwash tripped the inlet. One drum lost twelve measures. Use the relief handle after the catch settles.' };
  }
  const target = waterTargets(state);
  const balanced = state.inlet === 0 && pressure < 45 && Math.abs(leftFill - target.left) <= 4 && Math.abs(rightFill - target.right) <= 4;
  const stableTicks = balanced ? state.stableTicks + 1 : 0;
  if (stableTicks < 110) return { ...state, leftFill, rightFill, pressure, stableTicks };
  const round = (state.round + 1) as Shift;
  return { ...state, round, leftFill, rightFill, pressure, stableTicks: 0,
    notice: round === 1 ? 'The first latch held. Match the second bronze marks by filling one drum and draining the other.'
      : 'The second latch seated. The animal hall door is open.' };
}

export function stepWaterRoom(state: WaterRoom, party: readonly RoomActor[], tick: number) {
  state = settleOrders(state, tick);
  const visits = new Set<WaterStation>();
  for (const actor of party) {
    if (!actor.interact) continue;
    const station = waterStation(actor, party.length);
    if (station) visits.add(station);
  }
  for (const station of ['relief', 'left', 'right', 'relayLeft', 'relayRight', 'feed'] as const) {
    if (visits.has(station)) state = action(state, station, tick);
  }
  if (state.inlet && party.some(actor => actor.cast && waterStation(actor, party.length) === 'feed')) {
    state = { ...state, inlet: 0, notice: 'Inlet closed. Check both drum levels while the latch is seating.' };
  }
  return advanceFlow(state, tick);
}

export function waterGuide(state: WaterRoom, actor: RoomActor, tick: number, partySize: number): RoomGuide {
  const site = waterStation(actor, partySize);
  const target = waterTargets(state);
  const west = Math.round(state.leftFill), east = Math.round(state.rightFill), pressure = Math.round(state.pressure);
  let prompt: string | null = null;
  if (site === 'feed') prompt = `Set inlet to ${inletNames[cycle(state.inlet)]}`;
  if (site === 'left' || site === 'right') prompt = `Set turnout to ${valveNames[cycle(state[site])]}`;
  if (site === 'relayLeft' || site === 'relayRight') {
    const side = site === 'relayLeft' ? 'left' : 'right';
    const pending = state.orders[side];
    prompt = pending ? `${side === 'left' ? 'West' : 'East'} runner en route · change to ${valveNames[cycle(pending.valve)]}`
      : `Send ${side === 'left' ? 'west' : 'east'} runner to ${valveNames[cycle(state[side])]}`;
  }
  if (site === 'relief') prompt = state.lockedUntil > tick ? 'Check the relief catch' : 'Lift relief handle';
  if (state.lockedUntil && site && site !== 'relief') prompt = 'Check the locked control';
  const status = (side: Side) => state.orders[side]
    ? `${valveNames[state[side]]} → ${valveNames[state.orders[side]!.valve]}` : valveNames[state[side]];
  return {
    objective: state.lockedUntil ? 'Vent the tripped catch at the far end of the room.'
      : state.stableTicks > 0 ? 'Hold this balance. The latch is seating.'
        : `Balance ${state.round + 1} of 2 · Keep both readings within four of their marks. Close a draining turnout to hold its level.`,
    detail: `West ${west}/${target.left} (${status('left')}) · East ${east}/${target.right} (${status('right')}) · Pressure ${pressure}% · Inlet ${inletNames[state.inlet]}`,
    notice: pressure > 72 && !state.lockedUntil ? 'Pressure rising. Open both turnouts, turn the inlet off, or vent the relief.' : state.notice,
    prompt, warning: pressure > 72 || !!state.lockedUntil, canCloseInlet: site === 'feed' && state.inlet > 0,
  };
}
