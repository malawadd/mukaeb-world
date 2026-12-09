import { actOnLanternRail, lanternRailAtDock, lanternRailHandTool, lanternRailInteraction, lanternRailLoaded, lanternRailNear,
  lanternRailOrderCrew, lanternRailOrderLabel, lanternRailPrompt, lanternRailSoloOrder, lanternRailStopped,
  settleLanternRailOrder } from './lanternRailActions';
import { lanternRailFork, lanternRailLabel, type LanternRailActor } from './lanternRailLayout';
import { advanceLanternRail, lanternRailFirstBendTray, lanternRailHeldByHerd, lanternRailSafeSpeed } from './lanternRailPhysics';
import { lanternRailCart, type LanternRailState } from './lanternRailState';

export { lanternRailFork, lanternRailLabel, lanternRailLength, lanternRailPath, lanternRailPaths, lanternRailSide,
  lanternRailSpawn, lanternRailStations, lanternRailTrack } from './lanternRailLayout';
export type { LanternRailActor, LanternRailBranch, LanternRailCargo, LanternRailPackage, LanternRailResult,
  LanternRailRoom, LanternRailSlot, LanternRailStage } from './lanternRailLayout';
export { createLanternRail, lanternRailCart, lanternRailDismount, lanternRailIntegrityMax, lanternRailSeat } from './lanternRailState';
export type { LanternRailGlassback, LanternRailLoad, LanternRailOrder, LanternRailState, LanternRailTram } from './lanternRailState';
export { lanternRailSafeSpeed } from './lanternRailPhysics';

export type LanternRailGuide = {
  objective: string; detail: string; notice: string; prompt: string | null; warning: boolean; tool?: string; strike?: string;
};

function letGoMissingLoads(state: LanternRailState, actors: readonly LanternRailActor[]) {
  const carry = Object.fromEntries(Object.entries(state.cargo.carry).filter(([id]) => actors.some(actor => actor.id === id)));
  if (Object.keys(carry).length === Object.keys(state.cargo.carry).length) return state;
  return { ...state, cargo: { ...state.cargo, carry }, notice: 'The unattended package was returned to its rack.' };
}

export function stepLanternRail(previous: LanternRailState, actors: readonly LanternRailActor[], tick: number): LanternRailState {
  if (previous.room === 'complete' || tick <= previous.tick) return previous;
  const solo = actors.length === 1, party = actors.length > 1 ? [...actors].sort((a, b) => a.id.localeCompare(b.id)) : actors;
  let state = settleLanternRailOrder(letGoMissingLoads({ ...previous, tick }, party), solo);
  for (const actor of party) {
    if (actor.interact) state = actOnLanternRail(state, actor);
    if (state.room !== previous.room) return state;
    if (actor.attack) state = lanternRailHandTool(state, actor);
    if (actor.cast && solo) state = lanternRailOrderCrew(state);
  }
  return advanceLanternRail(state, party);
}

function objective(state: LanternRailState, held: boolean, overspeed: boolean) {
  if (state.room === 'complete') return 'Take the shipment record to the lock crew.';
  if (state.tram.stalled === 'slip') return 'Stop and clear the slipping drive shoe.';
  if (state.tram.stalled) return 'Stop and lash the shifted load.';
  if (held) return 'Give the Glassbacks space or call the handler.';
  if (overspeed) return 'Ease off the pull. Press S to slow before the bend.';
  if (!lanternRailLoaded(state)) return 'Load the kiln seals and rootstock onto the tram.';
  if (lanternRailAtDock(state)) return 'Hand off both packages at the dock.';
  if (!state.tram.rider) {
    const inside = lanternRailFirstBendTray(state);
    if (state.tram.progress <= .75 && state.cargo.loaded[inside] !== 'seal') {
      return 'The heavy seals face the outside of the first bend. Use the transfer lever on the east apron, add a counterweight, or drive slowly.';
    }
    return state.tram.progress <= .75 ? 'Check the straps and board the tram.' : 'Board the tram when the rail is clear.';
  }
  if (state.tram.progress <= lanternRailFork) return 'Drive toward the fork and watch the switch arrow.';
  if (state.tram.branch === 'iron') return 'Ease off before the iron bends. Watch for tray strain.';
  return state.room === 'yard' ? 'Follow the bank loop to the dock.' : 'Follow the quiet rails and watch the crossing.';
}

export function lanternRailGuide(state: LanternRailState, actor: LanternRailActor, partySize = 1): LanternRailGuide {
  const { tram, cargo } = state, held = lanternRailHeldByHerd(state);
  const solo = partySize === 1 ? lanternRailSoloOrder(state) : null;
  const strike = tram.rider === actor.id ? tram.brake ? 'Release handbrake' : 'Set handbrake'
    : lanternRailStopped(state) && lanternRailNear(actor, lanternRailCart(state), 2.47)
      ? tram.stalled ? 'Reset the stopped tram' : 'Lash the trays' : undefined;
  const load = `${Object.keys(cargo.loaded).length}/2 packages · ${cargo.ballast ? 'Ballasted' : 'Light'} shipment`;
  const route = lanternRailLabel(tram.progress <= lanternRailFork ? state.switch : tram.branch);
  const speed = Math.abs(tram.speed), lookAhead = Math.max(1.15, Math.min(2.7, speed * .65));
  const safe = Math.min(lanternRailSafeSpeed(state), lanternRailSafeSpeed(state, tram.progress + lookAhead * (tram.speed < 0 ? -1 : 1)));
  const overspeed = tram.progress > lanternRailFork - 1.7 && speed > safe + .19;
  const traction = tram.rider ? ` · Speed ${speed.toFixed(1)} / safe ${safe.toFixed(1)} u/s` : '';
  const remaining = Math.ceil((state.herdYieldUntil - state.tick) / 60);
  const signal = remaining > 0 ? ` · Crossing hold ${remaining}s` : state.herdBellArmed ? ' · Crossing signal set' : '';
  const loading = tram.progress <= lanternRailFork && lanternRailLoaded(state)
    ? ` · Seals ${cargo.loaded.left === 'seal' ? 'left' : 'right'} · First bend favors ${lanternRailFirstBendTray(state)}` : '';
  const detail = `${load} · ${route}${loading}${traction} · Straps ${Math.round(cargo.strap)}% · Strain ${Math.round(tram.strain)}%${signal}`;
  return { objective: objective(state, held, overspeed), detail, notice: state.notice, prompt: lanternRailPrompt(state, lanternRailInteraction(state, actor)),
    warning: held || !!tram.stalled || overspeed || tram.strain > 58, tool: solo ? lanternRailOrderLabel(solo) : undefined, strike };
}
