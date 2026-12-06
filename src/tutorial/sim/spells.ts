import { FROST_SLOW_TICKS, getSpell, MAX_FOCUS, PROJECTILE_TRAVEL } from '../../free-roam/sim/spells/catalog';
import { clearSpellSegment, sweepSpell } from '../../free-roam/sim/spells/geometry';
import { advanceSpellMotion, expireCast } from '../../free-roam/sim/spells/motion';
import { advanceFocus, prepareMagicCast } from '../../free-roam/sim/spells/state';
import type { SpellId } from '../../free-roam/sim/spells/types';
import type { Position } from '../../free-roam/sim/types';
import { cue } from './events';
import { blocksSpell, direction, distance, tutorialLayout } from './layout';
import type { TutorialInput, TutorialStage, TutorialState, TutorialTargetId } from './types';

const receiverIds = ['receiver', 'runner', 'lantern', 'lob'] as const;
type Receiver = typeof receiverIds[number];
type SpellContact = { at: Position; solid?: true; target?: Receiver };
const radii: Record<Receiver, number> = { receiver: .52, runner: .55, lantern: .42, lob: .52 };

function scan(world: TutorialState, _spell: SpellId, from: Position, to: Position): SpellContact {
  return sweepSpell<SpellContact>(from, to, (at, previous) => {
    if (blocksSpell(at)) return { at: previous, solid: true };
    const target = receiverIds.find((id) => world.targets[id].active
      && distance(at, world.targets[id]) <= radii[id]
      && at.y > .38 && at.y < 1.52);
    if (target) return { at, target };
    return undefined;
  });
}

function impactTarget(world: TutorialState, spell: SpellId, id: Receiver): TutorialState {
  const target = world.targets[id];
  const frost = id === 'runner' && spell === 'frost-shard';
  const ignite = (id === 'receiver' || id === 'lantern') && spell === 'ember-bolt';
  const required = (id === 'receiver' && world.stage === 'ember' && ignite)
    || (id === 'runner' && world.stage === 'frost' && frost)
    || (id === 'lantern' && world.stage === 'lantern' && ignite);
  const feedback = frost ? 'Frost slowed the moving target.' : ignite ? 'The flame caught.' : 'The spell struck the target.';
  const next = { ...world, feedback, progress: required ? 1 : world.progress, targets: { ...world.targets, [id]: {
    ...target, lit: target.lit || ignite, hitTick: world.tick,
    slowUntil: frost ? world.tick + FROST_SLOW_TICKS : target.slowUntil,
  } } };
  return required && !world.progress ? cue(next, 'practice-success', target) : next;
}

function impact(world: TutorialState, spell: SpellId, contact: SpellContact): TutorialState {
  if (spell === 'fault-ring' || spell === 'clay-orb') {
    const radius = spell === 'fault-ring' ? getSpell(spell).range : PROJECTILE_TRAVEL[spell].splashRadius;
    return receiverIds.reduce((state, id) => {
      const target = state.targets[id];
      const { at } = contact;
      const clear = target.active && distance(at, target) <= radius && Math.abs(at.y - target.y) <= 2.2
        && clearSpellSegment({ ...at, y: Math.max(at.y, .68) }, { ...target, y: .86 }, blocksSpell);
      return clear ? impactTarget(state, spell, id) : state;
    }, world);
  }
  if (contact.target) return impactTarget(world, spell, contact.target);
  return contact.solid ? { ...world, feedback: 'The spell hit an obstacle. Try a clear angle.' } : world;
}

function moveRunner(world: TutorialState): TutorialState {
  const { runner } = world.targets;
  if (!runner.active) return world;
  const center = world.stage === 'practice' ? tutorialLayout.practiceRunnerX : tutorialLayout.targets.runner.x;
  const slow = world.tick < runner.slowUntil ? .33 : 1;
  const desired = center + Math.sin((world.tick - world.enteredTick) / 30) * .59;
  const change = Math.max(-.02, Math.min(.02, desired - runner.x));
  return { ...world, targets: { ...world.targets, runner: { ...runner, x: runner.x + change * slow } } };
}

export function clearCasting(world: TutorialState): TutorialState['magic'] {
  return { ...world.magic, cast: null, projectiles: [], effects: [] };
}

export function refillFocus(world: TutorialState): TutorialState {
  return cue({ ...world, feedback: 'Focus restored.',
    magic: { ...world.magic, focus: MAX_FOCUS, quietSince: world.tick },
  }, 'restore-focus', world.targets.rest);
}

function beginCast(world: TutorialState) {
  if (world.magic.cast) return world;
  const { player } = world;
  const magic = prepareMagicCast(world.magic, world.tick, player);
  if (!magic) return cue({ ...world, feedback: 'You need more Focus. Rest to refill it.' }, 'cast-fizzle');
  const next = { ...world, feedback: '', magic, player: { ...player, moving: false, running: false } };
  return magic.selected === 'ridge-lightning' ? cue(next, 'ridge-lightning-charge') : next;
}

export function canSelectTutorialSpell(stage: TutorialStage, spell: SpellId) {
  return stage === 'practice' || spell === 'ember-bolt' || (stage !== 'ember' && spell === 'frost-shard');
}

export function stepSpells(world: TutorialState, input: TutorialInput): TutorialState {
  const { stage, magic, tick } = world;
  const selected = input.spell && canSelectTutorialSpell(stage, input.spell) ? input.spell : magic.selected;
  const recovered = stage === 'focus' ? magic : advanceFocus(magic, tick).magic;
  const target = stage === 'ember' ? world.targets.receiver : stage === 'frost' ? world.targets.runner
    : stage === 'lantern' ? world.targets.lantern : undefined;
  const player = input.aim && target && !magic.cast ? { ...world.player, yaw: direction(world.player, target) } : world.player;
  const ready = { ...world, player, magic: { ...recovered, selected } };
  const casting = input.cast && stage !== 'focus' && !world.progress ? beginCast(ready) : ready;
  const cast = casting.magic.cast;
  const isAimed = cast && (cast.id === 'sunthread-beam' || tick - cast.startedTick <= getSpell(cast.id).release);
  const { x, y, z, moving } = casting.player;
  const aimed = isAimed && moving
    ? { ...casting, magic: { ...casting.magic, cast: { ...cast, origin: { x, y, z } } } } : casting;
  const next = advanceSpellMotion(moveRunner(aimed), {
    ground: () => 0,
    scan,
    struck: ({ solid, target }) => !!(solid || target),
    impact,
    sound: cue,
  });
  return expireCast(next);
}

export function isMagicTarget(id: TutorialTargetId) {
  return id !== 'dummy';
}
