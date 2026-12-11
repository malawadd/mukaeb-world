import type { StageActor, StageFrame } from '../creatures/encounterModel';
import { actorAt, createAnchorSampler, originPoint } from './anchors';
import { offset } from './art';
import { timelineFor, type ActorSpec, type Anchors, type Phase, type Primitive, type Prop, type Study, type Variant, type Vec3 } from './model';

function receiverProps(study: Study, variant: Variant, target: Vec3): readonly Prop[] {
  if (variant.props) return variant.props;
  const props = study.props ?? [];
  const { id } = variant;
  const [x, , z] = target;
  if (id === 'wall' && !props.some(({ kind }) => kind === 'wall')) return [...props, { kind: 'wall', position: [x, 0, z + .08] }];
  if (id === 'receiver' && !props.some(({ kind }) => kind === 'receiver')) return [...props, { kind: 'receiver', position: [x, 0, z] }];
  return props;
}

function targetRig(study: Study, variant: Variant, target: Vec3): ActorSpec | undefined {
  if (variant.targetActor) return variant.targetActor;
  if (study.targetActor) return study.targetActor;
  if ((study.family === 'spells' || study.family === 'attacks') && ['hit', 'target', 'targets', 'enemy'].includes(variant.id)) {
    const impact = timelineFor(study, variant).cues.find(({ phase }) => phase === 'impact')?.frame ?? 16;
    return {
      species: 'warden', clip: 'idle', position: [target[0], 0, target[2]],
      segments: [{ clip: 'idle', start: 0 }, { clip: 'flinch', start: impact }],
    };
  }
}

export function createStudySampler(study: Study, variant: Variant) {
  const timeline = timelineFor(study, variant);
  const target = variant.target ?? study.target ?? [0, .75, 1.75];
  const actor = variant.actor ?? study.actor;
  const opposing = targetRig(study, variant, target);
  const props = receiverProps(study, variant, target);
  const anchorSampler = createAnchorSampler();
  const cached = new Map<number, Anchors>();
  const sampleActor = (time: number) => actor ? actorAt(actor, time, target) : undefined;

  function atFrame(time: number) {
    const bounded = Math.min(timeline.frames, Math.max(0, time));
    let anchors = cached.get(bounded);
    if (!anchors) {
      anchors = anchorSampler.sample(sampleActor(bounded));
      cached.set(bounded, anchors);
    }
    return anchors;
  }

  return {
    timeline, target, props,
    actors(frame: number) {
      const result: StageActor[] = [];
      const current = sampleActor(frame);
      if (current) result.push(current);
      if (opposing) result.push(actorAt(opposing, frame, target, true));
      return result;
    },
    sample(time: number, reduced = false, phase: Phase | 'all' = 'all') {
      const frame = Math.min(timeline.frames, Math.max(0, time));
      const anchors = atFrame(frame);
      const effects: Primitive[] = [];
      study.draw({ frame, variant, reduced, origin: anchors.root ?? originPoint, target, anchors, atFrame,
        emit(primitive) {
          if ((phase === 'all' || phase === primitive.phase) && (primitive.alpha ?? 1) > .001 && primitive.points.length) effects.push(primitive);
        } });
      return effects.sort((a, b) => Number(b.layer === 'ground') - Number(a.layer === 'ground'));
    },
    atFrame,
    destroy: anchorSampler.destroy,
  };
}

export type StudySampler = ReturnType<typeof createStudySampler>;
export type Fit = { center: readonly [number, number]; worldHeight: number; targetY: number; views?: StageFrame['view'][] };

export function studyStage(sampler: StudySampler, framing: Fit, frame: number, direction: number, options: {
  reduced: boolean; onlyEffects: boolean; phase: Phase | 'all'; warning?: readonly Primitive[]; courtyard?: boolean;
}): StageFrame {
  const vfx = sampler.sample(frame, options.reduced, options.phase);
  const warning = options.warning?.map((primitive) => ({
    ...primitive, points: primitive.points.map((point) => offset(point, sampler.target[0], 0, sampler.target[2] * .73)),
  }));
  return {
    view: framing.views?.[direction] ?? {
      width: Math.max(5.8, framing.worldHeight), height: Math.max(5.8, framing.worldHeight), targetY: Math.max(1, framing.targetY),
    },
    reducedEffects: options.reduced, courtyard: options.courtyard,
    center: framing.center, direction,
    actors: options.onlyEffects ? [] : sampler.actors(frame),
    props: options.onlyEffects ? [] : sampler.props.filter(({ visibleUntil }) => visibleUntil === undefined || frame < visibleUntil),
    effects: [], vfx: warning ? [...warning, ...vfx] : vfx,
  };
}
