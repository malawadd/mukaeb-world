import { useEffect, useState } from 'react';
import { isAppearance, parseAppearance, type MukaebAppearance } from '../character/appearance';
import { advanceStory as advance, isStoryStage, type StoryMilestone, type StoryStage } from './storyProgress';
import type { Profile, ProfileState } from './types';
import { useBrowserStorySlots } from './browserStorySlots';

const legacyKey = 'mukaeb-world:appearance:v1';
const storageKey = 'mukaeb-world:profile:v2';
const storageWarning = 'Browser storage is unavailable. Your Mukaeb will be saved until you reload this page.';
type SavedProfile = { appearance: MukaebAppearance; story: StoryStage | 'legacy' };
let session: SavedProfile | null = null;
let memoryOnly = false;

function parse(value: string | null): unknown {
  try { return value === null ? null : JSON.parse(value); }
  catch { return null; }
}

function snapshot(profile: SavedProfile | null, warning: string | null = null): ProfileState {
  return { appearance: profile?.appearance ?? null, story: profile?.story ?? null, ready: true, error: null, storageWarning: warning };
}

function readBrowserProfile(): ProfileState {
  if (memoryOnly) return snapshot(session, storageWarning);
  try {
    const record = parse(localStorage.getItem(storageKey));
    if (record && typeof record === 'object' && 'appearance' in record && 'story' in record && isAppearance(record.appearance)
      && (record.story === 'legacy' || isStoryStage(record.story))) {
      session = { appearance: record.appearance, story: record.story };
    } else {
      const appearance = parse(localStorage.getItem(legacyKey));
      session = isAppearance(appearance) ? { appearance, story: 'legacy' } : null;
    }
    return snapshot(session);
  } catch {
    memoryOnly = true;
    return snapshot(session, storageWarning);
  }
}

function store(profile: SavedProfile): ProfileState {
  session = profile;
  try {
    localStorage.setItem(storageKey, JSON.stringify(profile));
    memoryOnly = false;
  } catch { memoryOnly = true; }
  return snapshot(profile, memoryOnly ? storageWarning : null);
}

export function useBrowserProfile(): Profile {
  const [state, setState] = useState(readBrowserProfile);
  const { slotStorageWarning, ...slots } = useBrowserStorySlots(state);
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (!event.key || event.key === storageKey || event.key === legacyKey) setState(readBrowserProfile());
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  async function save(appearance: MukaebAppearance) {
    if (!isAppearance(appearance)) throw new Error('This Mukaeb appearance is invalid.');
    const current = readBrowserProfile();
    setState(store({ appearance: parseAppearance(appearance), story: current.story ?? 'opening' }));
  }

  async function advanceStory(milestone: StoryMilestone) {
    const current = readBrowserProfile();
    if (!current.appearance) throw new Error('Save your Mukaeb before starting the story.');
    const story = advance(current.story, milestone);
    setState(store({ appearance: current.appearance, story }));
  }

  return { ...state, ...slots, storageWarning: slotStorageWarning ?? state.storageWarning,
    mode: 'browser', save, advanceStory, retry: () => setState(readBrowserProfile()) };
}
