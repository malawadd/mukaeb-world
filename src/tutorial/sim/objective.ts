import { FATHER_HEALTH } from './sword';
import type { TutorialState } from './types';

export type TutorialObjective = { title: string; detail: string; current: number; total: number; hint: string };

export function tutorialObjective(world: TutorialState): TutorialObjective {
  const { stage, progress, blocks, lesson } = world;
  switch (stage) {
    case 'approach':
    case 'dialogue':
      return lesson === 'sword'
        ? { title: 'Talk to Dad', detail: 'Find Dad on the east training ground.', current: 0, total: 0, hint: 'Follow the path past the well.' }
        : { title: 'Talk to Mom', detail: 'Find Mom at the west casting ground.', current: 0, total: 0, hint: 'Follow the path along the front porch.' };
    case 'strike':
      return { title: 'Strike the practice dummy', detail: 'Land two clean swings.', current: progress, total: 2,
        hint: 'Get within sword reach, face the dummy, then swing.' };
    case 'guard':
      return { title: 'Block Dad’s swing', detail: 'Block two attacks.', current: blocks, total: 2,
        hint: 'Face Dad and hold Guard as he raises his sword.' };
    case 'spar':
      return { title: 'Spar with Dad', detail: `Land three clean hits and block once. ${Math.min(1, blocks)} / 1 blocks.`,
        current: progress, total: FATHER_HEALTH, hint: 'Block the windup and strike during Dad’s recovery.' };
    case 'ember':
      return { title: 'Light the practice brazier', detail: 'Select Ember Bolt and hit the brazier.', current: progress, total: 1,
        hint: 'Walk to the chalk line and face the brazier before you cast.' };
    case 'frost':
      return { title: 'Slow the moving target', detail: 'Select Frost Shard and hit the runner.', current: progress, total: 1,
        hint: 'Aim where the runner will be after your cast winds up.' };
    case 'focus':
      return { title: 'Restore your Focus', detail: 'Walk to the rest stone and interact.', current: progress, total: 1,
        hint: 'Each spell spends Focus. The rest stone refills it.' };
    case 'lantern':
      return { title: 'Light the courtyard lantern', detail: 'Find a clear angle and cast Ember Bolt.', current: progress, total: 1,
        hint: 'Face the lantern from the marked casting spot.' };
    case 'practice':
      return lesson === 'sword'
        ? { title: 'Free spar', detail: 'Spar with Dad and practice guarding.', current: progress, total: 0, hint: 'Retry to restore both health bars.' }
        : { title: 'Free casting', detail: 'Try any spell on the practice targets.', current: 0, total: 0,
          hint: world.magic.selected === 'clay-orb' ? 'Lob Clay Orb from the marked tile toward the far target.'
            : 'The rest stone refills Focus.' };
    case 'debrief':
    case 'complete':
      return { title: 'Lesson complete', detail: '', current: 0, total: 0, hint: '' };
  }
}
