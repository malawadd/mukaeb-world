import { isStorySlotId, type StorySlotId } from './model';

export type StoryRoute = { kind: 'slots' } | { kind: 'slot'; slot: StorySlotId; certificate: boolean };

export function storyRoute(hash: string): StoryRoute | null {
  const segments = /^#\/story(?:\/([1-3])(\/certificate)?)?\/?$/.exec(hash);
  if (segments) {
    const slot = Number(segments[1]);
    if (isStorySlotId(slot)) return { kind: 'slot', slot, certificate: Boolean(segments[2]) };
    return { kind: 'slots' };
  }
  return hash.startsWith('#/story/') ? { kind: 'slots' } : null;
}

export const storySlotPath = (slot: StorySlotId, certificate = false) => `#/story/${slot}${certificate ? '/certificate' : ''}`;
