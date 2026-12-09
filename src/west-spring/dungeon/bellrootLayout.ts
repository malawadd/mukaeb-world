import type { Point, Position } from '../../free-roam/sim/types';

export type BellrootRoute = 'upper' | 'lower';
export type BellrootPose = 0 | 1 | 2;
export type BellrootPhase = 'rig' | 'windup' | 'locked' | 'stomp' | 'brake' | 'recover' | 'clear';
export type BellrootWinch = 'slack' | 'wind' | 'hold';
export type BellrootOptions = {
  water: 'nursery' | 'garden';
  kiln: 'basins' | 'stoves';
  span: 'high' | 'brace';
  stock: 'living' | 'dry';
  dry: boolean;
};
export type BellrootActor = Position & {
  id: string; yaw?: number; interact: boolean; attack: boolean; cast?: boolean; run: boolean;
};
export type BellrootHelper = Position & { id: string; job: 'winch' | 'anchor'; yaw: number };
export type BellrootThreat = {
  from: Point; to: Point; width: number; route: BellrootRoute | null; shelter: { at: Point; radius: number } | null;
};
export type BellrootRecord = {
  pose: BellrootPose;
  route: BellrootRoute;
  water: BellrootOptions['water'] | null;
  kiln: BellrootOptions['kiln'] | null;
  spareBrace: boolean;
  finalTension: number;
};
export type BellrootState = {
  options: BellrootOptions;
  pose: BellrootPose;
  seated: number;
  phase: BellrootPhase;
  tick: number;
  phaseStarted: number;
  until: number;
  route: BellrootRoute | null;
  tie: { carrier: string | null; route: BellrootRoute | null; fray: number };
  tension: number;
  winch: BellrootWinch;
  balancedTicks: number;
  threat: BellrootThreat | null;
  hits: readonly string[];
  struck: readonly string[];
  helpers: readonly BellrootHelper[];
  crewOrdered: boolean;
  waterUsed: boolean;
  brakeToolUsed: boolean;
  braceUsed: boolean;
  waterPose: BellrootPose | null;
  brakeToolPose: BellrootPose | null;
  bracePose: BellrootPose | null;
  records: readonly BellrootRecord[];
  notice: string;
};

export const bellrootLayout = {
  center: { x: 0, z: -1.5 }, spawn: { x: 0, z: 13 }, rack: { x: 0, z: 10 },
  winch: { x: -10.8, z: 7.1 }, toolBench: { x: 4.1, z: 9.8 }, clip: { x: 0, z: 7 },
} as const;

type RoutePlan = { footing: Point; brake: Point };
type PosePlan = Record<BellrootRoute, RoutePlan> & { title: string; windup: number; lock: number; brake: number; width: number };

export const bellrootPoses: readonly PosePlan[] = [
  { title: 'Wide stance', windup: 85, lock: 54, brake: 294, width: 1.5,
    upper: { footing: { x: -8, z: 4 }, brake: { x: -3.7, z: 2.75 } },
    lower: { footing: { x: 8, z: 4 }, brake: { x: 3.7, z: 2.75 } } },
  { title: 'Raised heel', windup: 80, lock: 58, brake: 256, width: 1.75,
    upper: { footing: { x: -9, z: -3.4 }, brake: { x: -4.5, z: -1.4 } },
    lower: { footing: { x: 9, z: 0 }, brake: { x: 4.5, z: -.6 } } },
  { title: 'Turning drum', windup: 93, lock: 63, brake: 330, width: 2.25,
    upper: { footing: { x: 8, z: -6 }, brake: { x: 3.8, z: -4.7 } },
    lower: { footing: { x: -8, z: -6 }, brake: { x: -3.8, z: -4.7 } } },
];

export const bellrootRoutes: readonly BellrootRoute[] = ['upper', 'lower'];
export const bellrootDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const bellrootNear = (actor: Position, at: Point, reach = 2) => Math.abs(actor.y) < 1.4 && bellrootDistance(actor, at) <= reach;
export const bellrootClamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export function bellrootTensionBand(state: Pick<BellrootState, 'pose' | 'phase'>) {
  if (state.pose === 0) return { low: 45, high: 68 };
  if (state.pose === 1) return { low: 51, high: 66 };
  return state.phase === 'brake' ? { low: 45, high: 61 } : { low: 64, high: 79 };
}

export function bellrootInBand(state: BellrootState) {
  const band = bellrootTensionBand(state);
  return state.tension >= band.low && state.tension <= band.high;
}

export function bellrootWaterRoute(options: BellrootOptions): BellrootRoute { return options.water === 'nursery' ? 'lower' : 'upper'; }
export function bellrootKilnRoute(options: BellrootOptions): BellrootRoute { return options.kiln === 'basins' ? 'lower' : 'upper'; }

export function bellrootWaterActive(state: BellrootState) {
  return state.waterPose === state.pose && bellrootWaterRoute(state.options) === state.route;
}

export function bellrootKilnActive(state: BellrootState) {
  return state.brakeToolPose === state.pose && bellrootKilnRoute(state.options) === state.route;
}
