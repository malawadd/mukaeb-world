import { adventureStudies } from './adventure';
import { playerAttackStudies } from './attacks';
import { enemyStudies } from './enemies';
import { feedbackStudies, materialStudies } from './feedback';
import { magicUtilityStudies, playableSpellStudies } from './magic';
import type { Family, Study } from './model';

export const vfxGroups: readonly { id: Family; label: string; studies: readonly Study[] }[] = [
  { id: 'spells', label: 'Playable spells', studies: playableSpellStudies },
  { id: 'magic', label: 'Magic utility', studies: magicUtilityStudies },
  { id: 'attacks', label: 'Player attacks', studies: playerAttackStudies },
  { id: 'enemies', label: 'Enemies and wildlife', studies: enemyStudies },
  { id: 'feedback', label: 'Combat feedback', studies: feedbackStudies },
  { id: 'materials', label: 'Material impacts', studies: materialStudies },
  { id: 'adventure', label: 'Adventure feedback', studies: adventureStudies },
];

export const vfxStudies = vfxGroups.flatMap(({ studies }) => studies);
const index = new Map(vfxStudies.map((study) => [study.id, study]));
export function getStudy(id: string) {
  const study = index.get(id);
  if (!study) throw new Error(`Unknown VFX study ${id}`);
  return study;
}
