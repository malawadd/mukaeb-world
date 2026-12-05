import type { Clip } from './model';

export const CELL = 256;
export const PAGE_ROWS = 8;
export const CAMERA_ELEVATION = .76;
export const CAMERA_WORLD_HEIGHT = 8;
export const CAMERA_TARGET_Y = 2.4;
export const PIVOT = {
  x: CELL / 2,
  y: (.5 + CAMERA_TARGET_Y * Math.cos(CAMERA_ELEVATION) / CAMERA_WORLD_HEIGHT) * CELL,
};
export const DIRECTIONS = Array.from({ length: 8 }, (_, index) => index);
export const directionYaw = (index: number) => index * Math.PI / 4;

export function actorSampleFrames(clip: Pick<Clip, 'frames' | 'playback' | 'cues'>): number[] {
  const end = clip.frames - (clip.playback === 'loop' ? 1 : 0);
  const samples = new Set<number>();
  for (let frame = 0; frame <= end; frame += 2) samples.add(frame);
  if (clip.playback !== 'loop') samples.add(end);
  for (const { frame } of clip.cues) if (frame <= end) samples.add(frame);
  return [...samples].sort((a, b) => a - b);
}
