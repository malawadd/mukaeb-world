import { useState } from 'react';
import { isAppearance, parseAppearance, type MukaebAppearance } from '../character/appearance';
import type { Profile, ProfileState } from './types';

const storageKey = 'mukaeb-world:appearance:v1';
const storageWarning = 'Browser storage is unavailable. Your Mukaeb will be saved until you reload this page.';
let sessionAppearance: MukaebAppearance | null = null;

function readBrowserProfile(): ProfileState {
  const state = { appearance: sessionAppearance, ready: true, error: null, storageWarning: null };
  try {
    const stored = window.localStorage.getItem(storageKey);
    if (sessionAppearance || stored === null) return state;

    let parsed: unknown;
    try {
      parsed = JSON.parse(stored);
    } catch {
      return state;
    }
    return { ...state, appearance: isAppearance(parsed) ? parsed : null };
  } catch {
    return { ...state, storageWarning };
  }
}

export function useBrowserProfile(): Profile {
  const [state, setState] = useState(readBrowserProfile);

  async function save(appearance: MukaebAppearance) {
    if (!isAppearance(appearance)) throw new Error('This Mukaeb appearance is invalid.');
    sessionAppearance = parseAppearance(appearance);

    let warning = null;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(sessionAppearance));
    } catch {
      warning = storageWarning;
    }
    setState({ appearance: sessionAppearance, ready: true, error: null, storageWarning: warning });
  }

  return { ...state, mode: 'browser', save, retry: () => setState(readBrowserProfile()) };
}
