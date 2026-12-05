import { fieldSpellStudies } from './magicFields';
import { projectileStudy } from './magicProjectiles';
export { magicUtilityStudies } from './magicUtility';

export const playableSpellStudies = [
  projectileStudy('ember-bolt'), projectileStudy('frost-shard'), projectileStudy('clay-orb'), ...fieldSpellStudies,
];
