import type { Position } from '../../free-roam/sim/types';
import { gorgeLayout as at, gorgeNear } from './gorgeLayout';
import type { GorgeActor, GorgeFreight, GorgeState } from './gorgeState';

const approachBand = .66;
const slung = (freight: GorgeFreight) => freight.status === 'slung';
export const gorgeRigLoaded = (state: GorgeState) => slung(state.rider) || slung(state.record);

export const gorgeRigPoint = (progress: number): Position => ({
  x: at.cargoDock.x + (at.cargoArrival.x - at.cargoDock.x) * progress,
  y: at.cargoDock.y + (at.cargoArrival.y - at.cargoDock.y) * progress + Math.sin(progress * Math.PI) * 1.7,
  z: at.cargoDock.z + (at.cargoArrival.z - at.cargoDock.z) * progress,
});

export function gorgeRigLimit(state: GorgeState) {
  return .112 + (state.net === 'open' ? .105 : 0) + (slung(state.rider) && state.options.lot === 'repair' ? .024 : 0);
}

export function gorgeRigBand(progress: number) {
  return progress >= approachBand ? 'Gold approach stripe' : 'Cable span';
}

export function gorgeRigReadings(state: GorgeState) {
  const { rig } = state;
  if (rig.mode === 'rewind') return 'Receiver waved off the approach. The safety line is returning the same load.';
  if (rig.mode === 'return') return 'Load received. The empty cradle is returning to Catch Shelf.';
  if (rig.mode === 'dock') return gorgeRigLoaded(state) ? 'Cradle loaded. Check the net and move to the brake wheel.' : '';
  const pace = Math.round(rig.speed * 100), limit = Math.round(gorgeRigLimit(state) * 100);
  const forecast = rig.speed > gorgeRigLimit(state) ? 'Brake before the deck' : 'Inside the capture limit';
  return `${gorgeRigBand(rig.progress)} · ${Math.floor(rig.progress * 100)}% across · Speed ${pace}/${limit} · ${forecast}`;
}

function brakeStation(state: GorgeState, actor: string) {
  const pilot = state.pilots[actor];
  return state.phase === 'return' && pilot?.mode === 'ground' && pilot.surface === 'recovery' && gorgeNear(pilot, at.cargoBrake, 1.7);
}

function dockChoice(state: GorgeState, actor: string) {
  const pilot = state.pilots[actor];
  if (state.phase !== 'return' || state.rig.mode !== 'dock' || pilot?.mode !== 'ground' ||
    pilot.surface !== 'recovery' || !gorgeNear(pilot, at.cargoDock, 1.85)) return null;
  if (state.rider.owner === actor) return { key: 'rider', unload: false, label: 'Set Azra in the cable cradle' } as const;
  if (state.record.owner === actor) return { key: 'record', unload: false, label: 'Clip the survey record into the cable cradle' } as const;
  if (slung(state.rider)) return { key: 'rider', unload: true, label: 'Lift Azra back out of the cradle' } as const;
  if (slung(state.record)) return { key: 'record', unload: true, label: 'Take the record back out of the cradle' } as const;
  return null;
}

export const gorgeRigPrompt = (state: GorgeState, id: string) => dockChoice(state, id)?.label;

export function gorgeRigTool(state: GorgeState, id: string) {
  if (!brakeStation(state, id)) return undefined;
  if (state.rig.mode === 'dock' && gorgeRigLoaded(state)) return 'Release the cable cradle';
  if (state.rig.mode === 'haul') return state.rig.brake ? 'Ease off the cable brake' : 'Apply the cable brake';
  return undefined;
}

export function gorgeRigIntent(state: GorgeState, actor: GorgeActor): GorgeState | null {
  const { id, input } = actor;
  const dock = input.interact && dockChoice(state, id);
  if (dock) {
    const pilot = state.pilots[id];
    const freight: GorgeFreight = dock.unload ? { x: pilot.x, y: pilot.y, z: pilot.z, owner: id, status: 'carried' }
      : { ...at.cargoDock, owner: null, status: 'slung' };
    return { ...state, [dock.key]: freight, notice: dock.unload ? 'Load back in the harness.'
      : 'Clipped to the cradle. The amber wheel sets the speed and Ramin’s net widens the capture limit.' };
  }
  if (!input.attack || !gorgeRigTool(state, id)) return null;
  if (state.rig.mode === 'haul') return { ...state, rig: { ...state.rig, brake: !state.rig.brake },
    notice: state.rig.brake ? 'Brake released. Watch the approach stripe.' : 'Brake set. The load is slowing on the line.' };
  return { ...state, rig: { ...state.rig, mode: 'haul' as const, brake: false },
    notice: 'Cradle away. Brake at the gold stripe if the load is faster than the capture limit.' };
}

const relocate = (freight: GorgeFreight, at: Position) => slung(freight) ? { ...freight, ...at } : freight;

export function stepGorgeRig(state: GorgeState): GorgeState {
  const { rig } = state;
  if (rig.mode === 'dock') return state;
  if (rig.mode !== 'haul') {
    const progress = Math.max(0, rig.progress - .009);
    const point = gorgeRigPoint(progress);
    return { ...state, rig: { ...rig, progress, speed: 0, mode: progress ? rig.mode : 'dock' },
      rider: relocate(state.rider, point), record: relocate(state.record, point),
      notice: progress ? state.notice : rig.mode === 'rewind' ? 'The same freight is back at the dock. Check the net and try another release.'
        : 'The empty cradle is at Catch Shelf.' };
  }
  const full = slung(state.rider) && slung(state.record);
  const drive = rig.brake ? .080 : .22 + (state.air === 'crosswind' ? .035 : 0) - (full ? .025 : 0)
    + (1 + Math.sin(state.tick / 49)) * .009;
  const speed = rig.speed + (drive - rig.speed) * .079;
  const progress = Math.min(1, rig.progress + speed / 60);
  if (progress < 1) {
    const point = gorgeRigPoint(progress);
    return { ...state, rig: { ...rig, progress, speed }, rider: relocate(state.rider, point), record: relocate(state.record, point) };
  }
  if (speed > gorgeRigLimit(state)) return { ...state, rig: { ...rig, progress, speed, mode: 'rewind' },
    notice: 'Too fast for the deck. The safety line will return the same load. Try braking at the gold stripe or have Ramin open the net.' };
  return { ...state, rig: { ...rig, progress, speed, mode: 'return', proved: true },
    rider: slung(state.rider) ? { ...at.cargoArrival, owner: null, status: 'received' } : state.rider,
    record: slung(state.record) ? { ...at.dispatch, owner: null, status: 'home' } : state.record,
    notice: 'Cradle received and checked. Fly from the cyan tow rail to sign the handoff at Receiving Deck.' };
}
