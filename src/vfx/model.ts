import type { SpeciesId } from '../creatures/catalog';
import type { PropKind } from '../creatures/encounterModel';
import type { Vec3 } from '../character/animations/model';

export type { Vec3 };
export const FPS = 24;
export const phases = ['tell', 'cast', 'travel', 'impact', 'aftermath'] as const;
export type Phase = typeof phases[number];
export type Family = 'spells' | 'magic' | 'attacks' | 'enemies' | 'feedback' | 'materials' | 'adventure';
export type Status = 'playable' | 'library' | 'adventure';
export type Cue = { frame: number; name: string; phase: Phase; sourceTick?: number };
export type Layer = 'ground' | 'world';
export type Primitive = {
  phase: Phase;
  layer?: Layer;
  points: readonly Vec3[];
  color: number;
  alpha?: number;
  width?: number;
  fill?: boolean;
};

type ClipKey = readonly [previewFrame: number, clipFrame: number];
type Segment = { clip: string; start: number; keys?: readonly ClipKey[] };
export type ActorSpec = {
  species: SpeciesId | 'traveler' | 'warden';
  clip: string;
  position?: Vec3;
  direction?: number;
  start?: number;
  keys?: readonly ClipKey[];
  segments?: readonly Segment[];
  travel?: boolean;
};

export type Prop = { kind: PropKind; position: Vec3; direction?: number; visibleUntil?: number };
export type Variant = {
  id: string;
  label: string;
  target?: Vec3;
  frames?: number;
  cues?: readonly Cue[];
  actor?: ActorSpec;
  targetActor?: ActorSpec;
  props?: readonly Prop[];
};
export type Anchors = Record<'hand' | 'offHand' | 'hilt' | 'tip' | 'shield' | 'mouth' | 'root' | 'footLeft' | 'footRight', Vec3>;
export type EffectContext = {
  frame: number;
  variant: Variant;
  reduced: boolean;
  origin: Vec3;
  target: Vec3;
  anchors: Anchors;
  projectileContactFrame?: number;
  atFrame(frame: number): Anchors;
  emit(primitive: Primitive): void;
};

type StudyDefinition = {
  id: string;
  label: string;
  family: Family;
  status: Status;
  frames: number;
  cues: readonly Cue[];
  variants?: readonly Variant[];
  actor?: ActorSpec;
  targetActor?: ActorSpec;
  target?: Vec3;
  directional?: boolean;
  radius?: number;
  props?: readonly Prop[];
  draw(context: EffectContext): void;
};
export type Study = Omit<StudyDefinition, 'variants' | 'directional'> & { variants: readonly Variant[]; directional: boolean };
export const frameAtTick = (tick: number) => Math.round(tick * FPS / 60);
export function cue(frame: number, name: string, phase: Phase, sourceTick?: number): Cue {
  return { frame, name, phase, ...(sourceTick === undefined ? {} : { sourceTick }) };
}

export function study(definition: StudyDefinition): Study {
  return {
    ...definition,
    variants: definition.variants ?? [{ id: 'default', label: 'Default' }],
    directional: definition.directional ?? true,
  };
}

export function timelineFor(study: Study, variant: Variant) {
  const frames = variant.frames ?? study.frames;
  const cues = [...(variant.cues ?? study.cues)].sort((a, b) => a.frame - b.frame);
  return { frames, cues, playback: 'once' as const };
}
