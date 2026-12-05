import { cueWindows } from './cues';

const captions = [
  [1.15, 5.75, '[Evening wind at the window]'],
  [8.85, 13.2, '[Linen rustles. The mother breathes deeply.]'],
  [cueWindows.firstCry[0], 19.15, '[A newborn takes a breath, then cries softly.]'],
  [20.5, 24.9, '[The room grows quiet. A gentle melody begins.]'],
  [cueWindows.footsteps[0], 38.35, '[Footsteps hurry across the stone floor.]'],
  [45.42, 50.72, '[Cloth rustles as the family embraces.]'],
  [cueWindows.courtyard[0], cueWindows.courtyard[1], '[Morning birds and a breeze in the courtyard]'],
] as const;

export function originCaptionAt(seconds: number) {
  return captions.find(([from, to]) => seconds >= from && seconds < to)?.[2] ?? null;
}
