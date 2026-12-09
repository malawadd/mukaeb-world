import { emitSound } from '../sound';
import { spineAtlas, type SpineDistrict } from '../spineAtlas';
import type { RoamSnapshot } from '../types';
import { fieldAction, nearer, type FieldAction } from './actions';
import { FIELD_ACTIVITIES, fieldActivitiesById } from './activities';
import { fieldSitesById } from './sites';
import type { FieldActivity, FieldChoice, FieldState, FieldTravel } from './types';

const districtReplacements = new Map<string, SpineDistrict>(spineAtlas.map(({ activity, id }) => [activity, id]));
districtReplacements.set('deema-salt-sort', 'flats');

function activitySize(activity: FieldActivity) {
  if ('gates' in activity) return activity.gates.length;
  switch (activity.mode) {
    case 'route': return activity.stations.length;
    case 'puzzle': return activity.sequence.length;
    case 'sorting': return activity.samples.length;
    case 'tracking': return activity.tracks.length;
    case 'practice': return activity.targets.length;
  }
}

export function activityStatus(field: FieldState) {
  const current = field.activeTrial;
  if (!current) return null;
  const activity = fieldActivitiesById.get(current.id);
  if (!activity) return null;
  const { nextGate, startedTick } = current;
  const step = nextGate + 1;
  let hint = activity.instructions;
  if ('gates' in activity && startedTick !== null) {
    hint = activity.gates[nextGate]?.landing ? 'Land on the marked perch.' : 'Aim for the next brass gate.';
  }
  if (activity.mode === 'route') hint = activity.stations[nextGate]?.hint ?? hint;
  if (activity.mode === 'sorting') {
    const sample = activity.samples[nextGate];
    if (sample) hint = `${sample.name}. ${sample.clue}`;
  }
  if (activity.mode === 'practice') {
    const spell = activity.targets[nextGate]?.spell.replaceAll('-', ' ');
    if (spell) hint = `Hit the marked target with ${spell}.`;
  }
  return { activity, step, total: activitySize(activity), hint, startedTick };
}

function begin(world: RoamSnapshot, activity: FieldActivity) {
  if (activity.mode === 'horse' || activity.mode === 'driver') {
    const mount = activity.mode === 'horse' ? world.vehicles.horse : world.vehicles.cart;
    if (Math.hypot(world.player.x - mount.x, world.player.z - mount.z) > 14) {
      const vehicle = activity.mode === 'horse' ? 'horse' : 'cart';
      return { ...world, notice: `Bring your ${vehicle} to the course, then step down to start.` };
    }
  }
  return {
    ...world,
    field: { ...world.field, activeTrial: { id: activity.id, nextGate: 0, startedTick: 'gates' in activity ? null : world.tick } },
    notice: activity.instructions,
  };
}

export function advanceActivityStage(world: RoamSnapshot, activity: FieldActivity, notice?: string): RoamSnapshot {
  const current = world.field.activeTrial;
  if (!current || current.id !== activity.id) return world;
  const now = current.startedTick ?? world.tick;
  const nextGate = current.nextGate + 1;
  if (nextGate < activitySize(activity)) {
    return {
      ...world, notice: notice ?? null,
      field: { ...world.field, activeTrial: { ...current, nextGate, startedTick: now } },
    };
  }
  const duration = Math.max(1, world.tick - now);
  const best = world.field.bestTimes[activity.id];
  return emitSound({
    ...world, field: { ...world.field, activeTrial: null, bestTimes: {
      ...world.field.bestTimes, [activity.id]: Math.min(best ?? duration, duration),
    } },
    notice: activity.completion ?? `Finished ${activity.name} in ${(duration / 60).toFixed(1)} seconds.`,
  }, 'field-activity');
}

function answerChime(world: RoamSnapshot, activity: Extract<FieldActivity, { mode: 'puzzle' }>, choice: FieldChoice) {
  if (choice.id === 'low' || choice.id === 'middle' || choice.id === 'high') {
    world = emitSound(world, `field-chime-${choice.id}`, choice);
  }
  const active = world.field.activeTrial;
  if (!active) return world;
  if (activity.sequence[active.nextGate] === choice.id) return advanceActivityStage(world, activity, `${choice.name} rings clearly.`);
  const nextGate = Number(choice.id === activity.sequence[0]);
  return {
    ...world, field: { ...world.field, activeTrial: { ...active, nextGate } },
    notice: `The canyon echoes out of order. ${nextGate ? 'You’ve started again with the low note.' : 'Start again with the low note.'}`,
  };
}

function answerSalt(world: RoamSnapshot, activity: Extract<FieldActivity, { mode: 'sorting' }>, choice: FieldChoice) {
  const sample = activity.samples[world.field.activeTrial?.nextGate ?? 0];
  if (sample?.tray !== choice.id) return { ...world, notice: `The ${choice.name.toLowerCase()} is for a different texture. ${sample?.clue ?? ''}` };
  return advanceActivityStage(world, activity, `${sample.name} sorted. Read the next sample.`);
}

export function activeActivityAction(world: RoamSnapshot): FieldAction | null {
  const state = activityStatus(world.field);
  if (!state) return null;
  const { activity, step } = state;
  if (activity.mode === 'puzzle' || activity.mode === 'sorting') {
    let found: FieldAction | null = null;
    for (const choice of activity.choices) {
      const apply = activity.mode === 'puzzle'
        ? (current: RoamSnapshot) => answerChime(current, activity, choice)
        : (current: RoamSnapshot) => answerSalt(current, activity, choice);
      found = nearer(found, fieldAction(world, choice, `${activity.id}:${choice.id}`,
        activity.mode === 'puzzle' ? `Ring ${choice.name.toLowerCase()}` : `Use ${choice.name.toLowerCase()}`, apply, 1.65));
    }
    return found;
  }
  if (activity.mode === 'route') {
    const target = activity.stations[step - 1];
    if (!target) return null;
    const { cart } = world.vehicles;
    const waiting = target.requiresCart && (Math.hypot(cart.x - target.x, cart.z - target.z) > 6 || cart.speed > .42);
    return fieldAction(world, target, `${activity.id}:${step}`, waiting ? 'Check the cart bay' : target.label, (current) =>
      waiting ? { ...current, notice: 'Bring your cart beside the scale. Brake and step down before weighing it.' }
        : advanceActivityStage(current, activity, target.confirmation), 1.85);
  }
  if (activity.mode !== 'tracking') return null;
  const clue = activity.tracks[step - 1];
  if (!clue) return null;
  return fieldAction(world, clue, `track-${step}`, 'Read the fresh tracks',
    (current) => advanceActivityStage(current, activity, clue.text));
}

export function startActivityAction(world: RoamSnapshot): FieldAction | null {
  let found: FieldAction | null = null;
  for (const activity of FIELD_ACTIVITIES) {
    const replacement = districtReplacements.get(activity.id);
    if (replacement && world.district?.runs[replacement] && !world.district.allowLegacyTrials) continue;
    const site = fieldSitesById.get(activity.siteId);
    if (!site) continue;
    const active = world.field.activeTrial;
    const label = active?.id === activity.id ? `Restart ${activity.name}` : `Start ${activity.name}`;
    found = nearer(found, fieldAction(world, site, `start-${activity.id}`, label, (current) => begin(current, activity)));
  }
  return found;
}

function insideGate(world: RoamSnapshot, activity: FieldTravel, step: number) {
  const gate = activity.gates[step];
  const { player } = world;
  return !!gate && world.zone === 'basin' && player.ride === (gate.landing ? 'foot' : activity.mode)
    && Math.hypot(gate.x - player.x, gate.z - player.z) < gate.radius
    && Math.abs(player.y - gate.y) < (gate.landing ? .85 : activity.mode === 'flight' ? gate.radius : 2.75);
}

export function advanceActivity(world: RoamSnapshot, previous: RoamSnapshot) {
  const active = world.field.activeTrial;
  if (!active) return world;
  const activity = fieldActivitiesById.get(active.id);
  if (!activity) return world;
  if (activity.limit !== null && active.startedTick !== null && world.tick - active.startedTick > activity.limit * 60) {
    return { ...world, notice: `${activity.name} timed out. Return to the start to try again.`,
      field: { ...world.field, activeTrial: null } };
  }
  if (!('gates' in activity) || !insideGate(world, activity, active.nextGate)
    || insideGate(previous, activity, active.nextGate)) return world;
  return advanceActivityStage(world, activity, `Gate ${active.nextGate + 1} of ${activity.gates.length}.`);
}
