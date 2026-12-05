import type { MukaebAppearance } from '../character/appearance';
import type { StoryMilestone, StoryProgress } from './storyProgress';

export interface ProfileState {
  appearance: MukaebAppearance | null;
  story: StoryProgress;
  ready: boolean;
  error: string | null;
  storageWarning: string | null;
}

export interface Profile extends ProfileState {
  mode: 'browser' | 'spacetime';
  save: (appearance: MukaebAppearance) => Promise<void>;
  advanceStory: (milestone: StoryMilestone) => Promise<void>;
  retry: () => void;
}
