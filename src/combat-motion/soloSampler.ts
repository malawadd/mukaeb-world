import { sampleTravel } from '../character/animations/model';
import type { StageActor, StageFrame } from '../creatures/encounterModel';
import { actorAt, createAnchorSampler } from '../vfx/anchors';
import { playerAttackStudies } from '../vfx/attacks';
import { getStudy } from '../vfx/catalog';
import { getSpell } from '../free-roam/sim/spells/catalog';
import type { SpellId } from '../free-roam/sim/spells/types';
import type { Study, Variant, Vec3 } from '../vfx/model';
import { combatActor } from './actors';
import { recipeTrack } from './combatEffects';
import type { CombatMotion } from './motions';
import type { CombatStyle } from './poses';
import type { CombatDisplay } from './sceneSampler';

const playable: Record<string, readonly SpellId[]> = {
  'cast-bolt': ['ember-bolt', 'frost-shard'], 'cast-lob': ['clay-orb'], 'cast-charge': ['ridge-lightning'],
  'cast-release': ['ridge-lightning'], 'cast-ground-burst': ['fault-ring'], 'cast-channel': ['sunthread-beam'],
};

const utility: Readonly<Record<string, readonly [id: string, variant?: string]>> = {
  'cast-charge': ['charge'], 'cast-ward': ['ward'], 'cast-heal': ['heal'], 'cast-enchant': ['enchant'],
  'cast-summon': ['summon'], 'cast-blink-out': ['blink', 'departure'], 'cast-blink-in': ['blink', 'arrival'],
  'cast-interrupt': ['fizzle', 'interrupted'],
  'guard-hold': ['guard'], 'guard-block-recoil': ['block'], 'guard-parry': ['parry'], 'guard-break': ['guard-break'],
  'dodge-left': ['dodge-roll', 'dodge'], 'dodge-forward-roll': ['dodge-roll', 'roll'],
  flinch: ['light-hit'], knockdown: ['heavy-knockdown'], defeat: ['defeat'], 'get-up': ['recovery'],
};

export function spellChoices(id: string) {
  return (playable[id] ?? []).map(getSpell);
}

function recipeFor(id: string, spell: SpellId | '', variant: string): { study: Study; outcome: Variant } | undefined {
  const solo = playerAttackStudies.some(study => study.id === id);
  const choice = spell ? [spell, variant] : solo ? [id, 'whiff'] : utility[id];
  if (!choice) return;
  const study = getStudy(choice[0]);
  return { study, outcome: study.variants.find(({ id }) => id === choice[1]) ?? study.variants[0] };
}

function soloProps({ id }: Variant, target: Vec3): StageFrame['props'] {
  const [x, , z] = target;
  if (id === 'wall') return [{ kind: 'wall', position: [x, 0, z + .07] }];
  if (id === 'receiver') return [{ kind: 'receiver', position: [x, 0, z + .245] }];
  return [];
}

export function createSoloSampler(motion: CombatMotion, style: CombatStyle, spell: SpellId | '', selectedOutcome: string) {
  const { clip } = motion;
  const recipe = recipeFor(motion.id, spell, selectedOutcome);
  const rigs = createAnchorSampler();
  const studyActor = spell && recipe ? recipe.outcome.actor ?? recipe.study.actor : undefined;
  const authored = recipe?.outcome.target ?? recipe?.study.target ?? [0, .7, 0];
  const target: Vec3 = recipe?.outcome.id === 'receiver' ? [authored[0], spell === 'clay-orb' ? .16 : .69, authored[2]] : authored;
  const props = spell && recipe ? soloProps(recipe.outcome, target) : [];
  const at = (frame: number) => {
    const actor: StageActor = studyActor ? actorAt(studyActor, frame, target) : {
      id: 'solo', species: 'traveler', clip: clip.id, frame: Math.min(frame, clip.frames), position: sampleTravel(clip, frame), direction: 0,
    };
    return combatActor(actor, style, 'player');
  };
  // Some game effects run on a shorter timeline. Match the original preview's cue.
  const cue = clip.cues.find(c => c.name.endsWith('-contact') || c.name === 'blade-active-start');
  const peak = recipe?.study.cues.find(c => c.phase === 'impact');
  const start = recipe?.study.family === 'attacks' && cue && peak ? cue.frame - peak.frame : 0;
  const effect = recipe && recipeTrack(recipe.study, recipe.outcome, at, start, rigs, { target, props });
  const contacts = spell && recipe && ['hit', 'target', 'targets'].includes(recipe.outcome.id);
  const impact = effect?.timeline.cues.find(({ phase }) => phase === 'impact')?.frame ?? Infinity;
  const travel = sampleTravel(clip, clip.frames);
  const center: StageFrame['center'] = spell ? [target[0] / 2, target[2] / 2] : [travel[0] / 2, travel[2] / 2];
  const width = Math.max(6.7, spell ? Math.hypot(target[0], target[2]) + 3.4 : Math.hypot(travel[0], travel[2]) + 4.3);
  const timeline = spell && effect ? { id: motion.id, ...effect.timeline } : clip;

  return {
    timeline, strikes: [], stateAt: () => undefined,
    sample(frame: number, direction: number, display: CombatDisplay): StageFrame {
      const actors = [at(frame)];
      if (contacts) actors.push({ id: 'target', species: 'warden', direction: 4,
        clip: frame >= impact && frame < impact + 16 ? 'flinch' : 'idle', frame: frame >= impact ? Math.min(16, frame - impact) : 0,
        position: [target[0], 0, target[2] + .36] });
      const vfx = display.effects ? effect?.sample(frame, display.reduced) ?? [] : [];
      return { direction, center, actors, vfx, props, effects: [], reducedEffects: display.reduced,
        view: { width, height: Math.max(5.4, width * .64), targetY: 1.43 } };
    },
    destroy: rigs.destroy,
  };
}
