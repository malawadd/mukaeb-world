import { originShotAt, type OriginShot } from './shots';

type Point = readonly [number, number, number];
type CameraPose = { eye: Point; target: Point; fov: number };
type Key = CameraPose & { time: number };
type Framing = { minHorizontal: number; keys: readonly [Key, ...Key[]]; still?: CameraPose };

const framing: Record<OriginShot['id'], Framing> = {
  arrival: {
    minHorizontal: 37,
    keys: [
      { time: 0, eye: [-2.75, 2.72, 5.65], target: [-1.29, 1.23, -1.94], fov: 37 },
      { time: 7, eye: [-2.00, 2.24, 3.16], target: [-1.00, 1.25, -1.73], fov: 36 },
    ],
  },
  'first-breath': {
    minHorizontal: 30,
    still: { eye: [-1.92, 1.96, 1.45], target: [-.98, 1.44, -1.40], fov: 38 },
    keys: [
      { time: 7, eye: [-2.12, 2.02, 1.38], target: [-1.08, 1.44, -1.51], fov: 38 },
      { time: 15, eye: [-2.02, 1.96, 1.22], target: [-1.05, 1.44, -1.50], fov: 37 },
      { time: 19, eye: [-1.85, 1.94, 1.62], target: [-.95, 1.41, -1.30], fov: 38 },
    ],
  },
  cradle: {
    minHorizontal: 34,
    keys: [
      { time: 19, eye: [-2.24, 2.28, 2.62], target: [-.81, 1.37, -1.10], fov: 36 },
      { time: 31, eye: [-2.12, 2.07, 2.45], target: [-.83, 1.39, -1.11], fov: 34 },
    ],
  },
  doorway: {
    minHorizontal: 39,
    still: { eye: [-2.8, 2.48, .10], target: [1.10, 1.26, .63], fov: 51 },
    keys: [
      { time: 31, eye: [-1.71, 1.99, -.20], target: [2.39, 1.22, 1.69], fov: 35 },
      { time: 32.55, eye: [-1.75, 1.99, -.20], target: [2.37, 1.26, 1.03], fov: 35 },
      { time: 35.25, eye: [-1.83, 1.99, -.12], target: [2.35, 1.28, .94], fov: 36 },
      { time: 36.75, eye: [-1.95, 2.02, .08], target: [1.36, 1.27, -.07], fov: 37 },
      { time: 38.65, eye: [-2.12, 2.04, .35], target: [.55, 1.24, -.58], fov: 40 },
      { time: 43, eye: [-2.25, 2.06, .61], target: [.21, 1.26, -.70], fov: 42 },
    ],
  },
  embrace: {
    minHorizontal: 40,
    keys: [
      { time: 43, eye: [-1.48, 2.31, 3.58], target: [-.22, 1.33, -1.10], fov: 38 },
      { time: 55, eye: [-1.71, 2.19, 3.18], target: [-.25, 1.39, -1.13], fov: 37 },
    ],
  },
  childhood: {
    minHorizontal: 31,
    keys: [
      { time: 55, eye: [2.36, 1.94, 4.17], target: [2.39, 1.21, 1.63], fov: 36 },
      { time: 60, eye: [2.32, 2.02, 5.12], target: [2.38, 1.02, 1.90], fov: 41 },
    ],
  },
};

function mix(from: number, to: number, amount: number) { return from + (to - from) * amount; }

function mixPoint(from: Point, to: Point, amount: number): Point {
  return [mix(from[0], to[0], amount), mix(from[1], to[1], amount), mix(from[2], to[2], amount)];
}

function cameraPose(keys: Framing['keys'], seconds: number): CameraPose {
  const next = keys.findIndex(({ time }) => time > seconds);
  if (next <= 0) return next === 0 ? keys[0] : keys[keys.length - 1];
  const from = keys[next - 1], to = keys[next];
  const t = (seconds - from.time) / (to.time - from.time);
  const ease = t * t * (3 - 2 * t);
  return { eye: mixPoint(from.eye, to.eye, ease), target: mixPoint(from.target, to.target, ease), fov: mix(from.fov, to.fov, ease) };
}

export function originCamera(seconds: number, aspect: number, reduced: boolean, grewUp = false): CameraPose {
  const shot = originShotAt(seconds);
  const { minHorizontal, keys, still } = framing[shot.id];
  const pose = reduced ? still ?? cameraPose(keys, (shot.start + shot.end) * .5) : cameraPose(keys, seconds);
  const width = Number.isFinite(aspect) ? Math.max(.36, aspect) : 1;
  const safeVertical = Math.atan(Math.tan(minHorizontal * Math.PI / 360) / width) * 360 / Math.PI;
  if (grewUp && shot.id === 'childhood') {
    return { eye: [2.0, 2.2, pose.eye[2] + .9], target: [2.43, 1.26, 1.75], fov: Math.max(39, safeVertical) };
  }
  return { eye: pose.eye, target: pose.target, fov: Math.max(pose.fov, safeVertical) };
}
