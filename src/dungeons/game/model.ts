import type { BossId, GearId } from '../catalog';
import type { MoveId } from '../../combat-motion/combos/sequence';
import type { Ruin } from './layout';

export type Point = { x: number; z: number };
export type Action = 'gear' | 'sword' | 'special' | 'dash';
export type Input = Point & { action?: Action };
export type Move = {
  key: Exclude<Action, 'dash'>;
  label: string;
  clip?: MoveId;
  age: number;
  length: number;
  hits: number[];
  damage: number;
  range: number;
};

export type Mark = Point & { value: number };
export type Sanctum = {
  scale: number;
  seals: Mark[];
  objective: 'waiting' | 'active' | 'done';
  timer: number;
  transition: number;
};
export type Zone = Point & {
  shape: 'circle' | 'lane' | 'wave';
  radius: number;
  inner: number;
  length: number;
  angle: number;
  delay: number;
  duration: number;
  thickness?: number;
  spent?: boolean;
};
export type Pattern = {
  name: string;
  age: number;
  duration: number;
  zones: Zone[];
  from: Point;
  to?: Point;
  polarity?: number;
  travel?: number;
};
export type Spark = Point & { age: number; kind: 'hit' | 'hurt' | 'dodge' | 'seal' | 'heal'; amount?: number };
export type GameState = {
  id: BossId;
  gear: GearId;
  mode: 'trial' | 'arena' | 'won' | 'lost';
  sanctum?: Sanctum;
  time: number;
  player: Point;
  facing: number;
  boss: Point;
  bossFacing: number;
  hp: number;
  bossHp: number;
  charge: number;
  step: number;
  speed: number;
  velocity: Point;
  dash: number;
  cooldown: number;
  direction: Point;
  move?: Move;
  previous?: Move;
  queue: Move['key'][];
  chain: number;
  streak: number;
  combo: number;
  beat: number;
  phaseChange: boolean;
  opening: number;
  pattern?: Pattern;
  wait: number;
  invincible: number;
  hurt: number;
  stagger: number;
  slow: number;
  snared: number;
  recoil: number;
  shake: number;
  resultTime: number;
  marks: Mark[];
  ruins: Ruin[];
  trialTime: number;
  sparks: Spark[];
  toast: string;
  toastTime: number;
};

export const hpMax = 6, bossMax = 144, radius = 6.2;
export const arrival = () => ({
  player: { x: -2.69, z: .7 }, boss: { x: 2.24, z: -.52 },
  facing: 1.81, bossFacing: -1.32,
});
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const unit = (x: number, z: number): Point => {
  const length = Math.hypot(x, z) || 1;
  return { x: x / length, z: z / length };
};

export function displace(p: Point, dir: Point, amount: number, bound = radius) {
  p.x += amount * dir.x;
  p.z += amount * dir.z;
  const length = Math.hypot(p.x, p.z);
  if (length > bound) {
    p.x *= bound / length;
    p.z *= bound / length;
  }
}

export function say(s: GameState, text: string, time = 1.2) {
  s.toast = text;
  s.toastTime = time;
}

export function spark(s: GameState, kind: Spark['kind'], point: Point, amount?: number) {
  s.sparks.push({ kind, x: point.x, z: point.z, age: 0, amount });
}
