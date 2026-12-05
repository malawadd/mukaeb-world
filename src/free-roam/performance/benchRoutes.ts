import { initialCamera } from '../cameraInput';
import type { BasinCamera } from '../sceneTypes';
import { POINTS } from '../sim/layout';
import { PORTER_PATH } from '../sim/lifeLayout';
import { FLIGHT_SPEED } from '../sim/movement';
import { groundHeight } from '../sim/terrain';
import type { RoamInput, RoamSnapshot } from '../sim/types';
import { createRoam, EMPTY_INPUT, ROAM_STEP, stepRoam } from '../sim/world';
import { fieldTraceInput, fieldTraceStart } from './fieldReplay';
import { verticalTraceInput } from './verticalReplay';

export const traceLabels = {
  road: 'Wagon road and orbit', ridge: 'Ridge flight and reversal', dungeon: 'Amber Cistern entry and combat',
  delivery: 'Supply delivery', endurance: 'Three-minute basin circuit', field: 'Finds, tracking and frontier magic',
  vertical: 'Court roofs, canyon bridge and ridge relay',
} as const;
export type Trace = keyof typeof traceLabels;
export type BenchmarkMode = 'comparison' | 'stress sweep' | 'endurance' | 'fieldwork' | 'vertical';

export const traceOrder: Record<BenchmarkMode, readonly Trace[]> = {
  comparison: ['road', 'ridge', 'dungeon', 'delivery', 'field'],
  'stress sweep': ['road', 'ridge'],
  endurance: ['endurance'],
  fieldwork: ['field'],
  vertical: ['vertical'],
};
const seconds: Record<Trace, number> = { road: 8, ridge: 13, dungeon: 10, delivery: 40, endurance: 180, field: 24, vertical: 75 };
export const ticksFor = (trace: Trace) => Math.round(seconds[trace] / ROAM_STEP);

export function traceStart(trace: Trace) {
  if (trace === 'road' || trace === 'ridge') return createRoam(trace);
  const world = createRoam();
  if (trace === 'field') return fieldTraceStart(world);
  if (trace !== 'dungeon' && trace !== 'delivery') return world;
  const x = trace === 'delivery' ? -9 : POINTS.portal.x;
  const z = trace === 'delivery' ? 13.65 : POINTS.portal.z + 1.42;
  return stepRoam({ ...world, player: { ...world.player, x, z, y: groundHeight(x, z) } });
}

function dungeonInput(world: RoamSnapshot): RoamInput {
  if (world.zone === 'basin') return { ...EMPTY_INPUT, interact: true };
  const { player, monsters, breakables } = world;
  const distance = (x: number, z: number) => Math.hypot(x - player.x, z - player.z);
  const nearbyMonster = monsters.find((monster) => monster.health > 0 && distance(monster.x, monster.z) < 3.1);
  const obstacle = breakables.find(({ id, broken }) => !broken && (id === 'entry-pot' || id === 'crumbly-gate'));
  const target = nearbyMonster ?? obstacle ?? monsters.find((monster) => monster.health > 0);
  if (!target) return { ...EMPTY_INPUT, z: -1 };
  const x = target.x - player.x, z = target.z - player.z;
  const facing = Math.cos(Math.atan2(x, z) - player.yaw) > .88;
  if (Math.hypot(x, z) < 1.87 && facing) return { ...EMPTY_INPUT, attack: true };
  return { ...EMPTY_INPUT, x, z, run: Math.hypot(x, z) > 4 };
}

const circuit = [[POINTS.spawn.x, POINTS.spawn.z], [48, 70], [146, 109], [144, -27], [118, -126],
  [6, -153], [-143, -98], [-147, 29], [-76, 150], [71, 142], [138, -4], [-22, -129]] as const;
const circuitLegs = circuit.map(([x, z], index) => {
  const [nextX, nextZ] = circuit[(index + 1) % circuit.length];
  const dx = nextX - x, dz = nextZ - z;
  return { x, z, dx, dz, length: Math.hypot(dx, dz) };
});
const circuitLength = circuitLegs.reduce((total, { length }) => total + length, 0);

function circuitGuide(elapsed: number) {
  let remaining = (elapsed + 1) * FLIGHT_SPEED % circuitLength;
  for (const { x, z, dx, dz, length } of circuitLegs) {
    if (remaining <= length) return { x: x + dx * remaining / length, z: z + dz * remaining / length };
    remaining -= length;
  }
  return POINTS.spawn;
}

export function traceInput(trace: Trace, tick: number, world: RoamSnapshot): RoamInput {
  if (trace === 'field') return fieldTraceInput(world);
  if (trace === 'vertical') return verticalTraceInput(world);
  if (trace === 'road') return { ...EMPTY_INPUT, x: 1 };
  if (trace === 'dungeon') return tick > 28 ? dungeonInput(world) : EMPTY_INPUT;
  if (trace === 'ridge') {
    const phase = tick * ROAM_STEP;
    return { ...EMPTY_INPUT, x: phase > 8 ? -.29 : .32, z: phase > 5 && phase < 8 ? -.96 : .94,
      launch: tick === 0, ascend: phase < 3.1, descend: phase > 8.1 };
  }
  if (trace === 'endurance') {
    const { x, z } = circuitGuide(tick * ROAM_STEP);
    const targetY = 50 + Math.sin(tick / 290) * 8;
    return { ...EMPTY_INPUT, x: x - world.player.x, z: z - world.player.z, launch: tick === 0,
      ascend: world.player.y < targetY - .35, descend: world.player.y > targetY + .35 };
  }
  const elapsed = tick * ROAM_STEP;
  if (elapsed > .9 && elapsed < 2 && world.player.ride === 'foot' && world.prompt?.kind === 'board') {
    return { ...EMPTY_INPUT, interact: true };
  }
  if (world.player.ride === 'passenger' && world.vehicles.shuttle.stop === 1) {
    return { ...EMPTY_INPUT, interact: true };
  }
  if (world.player.ride === 'foot' && elapsed > 21 && world.player.x > 29) {
    const point = PORTER_PATH[Math.min(3, Math.max(1, Math.floor((elapsed - 21) / 2) + 1))];
    const x = point.x - world.player.x, z = point.z - world.player.z;
    if (Math.hypot(x, z) > 1.7) return { ...EMPTY_INPUT, x, z };
  }
  return EMPTY_INPUT;
}

export function traceCamera(trace: Trace, tick: number): BasinCamera {
  const time = tick * ROAM_STEP;
  if (trace === 'road') return { ...initialCamera, yaw: time / seconds.road * Math.PI * 2, zoom: 1.12 };
  if (trace === 'ridge') return { ...initialCamera, yaw: time * .88, pitch: .45 + Math.cos(time * .7) * .2, zoom: 1.07 };
  if (trace === 'dungeon') return { ...initialCamera, yaw: time < 1 ? 0 : Math.sin(time * .76) * .8, zoom: .88 };
  if (trace === 'vertical') return { ...initialCamera, yaw: time * .43, pitch: .59 + Math.sin(time * .58) * .27, zoom: 1.14 };
  return { ...initialCamera, yaw: time * (trace === 'delivery' ? .26 : .41), pitch: .54 + Math.sin(time * .47) * .21, zoom: 1.03 };
}
