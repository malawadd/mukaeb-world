import { lastBowl, mealSites } from './lastBowl';
import { secondRoots, rootsSites } from './secondRoots';
import { shadeOnCredit, shadeSites } from './shadeOnCredit';
import { twoMarks, auditSites } from './twoMarks';
import type { QuestDefinition, QuestSite } from './questTypes';

export const residentQuestSites: readonly QuestSite[] = [...shadeSites, ...rootsSites, ...mealSites, ...auditSites];
export const residentQuests: readonly QuestDefinition[] = [shadeOnCredit, secondRoots, lastBowl, twoMarks];
