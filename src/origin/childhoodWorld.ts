import { WORLD_STEP, type GroundPoint, type WorldInput } from '../playground/world';
import { yardLayout, yardObstacles } from './set/layout';

const mom = { x: 3.7, z: 2.7 };
const dad = { x: 3.4, z: 7.25 };
const radius = .25;
const speed = 2.25;
const interactionRange = 1.38;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const distance = (a: GroundPoint, b: GroundPoint) => Math.hypot(a.x - b.x, a.z - b.z);

export type ChildhoodAction = 'mom' | 'lantern' | 'gate';
type Lantern = 'bench' | 'held' | 'placed';
export type ChildhoodState = {
  player: GroundPoint & { yaw: number; moving: boolean };
  lantern: Lantern; dialogue: boolean; prompt: ChildhoodAction | null;
};

const labels = { mom: 'Talk to Mom', lantern: 'Pick up lantern', gate: 'Light the lantern' };
export const childhoodLabel = (state: ChildhoodState) => state.dialogue ? 'Close dialogue' : state.prompt ? labels[state.prompt] : 'Interact';

export function createChildhood(completed = false): ChildhoodState {
  const { x, z, yaw } = yardLayout.spawn;
  return { player: { x, z, yaw, moving: false }, lantern: completed ? 'placed' : 'bench', dialogue: false, prompt: null };
}

export const readLantern = (state: ChildhoodState) => state.lantern === 'placed' ? yardLayout.lanternHook : yardLayout.benchLantern;

function blocked(x: number, z: number) {
  return yardObstacles.some(({ minX, maxX, minZ, maxZ }) => Math.hypot(x - clamp(x, minX, maxX), z - clamp(z, minZ, maxZ)) < radius)
    || distance({ x, z }, mom) < .53 || distance({ x, z }, dad) < .52;
}

function move(player: ChildhoodState['player'], input: WorldInput) {
  if (!input.x && !input.z) return player.moving ? { ...player, moving: false } : player;
  const { minX, maxX, minZ, maxZ } = yardLayout.bounds;
  const amount = speed * WORLD_STEP / Math.max(1, Math.hypot(input.x, input.z));
  const nextX = clamp(player.x + input.x * amount, minX, maxX);
  const x = blocked(nextX, player.z) ? player.x : nextX;
  const nextZ = clamp(player.z + input.z * amount, minZ, maxZ);
  const z = blocked(x, nextZ) ? player.z : nextZ;
  return { x, z, moving: x !== player.x || z !== player.z, yaw: Math.atan2(input.x, input.z) };
}

function promptFor(player: GroundPoint, lantern: Lantern): ChildhoodAction | null {
  if (lantern === 'held' && distance(player, yardLayout.gate) <= interactionRange) return 'gate';
  if (lantern === 'bench' && distance(player, yardLayout.benchLantern) <= interactionRange) return 'lantern';
  return distance(player, mom) <= interactionRange ? 'mom' : null;
}

export function stepChildhood(state: ChildhoodState, input: WorldInput): ChildhoodState {
  if (state.lantern === 'placed') return state;
  if (state.dialogue) return input.interact ? { ...state, dialogue: false } : state;
  const player = move(state.player, input);
  const prompt = promptFor(player, state.lantern);
  if (input.interact && prompt === 'mom') return { ...state, player, prompt, dialogue: true };
  if (input.interact && prompt === 'lantern') return { ...state, player, prompt: null, lantern: 'held' };
  if (input.interact && prompt === 'gate') return { ...state, player: { ...player, moving: false }, prompt: null, lantern: 'placed' };
  if (player === state.player && prompt === state.prompt) return state;
  return { ...state, player, prompt };
}
