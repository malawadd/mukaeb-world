import type { MukaebAppearance } from '../character/appearance';
import type { Clip, EffectId } from '../character/animations/model';

export type PreviewView = 'sprites' | 'mesh';

export type PreviewFrame = {
  clip: Clip;
  frame: number;
  direction: number;
  effect?: EffectId;
};

export type PreviewRenderer = {
  draw: (frame: PreviewFrame) => void;
  destroy: () => void;
};

export type MountPreview = (
  host: HTMLElement,
  appearance: MukaebAppearance,
  onUnavailable: () => void,
) => Promise<PreviewRenderer>;
