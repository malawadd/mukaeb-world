import { useEffect, useState } from 'react';
import { classicLook, readEnvironmentLook, type EnvironmentLook } from './environment';
import type { ExperimentalLevel } from './sceneTypes';

export type BasinPreferences = { muted: boolean; reduced: boolean; experimental: ExperimentalLevel; environment: EnvironmentLook };
const key = 'mukaeb-world:windscar-preferences:v1';
const initial: BasinPreferences = { muted: false, reduced: false, experimental: 0, environment: classicLook };

function load(): BasinPreferences {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    return {
      muted: saved?.muted === true,
      reduced: saved?.reduced === true,
      experimental: saved?.experimental === 1 || saved?.experimental === 2 || saved?.experimental === 3 ? saved.experimental : 0,
      environment: readEnvironmentLook(saved?.environment),
    };
  } catch { return initial; }
}

export function useBasinPreferences() {
  const [value, change] = useState(load);
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { /* The current selection remains usable in this visit. */ }
  }, [value]);
  return { value, change };
}
