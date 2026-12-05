import type { MukaebAppearance } from '../character/appearance';
import type { StoryMilestone, StoryProgress } from './storyProgress';
import type { StoryCertificate, StoryCertificateInput, StoryCertificatePolicy, StoryCheckpoint, StorySlot, StorySlotId } from '../story/model';

export type SealPreviewCharacter = { id: string; appearance: MukaebAppearance; certificate: StoryCertificate };
export type SealPreviewProfile = {
  enabled: boolean;
  characters: readonly SealPreviewCharacter[];
  create: (requestId: string, appearance: MukaebAppearance, input: StoryCertificateInput) => Promise<void>;
  rename: (id: string, requestId: string, input: StoryCertificateInput) => Promise<void>;
};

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
  storySlots: readonly StorySlot[];
  certificatePolicy: StoryCertificatePolicy | null;
  prepareSlots: () => Promise<void>;
  saveSlot: (slot: StorySlotId, appearance: MukaebAppearance) => Promise<void>;
  advanceSlot: (slot: StorySlotId, target: StoryCheckpoint) => Promise<void>;
  signCertificate: (slot: StorySlotId, input: StoryCertificateInput) => Promise<void>;
  sealPreview?: SealPreviewProfile;
}
