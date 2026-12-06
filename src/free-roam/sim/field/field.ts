import { emitSound } from '../sound';
import { MAX_FOCUS } from '../spells/catalog';
import { restoreFocus } from '../spells/state';
import type { SpellId } from '../spells/types';
import type { Position, Prompt, RoamSnapshot } from '../types';
import { fieldAction, nearer, type FieldAction } from './actions';
import { fieldActivitiesById, FIELD_ACTIVITIES } from './activities';
import { activeActivityAction, advanceActivity, advanceActivityStage, startActivityAction } from './activityRuntime';
import { FIELD_SITES } from './sites';
import { fieldNearby } from './spatial';
import { FIELD_STORIES } from './stories';
import type { FieldFind, FieldSite, FieldSpellTarget, FieldState, FieldStory, FieldStoryStep } from './types';

export { fieldNearby } from './spatial';

export function createField(): FieldState {
  return { discovered: [], finds: [], stories: {}, activeTrial: null, bestTimes: {} };
}

export function fieldFindAvailable(world: Pick<RoamSnapshot, 'field'>, find: FieldFind) {
  if (world.field.finds.includes(find.id)) return false;
  const reveal = find.revealedBy;
  return !reveal || (world.field.stories[reveal.storyId] ?? 0) >= reveal.stage;
}

function inspect(world: RoamSnapshot, speaker: string, text: string, at: Position): RoamSnapshot {
  const { x, y, z } = at;
  return {
    ...world, notice: null, dialogue: { speaker, text, startedTick: world.tick, inspectionPoint: { x, y, z } },
    player: { ...world.player, speed: 0, gait: 'idle' },
  };
}

function collect(world: RoamSnapshot, find: FieldFind) {
  const found = { ...world, field: { ...world.field, finds: [...world.field.finds, find.id] },
    notice: `Found ${find.name}. Added to the field journal.` };
  return emitSound(found, 'field-pickup', find);
}

function progressStory(world: RoamSnapshot, story: FieldStory, stage: number) {
  const step = story.steps[stage];
  const updated = { ...world, field: { ...world.field, stories: { ...world.field.stories, [story.id]: stage + 1 } } };
  const progressed = step.spell ? { ...updated, notice: step.text } : inspect(updated, story.name, step.text, step);
  return stage + 1 === story.steps.length ? emitSound(progressed, 'field-activity', step) : progressed;
}

function storyAction(world: RoamSnapshot) {
  let found: FieldAction | null = null;
  for (const story of FIELD_STORIES) {
    const index = world.field.stories[story.id] ?? 0;
    const step = story.steps[index];
    if (!step || step.spell) continue;
    found = nearer(found, fieldAction(world, step, `story-${story.id}-${index}`, step.label,
      (current) => progressStory(current, story, index)));
  }
  return found;
}

function findAction(world: RoamSnapshot, finds: readonly FieldFind[]) {
  let found: FieldAction | null = null;
  for (const find of finds) {
    if (!fieldFindAvailable(world, find)) continue;
    found = nearer(found, fieldAction(world, find, `find-${find.id}`, `Collect ${find.name}`,
      (current) => collect(current, find), 1.75));
  }
  return found;
}

function siteAction(world: RoamSnapshot, sites: readonly FieldSite[]) {
  let found: FieldAction | null = null;
  for (const site of sites) {
    const camp = (site.style === 'camp' || site.style === 'lamp') && world.magic.focus < MAX_FOCUS;
    found = nearer(found, fieldAction(world, site, `site-${site.id}`, camp ? `Rest at ${site.name}` : `Inspect ${site.name}`,
      (current) => camp ? { ...restoreFocus(current), notice: 'Focus restored.' } : inspect(current, site.name, site.summary, site)));
  }
  return found;
}

function actionAtPlayer(world: RoamSnapshot) {
  if (world.player.ride !== 'foot') return null;
  const activeAction = activeActivityAction(world);
  if (activeAction) return activeAction;
  const { sites, finds } = fieldNearby(world.zone, world.player, 2.15);
  return nearer(nearer(storyAction(world), findAction(world, finds)), startActivityAction(world))
    ?? siteAction(world, sites);
}

export function fieldInteraction(world: RoamSnapshot): Prompt | null {
  const action = actionAtPlayer(world);
  return action ? { kind: 'field', id: action.id, label: action.label } : null;
}

export function activeRouteInteraction(world: RoamSnapshot): Prompt | null {
  const active = world.field.activeTrial;
  if (!active || fieldActivitiesById.get(active.id)?.mode !== 'route') return null;
  const action = activeActivityAction(world);
  return action ? { kind: 'field', id: action.id, label: action.label } : null;
}

export function handleFieldAction(world: RoamSnapshot, id?: string) {
  const action = actionAtPlayer(world);
  return action && action.id === id ? action.apply(world) : world;
}

function storyTarget(story: FieldStory, step: FieldStoryStep, index: number): FieldSpellTarget | null {
  if (!step.spell) return null;
  return { id: `mark-${story.id}-${index}`, spell: step.spell, x: step.x, y: step.y, z: step.z, zone: step.zone, radius: 1.35 };
}

export const FIELD_SPELL_TARGETS: readonly FieldSpellTarget[] = [
  ...FIELD_STORIES.flatMap((story) => story.steps.flatMap((step, index) => storyTarget(story, step, index) ?? [])),
  ...FIELD_ACTIVITIES.flatMap((activity) => activity.mode === 'practice' ? [...activity.targets] : []),
];
const spellTargetsById = new Map(FIELD_SPELL_TARGETS.map((target) => [target.id, target]));

export function fieldSpellTargets(world: RoamSnapshot): readonly FieldSpellTarget[] {
  const active = world.field.activeTrial;
  const targets: FieldSpellTarget[] = [];
  for (const story of FIELD_STORIES) {
    const stage = world.field.stories[story.id] ?? 0;
    const target = spellTargetsById.get(`mark-${story.id}-${stage}`);
    if (target?.zone === world.zone) targets.push(target);
  }
  const activity = active ? fieldActivitiesById.get(active.id) : undefined;
  if (activity?.mode === 'practice' && active) {
    const target = activity.targets[active.nextGate];
    if (target?.zone === world.zone) targets.push(target);
  }
  return targets;
}

export function triggerFieldSpell(world: RoamSnapshot, spell: SpellId, at: Position) {
  const hit = fieldSpellTargets(world).find((target) => target.spell === spell
    && Math.hypot(target.x - at.x, target.y - at.y, target.z - at.z) <= target.radius);
  if (!hit) return world;
  const active = world.field.activeTrial;
  const activity = active ? fieldActivitiesById.get(active.id) : undefined;
  if (activity?.mode === 'practice' && active && activity.targets[active.nextGate]?.id === hit.id) {
    return advanceActivityStage(world, activity, 'Target struck. Check the field journal for the next spell.');
  }
  const story = FIELD_STORIES.find((entry) => hit.id === `mark-${entry.id}-${world.field.stories[entry.id] ?? 0}`);
  return story ? progressStory(world, story, world.field.stories[story.id] ?? 0) : world;
}

function discover(world: RoamSnapshot) {
  const { player, field, zone } = world;
  if (field.discovered.length >= FIELD_SITES.length) return world;
  const site = fieldNearby(zone, player, 8.5).sites
    .find((near) => Math.abs(near.y - player.y) < 5 && !field.discovered.includes(near.id));
  if (!site) return world;
  return emitSound({ ...world, field: { ...field, discovered: [...field.discovered, site.id] } }, 'field-discovery', site);
}

export function advanceField(world: RoamSnapshot, previous: RoamSnapshot) {
  return advanceActivity(discover(world), previous);
}
