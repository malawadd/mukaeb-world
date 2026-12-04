import { Euler, Vector3 } from 'three';
import { effectArt, type Point } from './effectArt';
import { CAMERA_ELEVATION, CAMERA_WORLD_HEIGHT, CELL, directionYaw, PIVOT } from './framing';
import { sampleClip, type Clip, type EffectId, type Vec3 } from './model';

const scale = CELL / CAMERA_WORLD_HEIGHT;
const elevationCos = Math.cos(CAMERA_ELEVATION);
const elevationSin = Math.sin(CAMERA_ELEVATION);

function projector(yaw: number) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  return (x: number, y: number, z: number): Point => [
    PIVOT.x + (x * cos + z * sin) * scale,
    PIVOT.y - (y * elevationCos - (z * cos - x * sin) * elevationSin) * scale,
  ];
}

export function effectWindow(clip: Clip) {
  const frame = (name: string) => clip.cues.find((cue) => cue.name === name)?.frame;
  return { start: frame('effect-start') ?? frame('release') ?? 0, end: frame('effect-end') ?? clip.frames };
}

export function drawClipEffect(ctx: CanvasRenderingContext2D, clip: Clip, effect: EffectId | undefined, frame: number, direction: number) {
  ctx.clearRect(0, 0, CELL, CELL);
  if (!effect || !clip.effects.includes(effect)) return;
  const { start, end } = effectWindow(clip);
  if (frame < start || frame > end) return;
  const t = (frame - start) / Math.max(1, end - start);
  const singleHand = effect === 'fire-bolt' || effect === 'frost-shard' || effect === 'lobbed-orb';
  const pose = sampleClip(clip, singleHand || effect === 'lightning-release' ? start : frame);
  const project = projector(directionYaw(direction) + pose.turn);
  const [rx, ry, rz] = pose.rightHand.position;
  const [lx, ly, lz] = pose.leftHand.position;
  const right: Vec3 = [1.15 + rx, .98 + ry, .4 + rz];
  const left: Vec3 = [-1.15 + lx, .98 + ly, .4 + lz];
  const palms = project((right[0] + left[0]) / 2, (right[1] + left[1]) / 2, (right[2] + left[2]) / 2);
  const blade = new Vector3(0, 1.48, 0).applyEuler(new Euler(...pose.rightHand.rotation));
  const [bodyX, bodyY, bodyZ] = pose.body.position;
  ctx.save();
  ctx.globalAlpha = clip.playback === 'loop' ? 1 : Math.max(.08, Math.min(1, (1 - t) * 3.1));
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  effectArt[effect]({
    ctx, t, palms, reverse: clip.id === 'cast-blink-in',
    origin: project(...right),
    aim: project(singleHand ? right[0] * .64 : 0, singleHand ? right[1] + .18 : (right[1] + left[1]) / 2, 3.13),
    floor: project(0, .04, effect === 'earth-burst' || effect === 'summon-ring' ? 1.03 : 0),
    chest: project(bodyX, 1.62 + bodyY, bodyZ + .37),
    swordTip: project(right[0] + blade.x, right[1] + blade.y, right[2] + blade.z),
  });
  ctx.restore();
}
