import { marshKeeper } from './marshQuest';
import { advance, chapter, type QuestDefinition, type QuestSite } from './questTypes';

export const marshFirstDrawBench: QuestSite = { id: 'marsh-first-draw-bench', label: 'Work the first-draw bench',
  x: 96.48, z: 1.25 };
export const marshFirstDrawBeds = [{ x: 92.55, z: 3.15 }, { x: 95.75, z: 3.15 }] as const;

export const marshFirstDrawQuest: QuestDefinition = {
  id: 'first-draw', title: 'The First Draw', entry: 'brief', requires: ['marshResolved'],
  summary: 'Test the landing’s water and commission a steady draw for the shoal shelter or the growers’ starter trays.',
  nodes: {
    brief: chapter('Talk to Yasra about the first working draw.', marshKeeper.id,
      'Opening the passage got the water here. I need to know what it does once it reaches the bed. The reed nursery needs a quiet edge. The feeder traps silt before the starter trays. The bench on the dry path controls both the gate and the outlet for the route we opened.',
      advance('inspect', 'Take the first-draw check', 'bench', 'Use the brass gauge just east of Yasra.')),
    bench: chapter('Test the open route at the brass gauge beside Yasra.', marshFirstDrawBench.id,
      'Use the turnout and read the sample from the active bed.',
      advance('record', 'Commission the first draw', 'done', 'Yasra posts the verified setting. The landing crew can start its production run.',
        { needs: ['firstDrawVerified'], sets: ['firstDrawCommissioned'] })),
  },
};
