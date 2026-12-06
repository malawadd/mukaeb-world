import { clearSpellSegment } from '../../free-roam/sim/spells/geometry';
import type { Position } from '../../free-roam/sim/types';
import type { TutorialActor, TutorialState, TutorialTargetId } from './types';

function point(x: number, z: number, yaw = 0) {
  return { x, y: 0, z, yaw };
}

const house = {
  minX: -5, maxX: 10, minZ: -10, maxZ: 1.7, height: 5.9, thickness: .44,
  door: { minX: .65, maxX: 4.15, z: 1.7, height: 3.7 },
  porch: { minX: -5.2, maxX: 10.2, minZ: 1.5, maxZ: 3.8 },
};

export type TutorialObstacle = {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
};

function obstacle(id: string, minX: number, maxX: number, minZ: number, maxZ: number, height: number): TutorialObstacle {
  return { id, minX, maxX, minZ, maxZ, height };
}

const gate = { x: 0, y: 0, z: 19.8, minX: -2, maxX: 2 };
const magicMother = point(-9.9, 8.2, 1.9);
const doorZ = house.door.z + .10;
const doorJambs = [{ id: 'west', x: house.door.minX - .23 }, { id: 'east', x: house.door.maxX + .23 }];
const gatePosts = [{ id: 'west', x: gate.minX - .33 }, { id: 'east', x: gate.maxX + .33 }];
const walls = [
  obstacle('house-back', house.minX, house.maxX, house.minZ, house.minZ + house.thickness, house.height),
  obstacle('house-west', house.minX, house.minX + house.thickness, house.minZ, house.maxZ, house.height),
  obstacle('house-east', house.maxX - house.thickness, house.maxX, house.minZ, house.maxZ, house.height),
  obstacle('house-front-west', house.minX, house.door.minX, house.maxZ - house.thickness, house.maxZ, house.height),
  obstacle('house-front-east', house.door.maxX, house.maxX, house.maxZ - house.thickness, house.maxZ, house.height),
  ...doorJambs.map(({ id, x }) => obstacle(`entry-jamb-${id}`, x - .215, x + .215,
    doorZ - .345, doorZ + .345, house.door.height + .05)),
  obstacle('courtyard-west', -13.05, -12.65, 4.5, 19.8, 1.65),
  obstacle('courtyard-east', 14.85, 15.25, 4.5, 19.8, 1.65),
  obstacle('courtyard-far-west', -13.05, gate.minX, gate.z - .2, gate.z + .2, 1.65),
  obstacle('courtyard-far-east', gate.maxX, 15.25, gate.z - .2, gate.z + .2, 1.65),
  ...gatePosts.flatMap(({ id, x }) => [
    obstacle(`gate-footing-${id}`, x - .385, x + .385, gate.z - .35, gate.z + .35, .61),
    obstacle(`gate-post-${id}`, x - .33, x + .33, gate.z - .305, gate.z + .305, 3.08),
  ]),
];

const furnishings = [
  obstacle('home-table', -2.95, -.25, -5.15, -3.53, 1.12),
  obstacle('home-bed', 5.85, 8.95, -8.6, -5.5, 1.19),
  obstacle('home-shelf', 5.99, 9.58, -4.0, -2.9, 1.45),
  obstacle('well', -1.35, 1.35, 8.15, 10.65, 1.15),
  obstacle('west-planter', -12.15, -10.25, 11.9, 12.96, .82),
  obstacle('clay-cover', -7.5, -6.5, 14.74, 15.76, .75),
  obstacle('forge', 11.7, 13.7, 8.6, 10.6, 1.35),
];

export const tutorialLayout = {
  bounds: { minX: -14.5, maxX: 16.5, minZ: -12, maxZ: 31.5 },
  spawn: point(2.4, 1.7),
  house,
  gate,
  obstacles: [...walls, ...furnishings],
  father: point(3.65, 8.6, 3.36),
  mother: magicMother,
  strikeStart: point(7, 11.9),
  sparStart: point(8.5, 15.5, Math.PI / 2),
  sparFather: point(10.10, 15.5, -Math.PI / 2),
  magicStart: point(-8, 5.7),
  magicMother,
  lanternStart: point(-5.1, 5.7, -Math.PI / 2),
  lobStart: point(-10.75, 15.25, Math.PI / 2),
  practiceRunnerX: -6.1,
  targets: {
    dummy: point(7, 13.8),
    receiver: point(-8, 10.1),
    runner: point(-8, 10.1),
    rest: point(-5, 8.5),
    lantern: point(-12, 5.7),
    lob: point(-3.15, 15.25),
  } satisfies Record<TutorialTargetId, Position>,
};

type GroundPoint = Pick<Position, 'x' | 'z'>;

export function isInsideTutorialHouse(point: GroundPoint) {
  return point.x > house.minX + .20 && point.x < house.maxX - .20
    && point.z > house.minZ + .20 && point.z < house.maxZ - .30;
}

const playerRadius = .36;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
export const distance = (a: GroundPoint, b: GroundPoint) => Math.hypot(a.x - b.x, a.z - b.z);
export const direction = (from: GroundPoint, to: GroundPoint) => Math.atan2(to.x - from.x, to.z - from.z);

export function inFront(origin: GroundPoint & { yaw: number }, target: GroundPoint, angle: number) {
  return Math.cos(direction(origin, target) - origin.yaw) >= Math.cos(angle);
}

function inObstacles(x: number, z: number, radius: number, y = 0) {
  return tutorialLayout.obstacles.some(({ minX, maxX, minZ, maxZ, height }) =>
    y <= height && Math.hypot(x - clamp(x, minX, maxX), z - clamp(z, minZ, maxZ)) <= radius);
}

export function clearYardSight(from: Position, to: Position) {
  return clearSpellSegment(from, to, ({ x, z }) => inObstacles(x, z, .03));
}

export function blocksSpell({ x, y, z }: Position) {
  return y <= .055 || inObstacles(x, z, .10, y);
}

export function moveActor(state: TutorialState, id: 'player' | 'father', xStep: number, zStep: number): TutorialActor {
  const actor = state[id];
  const other = state[id === 'player' ? 'father' : 'player'];
  const { minX, maxX, minZ, maxZ } = tutorialLayout.bounds;
  function blocked(x: number, z: number) {
    const point = { x, z };
    return inObstacles(x, z, playerRadius) || distance(point, other) < 1.05 || distance(point, state.mother) < .91
      || (state.targets.dummy.active && distance(point, state.targets.dummy) < .56);
  }
  const nextX = clamp(actor.x + xStep, minX + playerRadius, maxX - playerRadius);
  const x = blocked(nextX, actor.z) ? actor.x : nextX;
  const nextZ = clamp(actor.z + zStep, minZ, maxZ - playerRadius);
  const z = blocked(x, nextZ) ? actor.z : nextZ;
  return { ...actor, x, z, moving: x !== actor.x || z !== actor.z };
}
