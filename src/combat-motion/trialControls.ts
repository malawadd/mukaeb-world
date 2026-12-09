import { useEffect, useMemo } from 'react';
import type { TrialInput } from './trialSim';

export type TrialHold = 'forward' | 'back' | 'left' | 'right' | 'guard';
export type TrialPress = 'attack' | 'dodge';
const holds: Partial<Record<string, TrialHold>> = {
  KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyL: 'guard',
};
const presses: Partial<Record<string, TrialPress>> = { KeyJ: 'attack', Space: 'dodge' };

function makeControls() {
  const held = new Map<string | number, TrialHold>();
  const pressed = new Set<TrialPress>();
  return {
    hold(id: string | number, action: TrialHold) { held.set(id, action); },
    release(id: string | number) { held.delete(id); },
    press(action: TrialPress) { pressed.add(action); },
    clear() { held.clear(); pressed.clear(); },
    read(): TrialInput {
      const active = new Set(held.values());
      const result = { forward: Number(active.has('forward')) - Number(active.has('back')),
        strafe: Number(active.has('right')) - Number(active.has('left')), guard: active.has('guard'),
        attack: pressed.has('attack'), dodge: pressed.has('dodge') };
      pressed.clear();
      return result;
    },
  };
}

export type TrialControls = ReturnType<typeof makeControls>;

export function useTrialControls(active: boolean) {
  const controls = useMemo(makeControls, []);
  useEffect(() => {
    if (!active) return;
    function down(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const element = event.target instanceof HTMLElement ? event.target : undefined;
      if (element?.closest('input, select, textarea, [contenteditable], a') || (event.code === 'Space' && element?.closest('button'))) return;
      const hold = holds[event.code], press = presses[event.code];
      if (!hold && !press) return;
      event.preventDefault();
      if (event.repeat) return;
      if (hold) controls.hold(event.code, hold);
      if (press) controls.press(press);
    }
    function up(event: KeyboardEvent) { controls.release(event.code); }
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', controls.clear);
    document.addEventListener('visibilitychange', controls.clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', controls.clear);
      document.removeEventListener('visibilitychange', controls.clear);
      controls.clear();
    };
  }, [active, controls]);
  return controls;
}
