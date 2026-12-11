import type { StageActor, StageFrame } from '../creatures/encounterModel';
import { rotateStage } from '../creatures/encounterModel';
import { PROJECTILE_TRAVEL } from '../free-roam/sim/spells/catalog';
import type { ProjectileSpell } from '../free-roam/sim/spells/types';
import { createAnchorSampler } from '../vfx/anchors';
import { mix, offset } from '../vfx/art';
import { projectileContactFrame } from '../vfx/magicProjectiles';
import { timelineFor, type Anchors, type Primitive, type Study, type Variant, type Vec3 } from '../vfx/model';
import { dot, relative, segmentContact, sized } from './contactGeometry';
import { bodyBounds, shieldBounds, sockets, wallBounds, type StrikeResult } from './contacts';

type RigAnchors = ReturnType<typeof createAnchorSampler>;
type ActorAt = (frame: number) => StageActor | undefined;

export function effectAnchors(actor: StageActor | undefined, rigs: RigAnchors): Anchors {
  if (actor) {
    const pose = sockets(actor);
    if (pose) return pose;
  }
  return rigs.sample(actor);
}

export function recipeTrack(study: Study, variant: Variant, actor: ActorAt, start: number, rigs: RigAnchors, options: {
  target?: Vec3; targetActor?: StageActor; props?: StageFrame['props'];
} = {}) {
  const base = actor(start);
  const root = base?.position ?? [0, 0, 0];
  const direction = base?.direction ?? 0;
  const toLocal = (point: Vec3) => rotateStage(relative(point, root), -direction);
  const toWorld = (point: Vec3) => offset(root, ...rotateStage(point, direction));
  const timeline = timelineFor(study, variant);
  const target = options.target ?? toWorld(variant.target ?? study.target ?? [0, .75, 1.75]);
  const getWorld = (time: number) => effectAnchors(actor(start + time), rigs);
  const anchors = new Map<number, Anchors>();
  function atFrame(time: number) {
    const stored = anchors.get(time);
    if (stored) return stored;
    const world = getWorld(time);
    const local = { root: toLocal(world.root), hand: toLocal(world.hand), offHand: toLocal(world.offHand),
      hilt: toLocal(world.hilt), tip: toLocal(world.tip), shield: toLocal(world.shield), mouth: toLocal(world.mouth),
      footLeft: toLocal(world.footLeft), footRight: toLocal(world.footRight) };
    // Fractional render times vary on every loop. Cache only reusable authored frames.
    if (Number.isInteger(time)) anchors.set(time, local);
    return local;
  }

  const release = timeline.cues.find(({ name }) => /^(Release|Discharge|Channel starts)$/i.test(name))?.frame ?? 0;
  const launchAnchors = getWorld(release);
  const launch = study.id === 'sunthread-beam' || study.id === 'ridge-lightning'
    ? mix(launchAnchors.hand, launchAnchors.offHand, study.id === 'sunthread-beam' ? .36 : .38) : launchAnchors.hand;
  const wallHit = variant.id === 'wall' ? wallBounds(options.props ?? []).flatMap((wall) => {
    // Extend slightly through the selected face so an endpoint authored on the surface still intersects.
    const hit = segmentContact({ from: launch, to: mix(launch, target, 1.08), radius: 0 }, wall);
    return hit ? [{ ...hit, wall }] : [];
  }).sort((a, b) => a.entry - b.entry)[0] : undefined;
  const shield = options.targetActor && shieldBounds(options.targetActor);
  const targetHit = options.targetActor && study.id !== 'fault-ring' ? [
    ...(shield && options.targetActor.clip.startsWith('guard-') ? [{ bounds: shield, outcome: 'block' as const }] : []),
    ...bodyBounds(options.targetActor).map((bounds) => ({ bounds, outcome: 'hit' as const })),
  ].flatMap(({ bounds, outcome }) => {
    const hit = segmentContact({ from: launch, to: target, radius: 0 }, bounds);
    return hit ? [{ ...hit, outcome }] : [];
  }).sort((a, b) => a.entry - b.entry)[0] : undefined;
  const terminal = wallHit?.at ?? targetHit?.at ?? target;
  const wallAxis = wallHit?.wall.axes[2];
  const wallNormal = wallAxis && sized(wallAxis, Math.sign(dot(relative(terminal, launch), wallAxis)));
  const end = toLocal(terminal);
  const isProjectile = Object.hasOwn(PROJECTILE_TRAVEL, study.id);
  const contact = isProjectile ? Math.max(release + 1, projectileContactFrame(study.id as ProjectileSpell,
    Math.hypot(terminal[0] - launch[0], terminal[2] - launch[2]))) : undefined;
  const adjustedCues = contact === undefined ? timeline.cues : timeline.cues.map((cue) => {
    if (cue.phase === 'impact' || cue.name === 'Range expiry') return { ...cue, frame: contact };
    if (cue.name === 'Decay') return { ...cue, frame: contact + 9 };
    return cue;
  });
  const duration = contact === undefined ? timeline.frames : Math.max(contact + 17, timeline.frames);
  const impact = adjustedCues.find(({ phase }) => phase === 'impact')?.frame;

  return {
    timeline: { ...timeline, frames: duration, cues: adjustedCues }, launch, terminal, start, variant,
    contact: impact === undefined ? undefined : { frame: start + impact, at: terminal,
      outcome: wallHit ? 'cover' as const : targetHit?.outcome, target: targetHit && options.targetActor?.id },
    sample(time: number, reduced: boolean) {
      const frame = time - start;
      if (frame < 0 || frame > duration) return [];
      const effects: Primitive[] = [];
      const current = atFrame(frame);
      study.draw({ frame, variant, reduced, origin: current.root, target: end, anchors: current, atFrame, projectileContactFrame: contact,
        emit(primitive) {
          if ((primitive.alpha ?? 1) <= .001 || !primitive.points.length) return;
          const points = primitive.points.map(toWorld);
          if (wallNormal && primitive.phase === 'travel') {
            for (const [index, point] of points.entries()) {
              const penetration = dot(relative(point, terminal), wallNormal);
              if (penetration > 0) points[index] = relative(point, sized(wallNormal, penetration));
            }
          }
          effects.push({ ...primitive, points });
        } });
      return effects;
    },
  };
}

export function strikeFeedback(result: Pick<StrikeResult, 'outcome' | 'frame' | 'at'>, frame: number, reduced: boolean): Primitive[] {
  const age = frame - result.frame;
  if (!result.at || age < 0 || age >= 11) return [];
  const color = result.outcome === 'block' || result.outcome === 'parry' ? 0x97e5e2 : 0xffc47b;
  const at = result.at;
  const t = age / 11;
  const rayCount = reduced ? 4 : 8;
  const sparks = Array.from({ length: rayCount }, (_, index): Primitive => {
    const angle = index * Math.PI * 2 / rayCount;
    const s = Math.sin(angle), c = Math.cos(angle);
    const a = .05 + t * .3, b = .24 + t * .65;
    return { phase: 'impact', color, alpha: 1 - t, width: .033 + .02 * (1 - t),
      points: [offset(at, a * c, a * s, 0), offset(at, b * c, b * s, b * .24)] };
  });
  sparks.push({ phase: 'impact', color: 0xfff0c8, alpha: Math.max(0, .9 - t * 3), width: .075,
    points: [offset(at, -.08, 0, 0), offset(at, .08, 0, 0)] });
  return sparks;
}
