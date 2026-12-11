import { sampleEncounter, type StageActor, type StageFrame } from '../creatures/encounterModel';
import { createAnchorSampler } from '../vfx/anchors';
import { mix, offset } from '../vfx/art';
import { getStudy } from '../vfx/catalog';
import { timelineFor, type Primitive } from '../vfx/model';
import { combatActor, react, reactToStrike } from './actors';
import { blendPose } from './curves';
import { ease } from './posePaths';
import { recipeTrack, strikeFeedback } from './combatEffects';
import { outline } from './contactGeometry';
import { attackSweep, bodyBounds, outcomeLabel, resolveStrike, shieldBounds, type StrikeResult } from './contacts';
import type { CombatStyle } from './poses';
import type { CombatScene, EffectBeat, SpellBeat } from './scenes';

export type CombatDisplay = { effects: boolean; overlay: boolean; reduced: boolean; alignedTimeline?: boolean };

function adjustStage(scene: CombatScene, at: number, direction: number, style: CombatStyle, gap: number): StageFrame {
  const stage = sampleEncounter(scene, at, direction);
  const shift = scene.gap ? gap - scene.gap.initial : 0;
  const actors = stage.actors.map((actor, index) => {
    const role = scene.roles[actor.id];
    // Preserve both actors' authored paths throughout a measured contact window.
    let weight = 1;
    for (const { attacker, target, active } of scene.strikes) {
      if (actor.id !== attacker && actor.id !== target) continue;
      weight = Math.min(weight, ease(Math.max(active[0] - at, at - active[1]) / 4));
    }
    const next = combatActor({ ...actor,
      position: scene.gap?.target === actor.id ? offset(actor.position, 0, 0, shift) : actor.position,
    }, style, role, weight);
    if (style === 'current' || !next.pose || actor.frame >= 4 || weight === 0) return next;
    const actions = scene.tracks[index].actions;
    const cut = actions.findIndex(([time]) => time > at);
    const current = (cut < 0 ? actions.length : cut) - 1;
    if (current < 1 || at - actions[current][0] >= 4) return next;
    const [start, clip] = actions[current - 1];
    const previous = combatActor({ ...actor, clip, frame: actions[current][0] - start }, style, role);
    return { ...next, pose: blendPose(previous.pose!, next.pose, 1 - weight * (1 - ease(actor.frame / 4))),
      poseKey: `${next.poseKey}/from/${previous.poseKey}` };
  });
  const props = stage.props.map((prop) => scene.gap && prop.kind === 'salt' && prop.position[2] === scene.gap.initial
    ? { ...prop, position: offset(prop.position, 0, 0, shift) } : prop);
  return { ...stage, actors, props, center: scene.gap ? [0, gap / 2 - .35] : stage.center, effects: [] };
}

type AnchorSampler = ReturnType<typeof createAnchorSampler>;

function buildRecipe(beat: SpellBeat | EffectBeat, actorAt: (id: string, frame: number) => StageActor | undefined,
  props: StageFrame['props'], rigs: AnchorSampler, results: readonly StrikeResult[]) {
  const spell = 'spell' in beat;
  const study = getStudy(spell ? beat.spell : beat.study);
  const variantId = spell ? beat.outcome : beat.variant;
  const interrupted = spell && variantId === 'interrupted';
  const interruption = results.find(({ beat: hit, outcome }) => hit.target === beat.actor && hit.reaction === 'cast-interrupt' && outcome === 'hit');
  const variant = study.variants.find(({ id }) => id === (interrupted && !interruption ? 'target' : variantId)) ?? study.variants[0];
  const cues = timelineFor(study, variant).cues;
  const end = cues.find(({ phase }) => phase === 'impact')?.frame ?? 0;
  const opponent = beat.target ? actorAt(beat.target, beat.start + end) : undefined;
  const point = beat.point ?? (opponent && (spell ? bodyBounds(opponent)[0].center : offset(opponent.position, 0, 1.18, 0)));
  // Keep the published recipe's interruption frame aligned with the geometric hit.
  const authoredInterrupt = cues.find(({ name }) => /interruption/i.test(name))?.frame ?? 0;
  const shift = interrupted && interruption ? interruption.frame - (beat.start + authoredInterrupt) : 0;
  return recipeTrack(study, variant, (frame) => actorAt(beat.actor, frame), beat.start + shift, rigs,
    { target: point, targetActor: spell ? opponent : undefined, props });
}

function latest(strikes: readonly StrikeResult[], frame: number) {
  for (let index = strikes.length - 1; index >= 0; index--) {
    if (strikes[index].frame <= frame) return strikes[index];
  }
}

export function createSceneSampler(scene: CombatScene, style: CombatStyle, gap: number) {
  const rigs = createAnchorSampler();
  const stageAt = (time: number) => adjustStage(scene, time, 0, style, gap);
  const actorAt = (id: string, time: number) => stageAt(time).actors.find((actor) => actor.id === id);
  const strikes = scene.strikes.map((beat) => resolveStrike(beat, stageAt, rigs)).sort((a, b) => a.frame - b.frame);
  const props = stageAt(0).props;
  const recipes = [...scene.casts ?? [], ...scene.effects ?? []].map((beat) => buildRecipe(beat, actorAt, props, rigs, strikes));
  const impacts = recipes.flatMap(({ contact }) => contact?.outcome ? [{ ...contact, outcome: contact.outcome }] : []);
  const cues = [...scene.cues,
    ...strikes.map(({ frame, outcome }, index) => ({ frame, name: `${outcomeLabel[outcome]} · exchange ${index + 1}` })),
    ...impacts.map(({ frame, outcome }) => ({ frame, name: `${outcomeLabel[outcome]} · spell contact` })),
    ...recipes.filter(({ variant }) => variant.id === 'receiver').flatMap(({ timeline, start }) => {
      const activation = timeline.cues.find(({ phase }) => phase === 'impact');
      return activation ? [{ frame: activation.frame + start, name: 'Receiver activates' }] : [];
    }),
  ].filter(({ frame }) => frame <= scene.frames).sort((a, b) => a.frame - b.frame);

  function trail(result: StrikeResult, frame: number, reduced: boolean): Primitive[] {
    const { beat } = result;
    if (frame < beat.active[0] - 2 || frame > beat.active[1] + 5) return [];
    const sweepAt = (time: number) => {
      const actor = actorAt(beat.attacker, Math.min(time, beat.active[1] + 1));
      return actor && attackSweep(beat, actor, rigs);
    };
    const passes = reduced ? 2 : 5;
    const current = frame === result.frame ? result.sampleFrame ?? frame : frame;
    const points = Array.from({ length: passes }, (_, index) => sweepAt(Math.max(0, current - index * .6)));
    const fade = 1 - Math.max(0, frame - beat.active[1]) / 6;
    return points.slice(1).flatMap((after, index) => {
      const before = points[index];
      if (!after || !before) return [];
      const from = mix(before.from, before.to, .52), to = mix(after.from, after.to, .63);
      return [
        { phase: 'travel', points: [before.to, after.to], color: 0xffe4b0, alpha: fade * (.7 - index * .09), width: .05 },
        { phase: 'travel', points: [before.to, after.to, to, from], color: 0xc88b43,
          alpha: fade * (.28 - index * .04), fill: true },
      ] satisfies Primitive[];
    });
  }

  function diagnostics(frame: StageFrame, time: number): Primitive[] {
    const spell = recipes.find(({ start, contact }) => contact?.outcome && time >= start && time < contact.frame + 10);
    if (spell?.contact) return [{ phase: 'travel', points: [spell.launch, spell.terminal], width: .026, color: 0xffd682 },
      ...strikeFeedback({ outcome: spell.contact.outcome ?? 'hit', frame: spell.contact.frame, at: spell.contact.at }, time, true)];
    const result = strikes.find(({ beat }) => time >= beat.active[0] - 8 && time <= beat.active[1] + 8) ?? latest(strikes, time) ?? strikes[0];
    const selected = result?.beat;
    const defender = frame.actors.find(({ id }) => id === selected?.target);
    const attacker = frame.actors.find(({ id }) => id === selected?.attacker);
    const gear = defender && shieldBounds(defender);
    const sweep = selected && attacker && attackSweep(selected, attacker, rigs);
    const bounds = defender ? bodyBounds(defender).flatMap((bounds) => outline(bounds, 0xa6d2f1)) : [];
    const path: Primitive[] = sweep ? [{ phase: 'travel', points: [sweep.from, sweep.to], width: .032, color: 0xffd682 }] : [];
    if (attacker && defender) {
      const marks = [attacker.position, defender.position].map(([x, , z]) => [x, .034, z] as const);
      path.push({ phase: 'tell', layer: 'ground', points: marks, color: 0xffd682, width: .026, alpha: .85 });
    }
    if (result?.at && time >= result.frame && time < result.frame + 10) {
      const point = result.at;
      for (const [x, y] of [[.16, 0], [0, .16]]) {
        path.push({ phase: 'impact', points: [offset(point, -x, -y), offset(point, x, y)], color: 0xffffdb, width: .039 });
      }
    }
    return [...bounds, ...gear ? outline(gear, 0x85f1c5, true) : [], ...path];
  }

  return {
    timeline: { ...scene, cues },
    strikes,
    stateAt(frame: number) {
      const strike = latest(strikes, frame);
      const impact = impacts.filter((event) => event.frame <= frame).sort((a, b) => b.frame - a.frame)[0];
      return impact && impact.frame > (strike?.frame ?? -1) ? impact : strike;
    },
    sample(time: number, direction: number, display: CombatDisplay): StageFrame {
      const at = display.alignedTimeline ? time : strikes.find(({ frame }) => frame === time)?.sampleFrame ?? time;
      const stage = { ...stageAt(at), direction };
      const actors = stage.actors.map((actor) => {
        const result = latest(strikes.filter(({ beat }) => beat.target === actor.id), time);
        const impact = impacts.find(({ target, frame }) => target === actor.id && time >= frame && time < frame + 18);
        if (impact && (!result || impact.frame > result.frame)) {
          return react(actor, impact.outcome === 'block' ? 'guard-block-recoil' : 'flinch', time - impact.frame, style);
        }
        return result ? reactToStrike(actor, result, time, style) : actor;
      });
      const vfx = display.effects ? [
        ...recipes.flatMap((recipe) => recipe.sample(time, display.reduced)),
        ...strikes.flatMap((result) => [...trail(result, time, display.reduced), ...strikeFeedback(result, time, display.reduced)]),
      ] : [];
      return { ...stage, actors, reducedEffects: display.reduced, vfx: display.overlay ? [...vfx, ...diagnostics(stage, time)] : vfx };
    },
    destroy: rigs.destroy,
  };
}
