import { damageClips } from './damage';
import { defenseClips } from './defense';
import { groundClips } from './ground';
import { interactionClips } from './interaction';
import { magicClips } from './magic';
import { swordClips } from './sword';
import { traversalClips } from './traversal';
import type { Clip } from './model';

export const animationGroups: readonly { id: string; label: string; clips: readonly Clip[] }[] = [
  { id: 'ground', label: 'Ground movement', clips: groundClips },
  { id: 'traversal', label: 'Traversal', clips: traversalClips },
  { id: 'sword', label: 'Sword', clips: swordClips },
  { id: 'defense', label: 'Defense and evasion', clips: defenseClips },
  { id: 'damage', label: 'Damage and recovery', clips: damageClips },
  { id: 'magic', label: 'Magic', clips: magicClips },
  { id: 'interaction', label: 'Interaction', clips: interactionClips },
];

export const animationClips = animationGroups.flatMap(({ clips }) => clips);
const byId = new Map(animationClips.map((clip) => [clip.id, clip]));
export const getClip = (id: string) => byId.get(id);
