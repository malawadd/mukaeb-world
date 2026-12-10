import { useSyncExternalStore } from 'react';

export type GraphicsMode = 'auto' | 'low' | 'high';
type Tier = Exclude<GraphicsMode, 'auto'>;
const storageKey = 'mukaeb-world:graphics-quality:v1';
const listeners = new Set<() => void>();

function readMode(): GraphicsMode {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === 'low' || saved === 'high') return saved;
  } catch { /* Storage may be blocked. Keep the preference in memory. */ }
  return 'auto';
}

function initialTier(): Tier {
  if (typeof navigator === 'undefined') return 'high';
  const { hardwareConcurrency: cores, deviceMemory: memory } = navigator as Navigator & { deviceMemory?: number };
  if ((cores > 0 && cores <= 4) || (memory && memory <= 4)) return 'low';
  return 'high';
}

let mode = readMode();
let automatic = initialTier();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function setGraphicsMode(next: GraphicsMode) {
  mode = next;
  if (next === 'auto') automatic = initialTier();
  try { localStorage.setItem(storageKey, next); }
  catch { /* The selected mode still applies for this page. */ }
  listeners.forEach(listener => listener());
}

export function graphicsTier(): Tier {
  return mode === 'auto' ? automatic : mode;
}

export function useGraphicsTier() {
  return useSyncExternalStore(subscribe, graphicsTier);
}

export function useGraphicsMode() {
  return useSyncExternalStore(subscribe, () => mode);
}

// Sample actual gameplay frames. A one-way fallback avoids repeated renderer
// rebuilds when the lighter effects bring the frame rate back up.
export function createQualityMonitor() {
  let last: number | undefined;
  let start = 0;
  let frames = 0;
  let slowWindows = 0;
  return (now: number) => {
    if (mode !== 'auto' || automatic === 'low') {
      last = undefined;
      return;
    }
    if (last === undefined || now - last > 1000) {
      start = now + 2000;
      frames = slowWindows = 0;
    }
    last = now;
    if (now <= start) return;
    frames++;
    const elapsed = now - start;
    if (elapsed < 3000) return;
    slowWindows = frames * 1000 / elapsed < 26 ? slowWindows + 1 : 0;
    start = now;
    frames = 0;
    if (slowWindows === 2) {
      automatic = 'low';
      listeners.forEach(listener => listener());
    }
  };
}
