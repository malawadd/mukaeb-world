import type { Point } from '../../free-roam/sim/types';
import { bellrootClamp, bellrootDistance, bellrootKilnRoute, bellrootLayout, bellrootNear, bellrootPoses,
  bellrootRoutes, bellrootTensionBand, bellrootWaterRoute, type BellrootActor, type BellrootHelper, type BellrootRoute,
  type BellrootState, type BellrootWinch } from './bellrootLayout';

const nextWinch: Readonly<Record<BellrootWinch, BellrootWinch>> = { slack: 'wind', wind: 'hold', hold: 'slack' };
export const bellrootWinchNames: Readonly<Record<BellrootWinch, string>> = { slack: 'slacken', wind: 'pull', hold: 'hold' };

export function bellrootFootingAt(state: BellrootState, actor: BellrootActor): BellrootRoute | undefined {
  return bellrootRoutes.find(route => bellrootNear(actor, bellrootPoses[state.pose][route].footing, 2.2));
}

export function bellrootSpareAvailable(state: BellrootState) {
  return state.options.span === 'brace' && !state.braceUsed;
}

export function bellrootTieBraced(state: BellrootState, actors: readonly BellrootActor[]) {
  if (!state.route) return false;
  const at = bellrootPoses[state.pose][state.route].footing;
  const helper = state.helpers.find(helper => helper.job === 'anchor');
  const naturalBrace = state.options.stock !== 'dry' ? state.route === 'upper' : state.route === 'lower' && state.pose === 1;
  return state.bracePose === state.pose || naturalBrace || actors.some(actor => bellrootNear(actor, at, 2.15)) ||
    (actors.length === 1 && state.crewOrdered && !!helper && bellrootNear(helper, at, 1.6));
}

function paceHelper(helper: BellrootHelper, target: Point): BellrootHelper {
  const dx = target.x - helper.x, dz = target.z - helper.z;
  const length = Math.hypot(dx, dz);
  if (length < .015) return helper;
  const stride = Math.min(length, .155) / length;
  return { ...helper, x: helper.x + dx * stride, z: helper.z + dz * stride, yaw: Math.atan2(dx, dz) };
}

function approachCleat(helper: BellrootHelper, footing: Point) {
  const aisle = 8.37;
  if (Math.abs(helper.x - footing.x) <= .24) return { ...footing, z: footing.z + .92 };
  if (helper.z < aisle - .23) return { x: helper.x, z: aisle };
  return { x: footing.x, z: aisle };
}

function moveHelpers(state: BellrootState, solo: boolean) {
  if (!solo) return state;
  const footing = state.route && bellrootPoses[state.pose][state.route].footing;
  const helpers = state.helpers.map(helper => {
    if (state.crewOrdered && helper.job === 'winch') return paceHelper(helper, { ...bellrootLayout.winch, z: bellrootLayout.winch.z + 1.02 });
    if (state.crewOrdered && footing) return paceHelper(helper, approachCleat(helper, footing));
    return paceHelper(helper, { x: helper.job === 'winch' ? -2.7 : 2.55, z: 11.0 });
  });
  return { ...state, helpers };
}

function readyWater(state: BellrootState) {
  if (state.waterUsed) return state;
  const route = bellrootWaterRoute(state.options);
  if (state.route && state.route !== route) return { ...state, notice: `The water rig fits the ${route} footing.` };
  return { ...state, waterUsed: true, waterPose: state.pose,
    notice: state.options.water === 'nursery' ? 'Reed curtain rigged. Its marked lee will catch the silt.'
      : 'Garden feeder connected. Stay by the raised jack during the sweep.' };
}

function readyBrakeTool(state: BellrootState) {
  const route = bellrootKilnRoute(state.options);
  if (state.route && state.route !== route) return { ...state, notice: `The kiln rig fits the ${route} brake.` };
  return { ...state, brakeToolUsed: true, brakeToolPose: state.pose,
    notice: state.options.kiln === 'basins' ? 'Glazed sleeve fitted. The lower slot stays open longer under wash.'
      : 'Heat clamp fitted. The upper slot stays clear longer as its resin softens.' };
}

function useFooting(state: BellrootState, actor: BellrootActor, route: BellrootRoute) {
  if (state.route === route) {
    if (state.tension > 12) return { ...state, notice: 'Slack the winch first if you want to move this tie.' };
    return { ...state, route: null, tie: { ...state.tie, carrier: actor.id, route: null },
      notice: `Tie free of the ${route} cleat. Take it to either footing.` };
  }
  if (state.tie.carrier !== actor.id || state.route) return state;
  return { ...state, route, tie: { ...state.tie, carrier: null, route },
    notice: `Tie set on the ${route} cleat. Pull the winch into the marked band.` };
}

function workStation(state: BellrootState, actor: BellrootActor, solo: boolean) {
  if (bellrootNear(actor, bellrootLayout.toolBench, 2.05)) {
    if (state.phase === 'rig' && actor.cast && !state.brakeToolUsed) return readyBrakeTool(state);
    if (state.phase === 'rig' && actor.interact) return readyWater(state);
  }
  const footing = bellrootFootingAt(state, actor);
  if (actor.cast && state.phase === 'rig' && footing && footing === state.route && bellrootSpareAvailable(state)) {
    return { ...state, braceUsed: true, bracePose: state.pose, notice: 'Spare brace seated. The footing can hold without a runner.' };
  }
  if (actor.cast && solo) {
    const crewOrdered = !state.crewOrdered;
    return { ...state, crewOrdered, notice: crewOrdered ? 'Bashir is moving to the winch. Luma will brace the chosen footing.'
      : 'Crew recalled. The winch and tie can be worked by hand.' };
  }
  if (!actor.interact) return state;
  if (state.phase === 'recover' && bellrootNear(actor, bellrootLayout.clip, 2.35)) {
    return { ...state, phase: 'rig' as const, phaseStarted: state.tick, until: 0, tension: 0, winch: 'slack' as const,
      tie: { carrier: actor.id, route: null, fray: 0 }, notice: 'Clip salvaged. Carry the repaired tie to a footing.' };
  }
  if (bellrootNear(actor, bellrootLayout.winch, 2.2) && state.route) {
    if (solo && state.crewOrdered) return { ...state, notice: 'Bashir has the winch. Use K here to recall the crew and take over.' };
    const winch = nextWinch[state.winch];
    return { ...state, winch, notice: `Winch set to ${bellrootWinchNames[winch]}.` };
  }
  if (state.phase !== 'rig') return state;
  if (footing) return useFooting(state, actor, footing);
  if (bellrootNear(actor, bellrootLayout.rack, 2.2) && !state.tie.carrier && !state.route) {
    return { ...state, tie: { carrier: actor.id, route: null, fray: 0 }, notice: 'Marked tie in hand. Carry it to either footing.' };
  }
  return state;
}

function tensionAt(state: BellrootState, actors: readonly BellrootActor[]) {
  if (!state.route) return state;
  const helper = state.helpers.find(helper => helper.job === 'winch');
  const auto = actors.length === 1 && state.crewOrdered && !!helper && bellrootNear(helper, bellrootLayout.winch, 1.93);
  const operating = auto || actors.some(actor => bellrootNear(actor, bellrootLayout.winch, 2.2));
  const braced = bellrootTieBraced(state, actors);
  let winch = state.winch;
  if (auto) {
    const band = bellrootTensionBand(state), center = (band.low + band.high) * .5;
    winch = state.tension < center - 2.4 ? 'wind' : state.tension > center + 2.4 ? 'slack' : 'hold';
  }
  const signedPull = !operating ? -.27 : winch === 'wind' ? braced ? .66 : .45 : winch === 'slack' ? -.69 : braced ? 0 : -.19;
  const tension = bellrootClamp(state.tension + signedPull, 0, 100);
  const fray = bellrootClamp(state.tie.fray + (tension > 86 ? 1.6 : tension > 54 && !braced ? .13 : -.22), 0, 100);
  return { ...state, winch, tension, tie: { ...state.tie, fray } };
}

function stationKey(state: BellrootState, actor: BellrootActor) {
  if (bellrootNear(actor, bellrootLayout.toolBench, 2.05)) return 'tools';
  if (bellrootNear(actor, bellrootLayout.winch, 2.2)) return 'winch';
  if (state.phase === 'recover' && bellrootNear(actor, bellrootLayout.clip, 2.35)) return 'clip';
  if (bellrootNear(actor, bellrootLayout.rack, 2.2)) return 'rack';
  return bellrootFootingAt(state, actor) ?? actor.id;
}

export function workBellroot(previous: BellrootState, actors: readonly BellrootActor[]) {
  const solo = actors.length === 1;
  let state = !solo && previous.crewOrdered ? { ...previous, crewOrdered: false } : previous;
  const touched = new Set<string>();
  for (const actor of actors) {
    if (!actor.interact && !actor.cast) continue;
    const station = stationKey(state, actor);
    if (touched.has(station)) continue;
    touched.add(station);
    state = workStation(state, actor, solo);
  }
  return tensionAt(moveHelpers(state, solo), actors);
}

export function bellrootFaces(actor: BellrootActor, point: Point) {
  if (actor.yaw === undefined || bellrootDistance(actor, point) < .52) return true;
  const angle = Math.atan2(point.x - actor.x, point.z - actor.z) - actor.yaw;
  return Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) < 1.33;
}
