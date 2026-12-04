import type { MukaebAppearance } from '../character/appearance';

export interface ProfileState {
  appearance: MukaebAppearance | null;
  ready: boolean;
  error: string | null;
  storageWarning: string | null;
}

export interface Profile extends ProfileState {
  mode: 'browser' | 'spacetime';
  save: (appearance: MukaebAppearance) => Promise<void>;
  retry: () => void;
}
