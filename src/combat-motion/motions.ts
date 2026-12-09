import { getClip, animationGroups } from '../character/animations/catalog';
import type { Clip } from '../character/animations/model';

const footworkIds = [
  'walk-start', 'walk', 'run', 'sprint', 'brake', 'pivot', 'strafe-left', 'strafe-right',
  'backpedal', 'jump-takeoff', 'jump-airborne', 'land-soft',
];

function requireClip(id: string) {
  const clip = getClip(id);
  if (!clip) throw new Error(`Missing combat motion ${id}`);
  return clip;
}

const combatGroups = ['sword', 'defense', 'magic', 'damage'];
const groups = animationGroups.filter(({ id }) => combatGroups.includes(id));

export type CombatMotion = { id: string; label: string; group: string; clip: Clip };
const entry = (group: string, clip: Clip): CombatMotion => ({ id: clip.id, label: clip.label, group, clip });

export const combatMotions = [
  ...groups.flatMap(({ id, label, clips }) => [...clips, ...(id === 'sword' ? [requireClip('punch')] : [])]
    .map((clip) => entry(id === 'sword' ? 'Sword and unarmed' : label, clip))),
  ...footworkIds.map((id) => entry('Footwork', requireClip(id))),
];

const byId = new Map(combatMotions.map((motion) => [motion.id, motion]));
export const getCombatMotion = (id: string) => byId.get(id);
