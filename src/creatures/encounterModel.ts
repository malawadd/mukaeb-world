import { getClip } from '../character/animations/catalog';
import type { ResolvedPose } from '../character/animations/model';
import type { MukaebAppearance } from '../character/appearance';
import { creatureClip, type SpeciesId } from './catalog';
import { clipFrame, type Clip, type Vec3 } from './model';
import type { Primitive } from '../vfx/model';

export type Actor = SpeciesId | 'traveler' | 'warden';
export type PropKind = 'lantern' | 'ledge' | 'scree' | 'scrub' | 'salt' | 'nectar'
  | 'wall' | 'receiver' | 'pot' | 'crate' | 'barrier' | 'gate' | 'portal' | 'water' | 'chime';
export type EffectKind = 'dust' | 'glow' | 'impact';
type MoveKey = readonly [frame: number, x: number, y: number, z: number, direction: number];
type ActionKey = readonly [frame: number, clip: string];
type Track = { id: string; species: Actor; path: readonly MoveKey[]; actions: readonly ActionKey[] };
export type EffectCue = { frame: number; name: string; effect?: EffectKind; at?: Vec3 };
type Prop = { kind: PropKind; position: Vec3; direction?: number };
export type Encounter = {
  id: string;
  label: string;
  description: string;
  frames: number;
  playback: 'once';
  view: { width: number; height: number; targetY: number };
  tracks: readonly Track[];
  props: readonly Prop[];
  cues: readonly EffectCue[];
};
export type StageActor = {
  id: string;
  species: Actor;
  clip: string;
  frame: number;
  position: Vec3;
  direction: number;
  pose?: ResolvedPose;
  poseKey?: string;
  appearance?: MukaebAppearance;
  wardrobe?: 'father';
  scale?: number;
};
export type StageEffect = { kind: EffectKind; position: Vec3; age: number };
export type StageFrame = {
  actors: readonly StageActor[];
  props: readonly Prop[];
  effects: readonly StageEffect[];
  view: Encounter['view'] & { elevation?: number };
  direction: number;
  center?: readonly [x: number, z: number];
  vfx?: readonly Primitive[];
  reducedEffects?: boolean;
  courtyard?: boolean;
};

export const move = (frame: number, x: number, y: number, z: number, direction: number): MoveKey => [frame, x, y, z, direction];
export const action = (frame: number, clip: string): ActionKey => [frame, clip];
export const track = (id: string, species: Actor, path: readonly MoveKey[], actions: readonly ActionKey[]): Track => ({ id, species, path, actions });
export const prop = (kind: PropKind, x: number, y: number, z: number, direction = 0): Prop => ({ kind, position: [x, y, z], direction });
export const mark = (frame: number, name: string, effect?: EffectKind, at?: Vec3): EffectCue => ({ frame, name, effect, at });
export const encounter = (scene: Omit<Encounter, 'playback'>): Encounter => ({ ...scene, playback: 'once' });

export function resolveActorClip(species: Actor, id: string): Pick<Clip, 'frames' | 'playback'> {
  if (species === 'warden') {
    if (id === 'idle') return { frames: 24, playback: 'loop' };
    if (id === 'sweep' || id === 'flinch') return { frames: id === 'sweep' ? 20 : 16, playback: 'once' };
    throw new Error(`Missing Warden study clip ${id}`);
  }
  if (species !== 'traveler') return creatureClip(species, id);
  const clip = getClip(id);
  if (!clip) throw new Error(`Missing Traveler clip ${id}`);
  return clip;
}

export function rotateStage([x, y, z]: Vec3, direction: number): Vec3 {
  const yaw = direction * Math.PI / 4;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  return [x * cos + z * sin, y, z * cos - x * sin];
}

export function stagePosition([x, y, z]: Vec3, { direction, center }: StageFrame): Vec3 {
  return rotateStage([x - (center?.[0] ?? 0), y, z - (center?.[1] ?? 0)], direction);
}

export function sampleEncounter(scene: Encounter, frame: number, direction: number): StageFrame {
  const at = Math.max(0, Math.min(frame, scene.frames));
  const actors = scene.tracks.map(({ id, species, path, actions }) => {
    const index = path.findIndex(([time]) => time > at);
    const a = path[index < 0 ? path.length - 1 : Math.max(0, index - 1)];
    const b = index < 0 ? a : path[index];
    const t = a[0] === b[0] ? 0 : (at - a[0]) / (b[0] - a[0]);
    const position: Vec3 = [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
    const next = actions.findIndex(([time]) => time > at);
    const [start, clip] = actions[next < 0 ? actions.length - 1 : Math.max(0, next - 1)];
    return { id, species, clip, frame: clipFrame(resolveActorClip(species, clip), at - start), position, direction: a[4] };
  });
  const effects = scene.cues.flatMap(({ effect, at: position, frame: start }) => (
    effect && position && at >= start && at < start + 24
      ? [{ kind: effect, position, age: (at - start) / 24 }]
      : []
  ));
  return { actors, effects, props: scene.props, view: scene.view, direction };
}
