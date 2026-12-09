import { lanternRailDistance, lanternRailFork, lanternRailLabel, lanternRailLength, lanternRailSoft, lanternRailStations as stations,
  type LanternRailActor, type LanternRailBranch, type LanternRailCargo, type LanternRailPackage, type LanternRailSlot } from './lanternRailLayout';
import { lanternPackedTrays, lanternRailCart, lanternRailHoldCrossing, lanternStartingHerd, newLanternTram, type LanternRailOrder, type LanternRailState } from './lanternRailState';

type Action = { kind: 'pick'; item: LanternRailPackage } | { kind: 'load'; item: LanternRailPackage; slot: LanternRailSlot }
  | { kind: 'switch' | 'strap' | 'balance' | 'ballast' | 'bell' | 'inspect' | 'board' | 'dismount' | 'unload' };

export const lanternRailStopped = (state: LanternRailState) => Math.abs(state.tram.speed) <= .46;
export const lanternRailLoaded = (state: LanternRailState) => !!state.cargo.loaded.left && !!state.cargo.loaded.right;
export const lanternRailNear = (actor: LanternRailActor, at: { x: number; z: number }, radius = 1.77) =>
  Math.abs(actor.y) <= 1.42 && lanternRailDistance(actor, at) <= radius;

export function lanternRailAtDock(state: LanternRailState) {
  return state.tram.progress >= lanternRailLength(state.room, state.tram.branch) - .06 && lanternRailStopped(state);
}

function apron(state: LanternRailState) { return state.tram.progress <= .75 && lanternRailStopped(state); }
const otherTray = (state: LanternRailState): LanternRailSlot => state.cargo.loaded.left === 'seal' ? 'right' : 'left';

function availablePackage(state: LanternRailState, item: LanternRailPackage) {
  return !Object.values(state.cargo.loaded).includes(item) && !Object.values(state.cargo.carry).includes(item);
}

function loadSlot(state: LanternRailState, actor: LanternRailActor, cart: ReturnType<typeof lanternRailCart>): LanternRailSlot {
  const beside = (actor.x - cart.x) * Math.cos(cart.yaw) - (actor.z - cart.z) * Math.sin(cart.yaw);
  const slot: LanternRailSlot = beside > 0 ? 'right' : 'left';
  return state.cargo.loaded[slot] ? slot === 'right' ? 'left' : 'right' : slot;
}

export function lanternRailInteraction(state: LanternRailState, actor: LanternRailActor): Action | null {
  const room = state.room, tram = state.tram, cart = lanternRailCart(state), nearCart = lanternRailNear(actor, cart, 2.42);
  if (room === 'complete') return null;
  if (lanternRailAtDock(state) && lanternRailLoaded(state) && !tram.stalled && (tram.rider === actor.id || nearCart)) return { kind: 'unload' };
  if (tram.rider === actor.id) return lanternRailStopped(state) ? { kind: 'dismount' } : null;
  if (tram.progress <= lanternRailFork && lanternRailNear(actor, stations.switch)) return { kind: 'switch' };
  if (apron(state) && lanternRailLoaded(state) && lanternRailNear(actor, stations.balance)) return { kind: 'balance' };
  if (room === 'gallery' && lanternRailNear(actor, stations.bell)) return { kind: 'bell' };
  if (apron(state) && lanternRailNear(actor, room === 'yard' ? stations.strap : stations.siding)) return { kind: 'strap' };
  if (room === 'yard' && apron(state) && lanternRailNear(actor, stations.ballast)) return { kind: 'ballast' };
  const held = state.cargo.carry[actor.id];
  if (room === 'yard' && held && nearCart && apron(state)) return { kind: 'load', item: held, slot: loadSlot(state, actor, cart) };
  if (room === 'yard' && !held) {
    if (lanternRailNear(actor, stations.seal) && availablePackage(state, 'seal')) return { kind: 'pick', item: 'seal' };
    if (lanternRailNear(actor, stations.rootstock) && availablePackage(state, 'rootstock')) return { kind: 'pick', item: 'rootstock' };
  }
  if (!nearCart || held || !lanternRailStopped(state)) return null;
  if (tram.stalled) return { kind: 'inspect' };
  return !tram.rider && lanternRailLoaded(state) ? { kind: 'board' } : null;
}

const itemNames: Record<LanternRailPackage, string> = { seal: 'kiln seals', rootstock: 'rootstock tray' };
export function lanternRailNextSwitch(state: LanternRailState): LanternRailBranch {
  return state.switch === 'iron' ? lanternRailSoft(state.room === 'yard' ? 'yard' : 'gallery') : 'iron';
}

export function lanternRailPrompt(state: LanternRailState, action: Action | null) {
  switch (action?.kind) {
    case 'pick': return `Lift ${itemNames[action.item]}`;
    case 'load': return `Set ${itemNames[action.item]} in the ${action.slot} tray`;
    case 'switch': return `Align switch to ${lanternRailLabel(lanternRailNextSwitch(state))}`;
    case 'strap': return 'Draw both cargo straps tight';
    case 'balance': return `Shift the kiln seals to the ${otherTray(state)} tray`;
    case 'ballast': return state.cargo.ballast ? 'Remove the counterweight' : 'Add the counterweight';
    case 'bell': return 'Signal the crossing handler';
    case 'inspect': return 'Inspect the stopped tram';
    case 'board': return 'Board the tram';
    case 'dismount': return 'Step off the tram';
    case 'unload': return state.room === 'yard' ? 'Log both packages at the gallery dock' : 'Hand the shipment to the lock crew';
    default: return null;
  }
}

function align(state: LanternRailState, branch: LanternRailBranch): LanternRailState {
  if (state.tram.progress > lanternRailFork) return { ...state, notice: 'The front wheels passed the fork. Reverse to change routes.' };
  return { ...state, switch: branch, notice: `Switch aligned to the ${lanternRailLabel(branch)}.` };
}

function secure(state: LanternRailState): LanternRailState {
  return { ...state, cargo: { ...state.cargo, strap: 100 }, notice: 'Both trays are lashed. The straps steady the cargo through curves.' };
}

function recover(state: LanternRailState): LanternRailState {
  if (!state.tram.stalled) return state;
  return { ...state, tram: { ...state.tram, stalled: null, strain: 14 }, cargo: { ...state.cargo, strap: 92 },
    notice: 'Drive shoe and straps are seated. Release the brake with J and take the next bend slowly.' };
}

function unload(state: LanternRailState): LanternRailState {
  const { cargo } = state;
  const packing = { shipment: cargo.ballast ? 'ballast' : 'light', integrity: cargo.integrity,
    sealSlot: cargo.loaded.left === 'seal' ? 'left' : 'right', strap: cargo.strap } as const;
  const prior: LanternRailCargo = { ...packing, yard: state.tram.branch === 'iron' ? 'iron' : 'bank' };
  if (state.room === 'yard') return { ...state, room: 'gallery', enteredAt: state.tick, prior, switch: 'quiet',
    tram: newLanternTram('gallery'), glassbacks: lanternStartingHerd(), helper: null,
    notice: 'Both packages made it to the gallery. The quiet rails cross a Glassback trail. The iron trace rattles more.' };
  return { ...state, room: 'complete', helper: null, result: { ...(state.prior ?? prior), ...packing, gallery: state.tram.branch === 'iron' ? 'iron' : 'quiet' },
    notice: 'The lock crew received the kiln seals and the rootstock tray.' };
}

export function actOnLanternRail(state: LanternRailState, actor: LanternRailActor): LanternRailState {
  const action = lanternRailInteraction(state, actor);
  if (!action) return state;
  switch (action.kind) {
    case 'pick': return { ...state, cargo: { ...state.cargo, carry: { ...state.cargo.carry, [actor.id]: action.item } },
      notice: `Carry the ${itemNames[action.item]} to either side of the tram.` };
    case 'load': {
      const carry = { ...state.cargo.carry };
      delete carry[actor.id];
      return { ...state, cargo: { ...state.cargo, carry, loaded: { ...state.cargo.loaded, [action.slot]: action.item } },
        notice: `The ${itemNames[action.item]} ${action.item === 'seal' ? 'are' : 'is'} in the ${action.slot} tray.` };
    }
    case 'switch': return align(state, lanternRailNextSwitch(state));
    case 'strap': return secure(state);
    case 'balance': {
      const slot = otherTray(state);
      return { ...state, cargo: { ...state.cargo, loaded: lanternPackedTrays(slot), strap: Math.min(state.cargo.strap, 58) },
        notice: `The kiln seals are on the ${slot}. Re-lash both trays before leaving the apron.` };
    }
    case 'ballast': return { ...state, cargo: { ...state.cargo, ballast: !state.cargo.ballast }, notice: state.cargo.ballast
      ? 'Light shipment. The tram accelerates quickly, and the loose rail shakes the trays more.'
      : 'Ballasted shipment. The extra weight steadies the trays and will supply a chock at the lock.' };
    case 'bell': return { ...state, herdBellArmed: true, notice: 'Crossing signal set. The hold begins as the tram approaches the quiet crossing.' };
    case 'inspect': return { ...state, notice: 'Stand beside the stopped tram and use J to reset the load. In solo play, K can call the rigger.' };
    case 'board': return { ...state, tram: { ...state.tram, rider: actor.id }, notice: 'W pulls forward. S brakes and backs up. J sets or releases the handbrake.' };
    case 'dismount': return { ...state, tram: { ...state.tram, rider: null, brake: true, speed: 0 } };
    case 'unload': return unload(state);
  }
}

export function lanternRailHandTool(state: LanternRailState, actor: LanternRailActor): LanternRailState {
  if (state.tram.rider === actor.id) return { ...state, tram: { ...state.tram, brake: !state.tram.brake }, notice: state.tram.brake
    ? 'Handbrake released.' : 'Handbrake set.' };
  if (!lanternRailStopped(state) || !lanternRailNear(actor, lanternRailCart(state), 2.47)) return state;
  return state.tram.stalled ? recover(state) : secure(state);
}

export function lanternRailSoloOrder(state: LanternRailState): LanternRailOrder | null {
  if (state.helper) return null;
  const due = state.tick + 45;
  if (state.tram.stalled) return { job: 'recover', due };
  if (state.tram.progress <= lanternRailFork) return { job: 'switch', branch: lanternRailNextSwitch(state), due };
  if (state.room === 'gallery' && state.tram.branch === 'quiet' && state.tick >= state.herdYieldUntil - 40) return { job: 'bell', due };
  if (lanternRailStopped(state) && state.cargo.strap < 85) return { job: 'strap', due };
  return null;
}

export function lanternRailOrderLabel(order: LanternRailOrder) {
  switch (order.job) {
    case 'switch': return `Call switcher to the ${lanternRailLabel(order.branch)}`;
    case 'strap': return 'Call rigger to lash the trays';
    case 'recover': return 'Call rigger to recover the tram';
    case 'bell': return 'Call handler to clear the crossing';
  }
}

export function lanternRailOrderCrew(state: LanternRailState): LanternRailState {
  const helper = lanternRailSoloOrder(state);
  return helper ? { ...state, helper, notice: `${lanternRailOrderLabel(helper)}. The crew is on the way.` } : state;
}

export function settleLanternRailOrder(state: LanternRailState, solo: boolean): LanternRailState {
  const order = state.helper;
  if (!order) return state;
  const next = { ...state, helper: null };
  if (!solo) return next;
  if (order.due > state.tick) return state;
  switch (order.job) {
    case 'switch': return align(next, order.branch);
    case 'strap': return lanternRailStopped(next) ? secure(next) : { ...next, notice: 'The rigger needs the tram to stop first.' };
    case 'recover': return recover(next);
    case 'bell': return lanternRailHoldCrossing(next);
  }
}
