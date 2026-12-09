import type { GorgeCollision } from './gorgeMovement';
import type { Point } from '../../free-roam/sim/types';
import { gorgeRigLoaded, gorgeRigReadings, stepGorgeRig } from './gorgeFreightRig';
import { gorgeDistance, gorgeLayout, gorgeNames, gorgeSurfaceAt, type GorgeSurface } from './gorgeLayout';
import { gorgeStepPilot, gorgeTowReady } from './gorgeMovement';
import { gorgeCarry, gorgeHelperPrompt, gorgeIntent, gorgePrompt, gorgeRunHelpers, gorgeStoreRecord, gorgeTool } from './gorgeWork';
import { gorgeSpawn, type GorgeActor, type GorgePilot, type GorgeState } from './gorgeState';
import { gorgeStepSkimmer, gorgeWind } from './gorgeWind';

export { gorgeGround, gorgeLayout, gorgeNames, gorgeSurfaceAt } from './gorgeLayout';
export type { GorgeRoute, GorgeShelf, GorgeSurface } from './gorgeLayout';
export { createGorge, gorgeEmptyInput, gorgeProgress, gorgeSpawn } from './gorgeState';
export type { GorgeActor, GorgeFreight, GorgeOptions, GorgeOutcome, GorgePhase, GorgePilot, GorgeProgress, GorgeState, GorgeWake } from './gorgeState';
export { gorgeWind } from './gorgeWind';

export function stepGorge(previous: GorgeState, actors: readonly GorgeActor[], tick: number, scene?: GorgeCollision): GorgeState {
  if (previous.phase === 'clear' || tick <= previous.tick) return previous;
  const party = [...actors].sort((a, b) => a.id.localeCompare(b.id));
  let state: GorgeState = { ...previous, tick };
  state.skimmer = gorgeStepSkimmer(state);
  state.pilots = Object.fromEntries(party.map(({ id, input }) => [id,
    gorgeStepPilot(state, id, previous.pilots[id] ?? gorgeSpawn(previous.anchor), input, scene)]));
  state = gorgeCarry(state, previous);
  const landing = party.map(({ id }) => state.pilots[id]).find((pilot, i) =>
    pilot.mode === 'ground' && pilot.surface && previous.pilots[party[i].id]?.mode === 'flight');
  if (landing?.surface && previous.drops === state.drops) state.notice = `Landed on ${gorgeNames[landing.surface]}.`;
  state = gorgeRunHelpers(state);
  const delivery = gorgeStoreRecord(state, party);
  if (delivery) state = delivery.state;
  for (const actor of party) {
    if (actor.id === delivery?.registrar) continue;
    state = gorgeIntent(state, actor);
    if (state.phase === 'clear') break;
  }
  return state.phase === 'clear' ? state : stepGorgeRig(state);
}

export type GorgeGuide = { objective: string; detail: string; notice: string; prompt: string | null;
  warning: boolean; attack?: string; tool?: string };

function gorgeObjective(state: GorgeState, id: string) {
  const pilot = state.pilots[id];
  if (state.phase === 'clear') return 'Report the verified route to Suhail at the Kite Yard.';
  if (pilot?.mode === 'recover') return `Recover at ${gorgeNames[pilot.last]}. Ready your windframe to relaunch.`;
  if (state.phase === 'survey') return pilot?.surface === 'watch' ? 'Read the wind at the watch flag.' :
    'Fly north along the rising pennants. Flare to land on the elevated Observation Shelf.';
  if (state.phase === 'crossing') return 'Secure the wide Windward Shelf on the left or the exposed Saddle Shelf on the right.';
  if (state.rider.status === 'catch') return 'Reclip Azra at the marked catch point. Use the cable cradle or fly the load to Receiving Deck.';
  if (state.record.status === 'catch' && pilot?.mode === 'ground' && pilot.surface === gorgeSurfaceAt(state.record)) {
    return 'Recover the survey record at the marked catch point before relaunching.';
  }
  if (state.phase === 'return' && pilot?.surface === 'recovery') {
    if (state.rig.mode === 'haul') return 'Watch the speed gauge. Brake at the gold stripe if you are above the capture limit.';
    if (gorgeRigLoaded(state) && (state.rider.owner === id || state.record.owner === id)) return 'Load the remaining freight in the cradle or start this load from the brake wheel.';
    if (gorgeRigLoaded(state)) return 'Get to the amber brake wheel beside the cradle. Ask Ramin for the receiving net with K.';
    if (gorgeTowReady(state, pilot)) return 'Open the windframe on the tow rail with F. Glide toward the receiving deck, then flare low over it.';
    if (state.rider.owner === id || state.record.owner === id) return 'Use the amber cable cradle to send freight, or fly it out from the cyan tow rail.';
    return 'Follow the cyan stones south around the fin, then east to the tow rail. Use F when the launch control changes.';
  }
  if (state.phase === 'rescue') return 'Follow the upper rising lane to Azra’s Notch. Collect the survey record and secure Azra.';
  if (pilot?.mode === 'ground' && pilot.surface === 'depot') return state.record.owner === id
    ? 'Set the survey record on the receiving desk before the rider handoff.' : 'Bring Azra to the receiving desk for the handoff.';
  if (pilot?.mode === 'flight' && pilot.last === 'recovery') return 'Glide from the Catch Shelf. Follow the Flare now reading to slow over the receiving deck.';
  if (pilot?.last === 'notch' && state.returnLine === 'catch') return 'Launch along the amber flag, down the east side of the western fin. Tuck until close to the shelf, then flare.';
  if (state.rider.owner === id) return 'Aim for the central Receiving Deck for express, or use the amber flag on the notch for the sheltered freight line.';
  return 'Help Azra’s pilot reach the Receiving Deck. Bring any survey record to the desk.';
}

function gorgeApproach(state: GorgeState, pilot: GorgePilot) {
  if (pilot.mode !== 'flight') return '';
  const target: GorgeSurface = state.phase === 'survey' ? 'watch' : state.phase === 'rescue' ? 'notch'
    : state.phase === 'return' ? state.returnLine === 'catch' && pilot.last === 'notch' ? 'recovery' : 'depot'
      : pilot.x < -1 || Math.sin(pilot.yaw) < -.26 ? 'windward' : 'saddle';
  const at = target === 'recovery' ? gorgeLayout.catchApproach : gorgeLayout.shelves[target];
  const gap = gorgeDistance(pilot, at), above = pilot.y - at.y;
  const dx = at.x - pilot.x, dz = at.z - pilot.z;
  const forward = dx * Math.sin(pilot.yaw) + dz * Math.cos(pilot.yaw), side = -dx * Math.cos(pilot.yaw) + dz * Math.sin(pilot.yaw);
  const bearing = forward < -gap * .25 ? 'behind' : Math.abs(side) > gap * .52 ? side > 0 ? 'right' : 'left' : 'ahead';
  const shelf = ` · ${gorgeNames[target]} ${Math.ceil(gap)}u ${bearing} · ${Math.abs(above).toFixed(1)}u ${above >= 0 ? 'above' : 'below'} deck`;
  if (bearing === 'behind' && gap > 7) return `${shelf} · Turn back toward the shelf`;
  if ((target === 'depot' || target === 'recovery') && above > 7.2 && bearing === 'ahead') return `${shelf} · Keep C held until within 7u above the deck`;
  if (gap <= 16 && above > 7.2) return `${shelf} · Tuck toward the deck`;
  const touchingDown = pilot.flare > 0 && above > -.18 && pilot.vY <= 0;
  if (gap <= 15 && above < .15 && !touchingDown) return `${shelf} · Stay in lift to climb above it`;
  const flareDistance = Math.max(9.3, Math.min(14.5, pilot.speed * .95 + 1.1));
  if (gap > flareDistance && !pilot.flare) return shelf;
  if (pilot.flare >= 90) return `${shelf} · Release Space to regain speed`;
  return `${shelf} · ${pilot.flare ? 'Hold flare to settle' : 'Flare now'}`;
}

export function gorgeGuide(state: GorgeState, id = 'guest', cameraYaw?: number): GorgeGuide {
  const pilot = state.pilots[id], wind = pilot && gorgeWind(state, pilot);
  const air = pilot?.mode === 'flight' ? ` · ${wind?.lane} · Alt ${pilot.y.toFixed(1)} · Speed ${pilot.speed.toFixed(1)}` : '';
  const caught = state.rider.status === 'catch' ? gorgeSurfaceAt(state.rider) : null;
  const load = state.rider.owner === id ? ' · Azra aboard' : caught ? ` · Rider at ${gorgeNames[caught]}`
    : state.rider.status === 'received' ? ' · Azra at Receiving Deck' : '';
  const log = state.record.owner === id ? ' · Record aboard' : state.record.status === 'home' ? ' · Record delivered' : '';
  const trim = pilot?.mode === 'flight' ? pilot.flare >= 90 ? ' · Flare held too long' : pilot.flare ? ' · Flare'
    : pilot.pitch > .26 ? ' · Tuck' : ' · Glide' : '';
  const approach = pilot ? gorgeApproach(state, pilot) : '';
  const tow = state.phase === 'return' && pilot?.surface === 'recovery' ? catchBearing(state, pilot, id, cameraYaw) : '';
  const rig = gorgeRigReadings(state);
  const detail = `${state.route === 'saddle' ? 'Exposed saddle' : state.route === 'windward' ? 'Windward shoulder' : 'Gorge survey'}${air}${trim}${approach}${tow}${load}${log}${rig ? ` · ${rig}` : ''}`;
  return { objective: gorgeObjective(state, id), detail, notice: state.notice, prompt: gorgePrompt(state, id),
    warning: pilot?.mode === 'recover' || !!wind?.inWake || state.skimmer.mode === 'tell',
    attack: gorgeTool(state, id), tool: gorgeHelperPrompt(state, id) };
}

function stationBearing(pilot: GorgePilot, point: Point, label: string, cameraYaw?: number) {
  const dx = point.x - pilot.x, dz = point.z - pilot.z;
  const gap = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, -dz) + (cameraYaw ?? 0);
  const rose = cameraYaw === undefined ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
    : ['ahead', 'ahead-right', 'right', 'back-right', 'back', 'back-left', 'left', 'ahead-left'];
  const sector = (Math.round(angle * 4 / Math.PI) + 8) % 8;
  return gap < 1.5 ? ` · ${label} here` : ` · ${label} ${Math.ceil(gap)}u ${rose[sector]}`;
}

function catchBearing(state: GorgeState, pilot: GorgePilot, id: string, cameraYaw?: number) {
  const to = (point: Point, label: string) => stationBearing(pilot, point, label, cameraYaw);
  if (state.rider.status === 'catch' && gorgeSurfaceAt(state.rider) === 'recovery') return to(state.rider, 'Azra');
  if (state.record.status === 'catch' && gorgeSurfaceAt(state.record) === 'recovery') return to(state.record, 'Survey record');
  if (gorgeTowReady(state, pilot)) return ' · Tow rail ready';
  if (state.rig.mode === 'haul' || gorgeRigLoaded(state) && state.rider.owner !== id && state.record.owner !== id) {
    return to(gorgeLayout.cargoBrake, 'Amber brake wheel');
  }
  if (state.rider.owner === id || state.record.owner === id) return to(gorgeLayout.cargoDock, 'Cable cradle') + to(gorgeLayout.towRamp, 'Tow rail');
  return to(gorgeLayout.towRamp, 'Tow rail');
}
