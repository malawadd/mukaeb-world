import { gorgeLayout, gorgeNear, gorgeNames, gorgeSurfaceAt, type GorgeRoute } from './gorgeLayout';
import { caughtGorgeFreight } from './gorgeState';
import type { GorgeActor, GorgeFreight, GorgePilot, GorgeState } from './gorgeState';
import { gorgeRigIntent, gorgeRigPrompt, gorgeRigTool } from './gorgeFreightRig';

type Action = 'survey' | 'windward' | 'saddle' | 'rider' | 'record' | 'store' | 'dispatch';
const actionLabels: Record<Action, string> = {
  survey: 'Read the clipped pennant and watch flags', windward: 'Secure the windward route', saddle: 'Secure the exposed saddle',
  rider: 'Secure Azra in the rescue harness', record: 'Collect the survey record', store: 'Set the survey record on the desk',
  dispatch: 'Hand Azra over to the receiving crew',
};

function actionAt(state: GorgeState, id: string): Action | null {
  const pilot = state.pilots[id];
  if (!pilot || pilot.mode !== 'ground') return null;
  if (state.phase === 'survey' && pilot.surface === 'watch' && gorgeNear(pilot, gorgeLayout.flag, 3.6)) return 'survey';
  if (state.phase === 'crossing' && (pilot.surface === 'windward' || pilot.surface === 'saddle') &&
    gorgeNear(pilot, gorgeLayout.shelves[pilot.surface], 4.8)) return pilot.surface;
  if (state.phase !== 'rescue' && state.phase !== 'return') return null;
  const atDeck = pilot.surface === 'depot' && gorgeNear(pilot, gorgeLayout.dispatch, 4);
  if (state.record.owner === id && atDeck) return 'store';
  if ((state.rider.owner === id || state.rider.status === 'received') && atDeck && state.record.status !== 'slung') return 'dispatch';
  const onSurface = (freight: GorgeFreight) => pilot.surface === gorgeSurfaceAt(freight) && gorgeNear(pilot, freight);
  if ((state.record.status === 'waiting' || state.record.status === 'catch') && onSurface(state.record)) return 'record';
  if ((state.rider.status === 'waiting' || state.rider.status === 'catch') && onSurface(state.rider)) return 'rider';
  return null;
}

export function gorgePrompt(state: GorgeState, id: string) {
  if (state.phase === 'clear') return 'Return to West Spring';
  const rig = gorgeRigPrompt(state, id);
  if (rig) return rig;
  const action = actionAt(state, id);
  if (action === 'dispatch' && state.record.status !== 'home') return 'Hand Azra over without the survey record';
  return action && actionLabels[action];
}

function carry(freight: GorgeFreight, owner: string, pilot: GorgePilot): GorgeFreight {
  return { ...freight, x: pilot.x, y: pilot.y + (pilot.mode === 'flight' ? .16 : 0), z: pilot.z, owner, status: 'carried' };
}

function gorgeAct(state: GorgeState, id: string, action: Action): GorgeState {
  const pilot = state.pilots[id];
  if (action === 'survey') return { ...state, phase: 'crossing', surveyed: true, anchor: 'watch',
    notice: state.air === 'crosswind' ? 'The saddle flag is snapping sideways. Try the windward shoulder or brace the saddle baffle first.'
      : 'The saddle flag is streaming cleanly. Try the right-hand saddle or take the wide lift on the left.' };
  if (action === 'windward' || action === 'saddle') return { ...state, phase: 'rescue', route: action, anchor: action,
    notice: action === 'windward' ? 'Windward route marked. Follow its lift to Azra’s notch. The skimmer crosses below the upper band.'
      : 'Saddle route marked. Keep speed through the shallow gust, then use the upper lift to reach the notch.' };
  if (action === 'record') return { ...state, record: carry(state.record, id, pilot),
    notice: 'The survey record is strapped down. Bring it to the receiving desk with Azra.' };
  if (action === 'rider') return { ...state, phase: 'return', anchor: 'notch', rider: carry(state.rider, id, pilot),
    notice: 'Azra is clipped in. Fly straight to Receiving Deck, or set the amber flag for the sheltered Catch Shelf freight line.' };
  if (action === 'store') {
    const carrier = state.rider.owner ? state.pilots[state.rider.owner] : undefined;
    const onDeck = carrier?.mode === 'ground' && carrier.surface === 'depot';
    const delivered = onDeck && gorgeNear(carrier, gorgeLayout.dispatch, 4);
    return { ...state, record: { ...gorgeLayout.dispatch, status: 'home', owner: null },
      notice: delivered ? 'The survey record reached the desk. Hand Azra over to the receiving crew.'
        : onDeck ? 'The survey record reached the desk. Bring Azra across the deck to the receiving crew.'
          : 'The survey record reached the desk. Land Azra safely to complete the run.' };
  }
  const proved = state.record.status === 'home';
  const outcome = proved && state.rig.proved ? 'cable' : proved && state.route === 'saddle' && state.loadedDrops === 0 ? 'express' : 'refuge';
  return { ...state, phase: 'clear', outcome, anchor: 'depot', rider: { ...gorgeLayout.dispatch, status: 'home', owner: null },
    notice: outcome === 'express' ? 'Azra and the record are safe. Suhail can dispatch the express service.'
      : outcome === 'cable' ? 'Azra is safe and the freight line is proved. Suhail can send a cable-assisted supply carrier.'
        : 'Azra is safe. Suhail will open a sheltered receiving route with a recovery crew.' };
}

function controls(state: GorgeState, id: string) {
  const pilot = state.pilots[id];
  if (!pilot || pilot.mode !== 'ground') return null;
  if (state.phase === 'return' && pilot.surface === 'notch') return 'returnLine';
  if (pilot.surface === 'watch' && gorgeNear(pilot, gorgeLayout.baffle, 3.2)) return 'baffle';
  if (pilot.surface === 'depot' && gorgeNear(pilot, gorgeLayout.net, 3.2)) return 'net';
  return null;
}

const opposite = (side: GorgeRoute): GorgeRoute => side === 'windward' ? 'saddle' : 'windward';

export function gorgeTool(state: GorgeState, id: string) {
  const rig = gorgeRigTool(state, id);
  if (rig) return rig;
  const job = controls(state, id);
  if (job === 'returnLine') return state.returnLine === 'direct' ? 'Set amber flag for the Catch Shelf' : 'Set blue flag for Receiving Deck';
  if (job === 'baffle') return `Turn baffle toward the ${opposite(state.baffle)} line`;
  if (job === 'net') return state.net === 'open' ? 'Fold the receiving net' : 'Open the receiving net';
  return undefined;
}

function gorgeGroundTool(state: GorgeState, id: string): GorgeState {
  const job = controls(state, id);
  if (job === 'returnLine') return { ...state, returnLine: state.returnLine === 'direct' ? 'catch' : 'direct',
    notice: state.returnLine === 'direct' ? 'Amber flag set. Dive down the east side of the western fin, then flare over the amber pad.'
      : 'Blue flag set. Descend directly toward Receiving Deck. A clean saddle delivery with its record qualifies for express.' };
  if (job === 'baffle') return { ...state, baffle: opposite(state.baffle), notice: 'Meysa’s baffle strengthens the selected lift line.' };
  if (job === 'net') return { ...state, net: state.net === 'open' ? 'folded' : 'open',
    notice: state.net === 'open' ? 'The receiving net is folded.' : 'The receiving net is open. It catches a faster landing.' };
  return state;
}

export function gorgeHelperPrompt(state: GorgeState, id: string) {
  const pilot = state.pilots[id];
  if (!pilot || Object.keys(state.pilots).length !== 1) return undefined;
  if (state.phase === 'return' && state.net === 'folded' && !state.helpers[1].until) return 'Ask Ramin to open the receiving net';
  if (state.phase === 'crossing' && !state.helpers[0].until) return `Ask Meysa to boost the ${opposite(state.baffle)} line`;
  return undefined;
}

export function gorgeRunHelpers(state: GorgeState): GorgeState {
  let next = state;
  const solo = Object.keys(state.pilots).length === 1;
  const helpers = state.helpers.map(helper => {
    if (!helper.until) return helper;
    if (!solo) return { ...helper, until: 0 };
    if (helper.until > state.tick) return helper;
    if (helper.job === 'net') next = { ...next, net: 'open', notice: 'Ramin opened the catch net on the receiving deck.' };
    if (helper.job === 'baffle') next = { ...next, baffle: opposite(state.baffle), notice: 'Meysa turned the baffle toward the other corridor.' };
    return { ...helper, until: 0 };
  });
  return { ...next, helpers };
}

export function gorgeIntent(state: GorgeState, actor: GorgeActor): GorgeState {
  const rig = gorgeRigIntent(state, actor);
  if (rig) return rig;
  const action = actor.input.interact && actionAt(state, actor.id);
  if (action) return gorgeAct(state, actor.id, action);
  if (actor.input.attack) return gorgeGroundTool(state, actor.id);
  if (!actor.input.cast || !gorgeHelperPrompt(state, actor.id)) return state;
  const job = state.phase === 'return' ? 'net' : 'baffle';
  return { ...state, helpers: state.helpers.map(helper => helper.job === job ? { ...helper, until: state.tick + 42 } : helper),
    notice: 'The crew has your signal.' };
}

export function gorgeStoreRecord(state: GorgeState, actors: readonly GorgeActor[]) {
  const registrar = actors.find(actor => actor.id === state.record.owner && actor.input.interact && actionAt(state, actor.id) === 'store');
  return registrar ? { state: gorgeAct(state, registrar.id, 'store'), registrar: registrar.id } : undefined;
}

export function gorgeCarry(state: GorgeState, prior: GorgeState): GorgeState {
  let dropped = false, caught: GorgePilot | undefined;
  const droppedOwners = new Set<string>();
  const move = (freight: GorgeFreight): GorgeFreight => {
    if (!freight.owner) return freight;
    const live = state.pilots[freight.owner], last = prior.pilots[freight.owner];
    if (live && !live.drop) return carry(freight, freight.owner, live);
    caught = live ?? last;
    dropped = true;
    if (live?.drop) droppedOwners.add(freight.owner);
    return caughtGorgeFreight(caught?.last ?? state.anchor, freight === state.record);
  };
  const rider = move(state.rider), record = move(state.record);
  const contacts = Object.values(state.pilots).filter(pilot => pilot.drop).length;
  if (!contacts && !dropped) return { ...state, rider, record };
  const shelf = caught?.last ?? Object.values(state.pilots).find(pilot => pilot.drop)?.last ?? state.anchor;
  return { ...state, rider, record, drops: state.drops + contacts, loadedDrops: state.loadedDrops + droppedOwners.size,
    notice: dropped ? `The catch crew secured the load at ${gorgeNames[shelf]}. Reclip it there before relaunching.`
      : `Hard approach. Relaunch from ${gorgeNames[shelf]} or choose a wider line.` };
}
