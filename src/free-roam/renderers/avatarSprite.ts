import { CanvasSource, Sprite, Texture } from 'pixi.js';
import { appearanceKey, type MukaebAppearance } from '../../character/appearance';
import type { GearId } from '../../dungeons/catalog';
import { getClip } from '../../character/animations/catalog';
import type { Clip } from '../../character/animations/model';
import { cameraYaw, overheadElevation } from '../../playground/renderers/actors';
import { project } from '../../playground/renderers/projection';
import type { RoamFrame } from '../sceneTypes';
import { getSpell } from '../sim/spells/catalog';
import type { RoamSnapshot } from '../sim/types';
import { avatarCell, avatarDirections, avatarDirectionStep, avatarTargetY, avatarWorldSpan, framesFor, makeAvatarBaker } from './avatarBake';
import { avatarPlayback, avatarScale } from './avatarPose';
import { avatarFacing } from './conversation';

const maxBakedFrames = 180;
const maxBoundFrames = 64;
const bakedFrames = new Map<string, HTMLCanvasElement>();
const anchor = .5 + avatarTargetY * Math.cos(overheadElevation) / avatarWorldSpan;
type FrameRequest = { clip: Clip; at: number; direction: number };
type Playback = { clip: Clip; at: number };

function touchEntry<T>(cache: Map<string, T>, key: string, value: T) {
  cache.delete(key);
  cache.set(key, value);
  return value;
}

function facing(yaw: number) {
  const turn = Math.round((yaw - cameraYaw) / avatarDirectionStep);
  return (turn % avatarDirections + avatarDirections) % avatarDirections;
}

function afterFrame(frames: readonly number[], at: number) {
  const index = frames.findIndex((sample) => sample > at);
  return index < 0 ? frames.length : index;
}

function idleTask(run: (budget: number) => void) {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback((deadline) => run(deadline.timeRemaining()));
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(() => run(8), 34);
  return () => window.clearTimeout(handle);
}

function warmPlan(world: RoamSnapshot, clip: Clip, frames: readonly number[], next: number, direction: number) {
  const selected = getSpell(world.magic.selected);
  const spell = getClip(selected.clip)!;
  const cue = spell.cues.find(({ name }) => name === 'release' || name === 'effect-start')?.frame ?? 0;
  const warm = (clip: Clip, at: number): FrameRequest => ({ clip, at, direction });
  const requests = frames.slice(next, next + 2).map((at) => warm(clip, at));
  if (clip.playback === 'loop' && next >= frames.length - 1) requests.push(warm(clip, frames[0]));
  requests.push(warm(spell, cue), warm(spell, 0));
  if (selected.id === 'ridge-lightning') {
    const charge = getClip('cast-charge')!;
    requests.push(warm(charge, 0), warm(charge, 20));
  }
  return requests;
}

export function makeAvatarSprite(appearance: MukaebAppearance, gear: GearId = 'bare') {
  const skin = appearanceKey(appearance) + ':' + gear;
  const boundFrames = new Map<string, Texture>();
  const sprite = new Sprite({
    texture: Texture.EMPTY, anchor: { x: .5, y: anchor }, scale: avatarWorldSpan / avatarCell * avatarScale,
  });
  let baker: ReturnType<typeof makeAvatarBaker> | undefined;
  let pending: (() => void) | undefined;
  let requests: FrameRequest[] = [];
  let disposed = false;

  function frameKey({ clip, at, direction }: FrameRequest) { return `${skin}:${clip.id}:${at}:${direction}`; }

  function getFrame(key: string, { clip, at, direction }: FrameRequest) {
    const cached = bakedFrames.get(key);
    if (cached) return touchEntry(bakedFrames, key, cached);
    if (baker?.lost) {
      baker.destroy();
      baker = undefined;
    }
    baker ??= makeAvatarBaker(appearance, gear);
    const canvas = baker.bake(clip, at, direction);
    bakedFrames.set(key, canvas);
    if (bakedFrames.size > maxBakedFrames) bakedFrames.delete(bakedFrames.keys().next().value!);
    return canvas;
  }

  function getTexture(request: FrameRequest) {
    const key = frameKey(request);
    const cached = boundFrames.get(key);
    if (cached) return touchEntry(boundFrames, key, cached);
    const texture = new Texture({ source: new CanvasSource({ resource: getFrame(key, request), scaleMode: 'linear' }) });
    boundFrames.set(key, texture);
    if (boundFrames.size > maxBoundFrames) {
      const [oldest, retired] = boundFrames.entries().next().value!;
      boundFrames.delete(oldest);
      retired.destroy(true);
    }
    return texture;
  }

  function enqueueWarm(next: FrameRequest[]) {
    requests = next;
    if (pending || next.every((request) => bakedFrames.has(frameKey(request)))) return;
    pending = idleTask((budget) => {
      pending = undefined;
      if (disposed || document.hidden || budget < 6) return;
      const request = requests.find((candidate) => !bakedFrames.has(frameKey(candidate)));
      if (!request) return;
      try { getFrame(frameKey(request), request); }
      catch { baker?.destroy(); baker = undefined; }
    });
  }

  function show({ x, y, z }: { x: number; y: number; z: number }, yaw: number, { clip, at }: Playback) {
    const direction = facing(yaw);
    const frames = framesFor(clip);
    const next = afterFrame(frames, at);
    sprite.texture = getTexture({ clip, at: frames[Math.max(0, next - 1)], direction });
    sprite.position.copyFrom(project(x, y, z));
    return { clip, direction, frames, next };
  }

  return {
    sprite,
    get residentTextures() { return boundFrames.size; },
    apply(world: RoamSnapshot, frame: RoamFrame) {
      const { clip, direction, frames, next } = show(world.player, avatarFacing(world), avatarPlayback(world, frame));
      enqueueWarm(warmPlan(world, clip, frames, next, direction));
    },
    applyPlayback(position: Parameters<typeof show>[0], yaw: number, playback: Playback) {
      const { clip, direction, frames, next } = show(position, yaw, playback);
      const upcoming = frames.slice(next, next + 2);
      if (clip.playback === 'loop' && next >= frames.length - 1) upcoming.push(frames[0]);
      enqueueWarm(upcoming.map((at) => ({ clip, at, direction })));
    },
    destroy() {
      disposed = true;
      pending?.();
      pending = undefined;
      requests = [];
      sprite.texture = Texture.EMPTY;
      for (const texture of boundFrames.values()) texture.destroy(true);
      boundFrames.clear();
      baker?.destroy();
      baker = undefined;
    },
  };
}
