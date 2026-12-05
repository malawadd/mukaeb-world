export const storyStages = ['opening', 'childhood', 'complete'] as const;
export type StoryStage = typeof storyStages[number];
export type StoryProgress = StoryStage | 'legacy' | null;
export type StoryMilestone = 'childhood' | 'complete';

export function isStoryStage(value: unknown): value is StoryStage {
  return storyStages.some((stage) => stage === value);
}

export function advanceStory(current: StoryProgress, milestone: StoryMilestone): StoryStage {
  if (current === 'complete' || current === milestone) return current;
  if ((current === 'opening' && milestone === 'childhood') || (current === 'childhood' && milestone === 'complete')) return milestone;
  throw new Error('This story checkpoint is unavailable.');
}
