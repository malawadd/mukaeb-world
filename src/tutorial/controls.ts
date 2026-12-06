import { useEffect, useMemo } from 'react';
import { SPELLS } from '../free-roam/sim/spells/catalog';
import type { SpellId } from '../free-roam/sim/spells/types';

export type HeldAction = 'north' | 'south' | 'west' | 'east' | 'guard' | 'run';
export type PressAction = 'interact' | 'attack' | 'cast' | 'aim';
const directions: Record<string, HeldAction | undefined> = {
  KeyW: 'north', ArrowUp: 'north', KeyS: 'south', ArrowDown: 'south',
  KeyA: 'west', ArrowLeft: 'west', KeyD: 'east', ArrowRight: 'east', KeyL: 'guard',
  ShiftLeft: 'run', ShiftRight: 'run',
};
const actions: Record<string, PressAction | undefined> = { KeyE: 'interact', KeyJ: 'attack', KeyK: 'cast' };

function createControls() {
  const held = new Map<string | number, HeldAction>();
  const pressed = new Set<PressAction>();
  let spell: SpellId | undefined;
  let enabled = false;
  let touchRun = false;
  return {
    hold(id: string | number, action: HeldAction) { if (enabled) held.set(id, action); },
    release(id: string | number) { held.delete(id); },
    press(action: PressAction) { if (enabled) pressed.add(action); },
    select(id: SpellId) { if (enabled) spell = id; },
    setTouchRun(value: boolean) { touchRun = value; },
    toggle(value: boolean) { enabled = value; if (!value) this.clear(); },
    clear() { held.clear(); pressed.clear(); spell = undefined; },
    read() {
      const active = new Set(held.values());
      const input = {
        x: Number(active.has('east')) - Number(active.has('west')),
        z: Number(active.has('south')) - Number(active.has('north')),
        guard: active.has('guard'), run: active.has('run') || touchRun,
        interact: pressed.has('interact'), attack: pressed.has('attack'), cast: pressed.has('cast'), aim: pressed.has('aim'), spell,
      };
      pressed.clear();
      spell = undefined;
      return input;
    },
  };
}

export type TutorialControls = ReturnType<typeof createControls>;

export function useTutorialControls(enabled: boolean) {
  const controls = useMemo(createControls, []);
  useEffect(() => { controls.toggle(enabled); }, [controls, enabled]);
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.repeat || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target instanceof HTMLElement && event.target.closest('dialog, input, select, textarea, [contenteditable]')) return;
      const direction = directions[event.code];
      const action = actions[event.code];
      const spell = /^Digit[1-6]$/.test(event.code) ? SPELLS[Number(event.code.slice(-1)) - 1] : undefined;
      if (!direction && !action && !spell) return;
      event.preventDefault();
      if (direction) controls.hold(event.code, direction);
      if (action) controls.press(action);
      if (spell) controls.select(spell.id);
    }
    function keyup(event: KeyboardEvent) { controls.release(event.code); }
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', controls.clear);
    document.addEventListener('visibilitychange', controls.clear);
    return () => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', controls.clear);
      document.removeEventListener('visibilitychange', controls.clear);
      controls.toggle(false);
    };
  }, [controls]);
  return controls;
}
