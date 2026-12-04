export type GroundPoint = { x: number; z: number };
type BlockKind = 'wall' | 'cliff' | 'pillar';
type Block = GroundPoint & { width: number; depth: number; height: number; kind: BlockKind };
type GroundRect = GroundPoint & Pick<Block, 'width' | 'depth'>;

export const LEVEL = {
  ground: { width: 26, depth: 28 },
  spawn: { x: -4, z: 9 },
  guide: { x: -7, z: 5 },
  pickup: { x: 6, z: 3 },
  socket: { x: 4, z: -5.5 },
  gate: { x: 1, z: -7, width: 4, depth: 1.2 },
  overlook: { x: 1, z: -11 },
  blocks: [
    { x: -7, z: -7, width: 12, depth: 1.2, height: 2.8, kind: 'wall' },
    { x: 8, z: -7, width: 10, depth: 1.2, height: 2.8, kind: 'wall' },
    { x: -10.5, z: -1.9, width: 3, depth: 6.5, height: 2.1, kind: 'cliff' },
    { x: 11.1, z: 1.2, width: 3.2, depth: 8, height: 2.6, kind: 'cliff' },
    { x: -10.5, z: 10.6, width: 2.4, depth: 2.4, height: 1.4, kind: 'cliff' },
    { x: 10.7, z: 10, width: 2.5, depth: 2.5, height: 1.9, kind: 'cliff' },
    { x: -3.8, z: -2.5, width: 1.1, depth: 1.1, height: 2.7, kind: 'pillar' },
    { x: 7.8, z: -1.7, width: 1.15, depth: 1.15, height: 1.8, kind: 'pillar' },
    { x: -4.4, z: -10.8, width: 1.5, depth: 1.5, height: 3.1, kind: 'pillar' },
    { x: 5.7, z: -11, width: 1.5, depth: 1.5, height: 3.1, kind: 'pillar' },
  ] satisfies Block[],
};

export type Prompt = 'guide' | 'pickup' | 'socket' | 'gate';
type QuestAction = { kind: 'pickup' | 'place'; elapsed: number; duration: number };
export type WorldState = {
  player: GroundPoint & { yaw: number; walking: boolean };
  clueSeen: boolean;
  dialogue: boolean;
  cube: 'pedestal' | 'held' | 'socket';
  gateOpen: boolean;
  complete: boolean;
  action: QuestAction | null;
  prompt: Prompt | null;
  notice: 'locked' | 'empty-hands' | null;
};

export type WorldInput = GroundPoint & { interact: boolean };
export const WORLD_STEP = 1 / 60;
export const CONTACT_TIME = 0.45;
const ACTION_DURATION = 0.75;
const SPEED = 4.8;
const PLAYER_RADIUS = 0.42;
const INTERACTION_RANGE = 1.95;

export function createWorld(): WorldState {
  return {
    player: { ...LEVEL.spawn, yaw: Math.PI, walking: false },
    clueSeen: false,
    dialogue: false,
    cube: 'pedestal',
    gateOpen: false,
    complete: false,
    action: null,
    prompt: null,
    notice: null,
  };
}

function distance(a: GroundPoint, b: GroundPoint) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function intersects(point: GroundPoint, rect: GroundRect) {
  const x = Math.max(Math.abs(point.x - rect.x) - rect.width / 2, 0);
  const z = Math.max(Math.abs(point.z - rect.z) - rect.depth / 2, 0);
  return x * x + z * z < PLAYER_RADIUS * PLAYER_RADIUS;
}

function blocked(point: GroundPoint, gateOpen: boolean) {
  return Math.abs(point.x) > LEVEL.ground.width / 2 - PLAYER_RADIUS
    || Math.abs(point.z) > LEVEL.ground.depth / 2 - PLAYER_RADIUS
    || LEVEL.blocks.some((block) => intersects(point, block))
    || (!gateOpen && intersects(point, LEVEL.gate));
}

function move(player: WorldState['player'], input: WorldInput, dt: number, gateOpen: boolean) {
  const magnitude = Math.hypot(input.x, input.z);
  if (magnitude === 0) return { ...player, walking: false };
  const scale = SPEED * dt / Math.max(1, magnitude);
  const nextX = player.x + input.x * scale;
  const x = blocked({ x: nextX, z: player.z }, gateOpen) ? player.x : nextX;
  const nextZ = player.z + input.z * scale;
  const z = blocked({ x, z: nextZ }, gateOpen) ? player.z : nextZ;
  return { x, z, yaw: Math.atan2(input.x, input.z), walking: x !== player.x || z !== player.z };
}

function nearby(world: WorldState): Prompt | null {
  const targets: Prompt[] = ['guide'];
  if (world.cube === 'pedestal') targets.push('pickup');
  if (!world.gateOpen) targets.push('socket', 'gate');
  let closest: Prompt | null = null;
  let bestDistance = INTERACTION_RANGE;
  for (const target of targets) {
    const candidate = distance(world.player, LEVEL[target]);
    if (candidate > bestDistance) continue;
    bestDistance = candidate;
    closest = target;
  }
  return closest;
}

function interact(world: WorldState, target: Prompt | null): WorldState {
  if (!target) return world;
  const point = LEVEL[target];
  const player = { ...world.player, walking: false, yaw: Math.atan2(point.x - world.player.x, point.z - world.player.z) };
  const current = { ...world, player };
  if (target === 'guide') return { ...current, clueSeen: true, dialogue: true, notice: null };
  if (target === 'gate') return { ...current, notice: 'locked' };
  if (target === 'socket' && world.cube !== 'held') return { ...current, notice: 'empty-hands' };
  return {
    ...current,
    notice: null,
    action: { kind: target === 'pickup' ? 'pickup' : 'place', elapsed: 0, duration: ACTION_DURATION },
  };
}

function advanceAction(world: WorldState, action: QuestAction, dt: number): WorldState {
  const elapsed = action.elapsed + dt;
  const atContact = elapsed >= CONTACT_TIME;
  return {
    ...world,
    cube: atContact ? (action.kind === 'pickup' ? 'held' : 'socket') : world.cube,
    gateOpen: world.gateOpen || (atContact && action.kind === 'place'),
    action: elapsed < action.duration ? { ...action, elapsed } : null,
    prompt: null,
  };
}

export function stepWorld(world: WorldState, input: WorldInput, dt = WORLD_STEP): WorldState {
  if (world.complete) return world;
  if (world.dialogue) return input.interact ? { ...world, dialogue: false } : world;
  if (world.action) return advanceAction(world, world.action, dt);

  const player = move(world.player, input, dt, world.gateOpen);
  const complete = world.gateOpen && distance(player, LEVEL.overlook) < 1.25;
  const next = { ...world, player, complete };
  if (complete) return { ...next, player: { ...player, walking: false }, prompt: null, notice: null };
  const prompt = nearby(next);
  const ready = { ...next, prompt, notice: prompt === world.prompt ? world.notice : null };
  return input.interact ? interact(ready, prompt) : ready;
}
