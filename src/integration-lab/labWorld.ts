import type { GroundPoint, WorldInput } from '../playground/world';

export const stations = [
  { id: 'ens', name: 'Echo Cartographer', service: 'ENS', x: -8, z: -2.2, color: 0x75c5dd },
  { id: 'hedera', name: 'Dustline Quartermaster', service: 'Hedera', x: -4, z: -2.2, color: 0xc7a0df },
  { id: 'uniswap', name: 'Salt Tile Broker', service: 'Uniswap', x: 0, z: -2.2, color: 0xec93ad },
  { id: 'tachi', name: 'Survey Courier', service: 'Tachi', x: 4, z: -2.2, color: 0xf4ba71 },
  { id: 'bloxchain', name: 'Vault Steward', service: 'Bloxchain', x: 8, z: -2.2, color: 0xa3da94 },
] as const;

export type LabStation = (typeof stations)[number];
export type LabStationId = LabStation['id'];

export const waymarks = [
  { id: 'ridge', x: 7.1, z: 3.5, label: 'Ridge seal' },
  { id: 'well', x: 1.65, z: 5.35, label: 'Well seal' },
] as const;

export type WaymarkId = (typeof waymarks)[number]['id'];
export type Target = LabStationId | WaymarkId;
export type CourierRoute = 'sheltered' | 'shortcut' | null;

export const courtWidth = 23;
export const courtDepth = 15;
const stepSpeed = 5.3;
const reach = 1.85;

export type LabState = {
  player: GroundPoint & { yaw: number; walking: boolean };
  nearby: Target | null;
  open: LabStationId | null;
  route: CourierRoute;
  seals: readonly WaymarkId[];
};

export function createLabWorld(): LabState {
  return {
    player: { x: 0, z: 3.75, yaw: Math.PI, walking: false },
    nearby: null, open: null, route: null, seals: [],
  };
}

export function stationFor(id: Target | null) {
  return stations.find((entry) => entry.id === id);
}

export function waymarkFor(id: Target | null) {
  return waymarks.find((entry) => entry.id === id);
}

function nearest(world: LabState, player: GroundPoint) {
  const marks = world.route ? waymarks.filter((mark) => !world.seals.includes(mark.id)) : [];
  let best: Target | null = null;
  let distance = reach;
  for (const target of [...stations, ...marks]) {
    const candidate = Math.hypot(target.x - player.x, target.z - player.z);
    if (candidate >= distance) continue;
    distance = candidate;
    best = target.id;
  }
  return best;
}

export function stepLab(world: LabState, input: WorldInput, dt: number): LabState {
  if (world.open) return input.interact ? { ...world, open: null } : world;
  const axis = Math.hypot(input.x, input.z);
  if (axis === 0 && !world.player.walking && !input.interact) return world;
  const move = stepSpeed * dt / Math.max(1, axis);
  const x = Math.min(courtWidth / 2 - .5, Math.max(-courtWidth / 2 + .5, world.player.x + input.x * move));
  const z = Math.min(courtDepth / 2 - .5, Math.max(-2.65, world.player.z + input.z * move));
  const player = {
    x, z, yaw: axis ? Math.atan2(input.x, input.z) : world.player.yaw,
    walking: x !== world.player.x || z !== world.player.z,
  };
  const nearby = nearest(world, player);
  const station = stationFor(nearby);
  if (station && input.interact) {
    const yaw = Math.atan2(station.x - player.x, station.z - player.z);
    return { ...world, nearby, open: station.id, player: { ...player, yaw, walking: false } };
  }
  const mark = waymarkFor(nearby);
  if (mark && input.interact) return { ...world, nearby: null, player, seals: [...world.seals, mark.id] };
  return { ...world, nearby, player };
}
