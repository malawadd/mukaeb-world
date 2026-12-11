import { useEffect, useMemo } from 'react';
import { SPELLS } from './sim/spells/catalog';
import type { SpellId } from './sim/spells/types';
import type { RoamInput } from './sim/types';

export type HoldAction = 'up' | 'down' | 'left' | 'right' | 'run' | 'ascend' | 'descend';
export type TapAction = 'interact' | 'launch' | 'attack' | 'cast' | 'hand';
const heldKeys: Partial<Record<string, HoldAction>> = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'run', ShiftRight: 'run', Space: 'ascend', KeyC: 'descend',
};
const tapKeys: Partial<Record<string, TapAction>> = { KeyE: 'interact', KeyF: 'launch', KeyJ: 'attack', KeyK: 'cast', KeyL: 'hand' };

function createControls() {
  const held = new Map<string | number, HoldAction>();
  const tapped = new Set<TapAction>();
  let selected: SpellId | undefined;
  function clearActions() { tapped.clear(); selected = undefined; }
  return {
    hold: (id: string | number, action: HoldAction) => held.set(id, action),
    release: (id: string | number) => held.delete(id),
    tap: (action: TapAction) => tapped.add(action),
    selectSpell: (spell: SpellId) => { selected = spell; },
    prepareViewSwitch() {
      for (const id of held.keys()) if (typeof id === 'number' || id.startsWith('button-')) held.delete(id);
      clearActions();
    },
    clear() { held.clear(); clearActions(); },
    read(): RoamInput {
      const actions = new Set(held.values());
      const input = {
        x: Number(actions.has('right')) - Number(actions.has('left')),
        z: Number(actions.has('down')) - Number(actions.has('up')),
        run: actions.has('run'), ascend: actions.has('ascend'), descend: actions.has('descend'),
        interact: tapped.has('interact'), launch: tapped.has('launch'), attack: tapped.has('attack'), cast: tapped.has('cast'),
        selectSpell: selected, hand: tapped.has('hand'),
      };
      clearActions();
      return input;
    },
  };
}

export type RoamControls = ReturnType<typeof createControls>;

export function useRoamControls(enabled: boolean, dialogue: boolean, flying: boolean, ready = enabled) {
  const controls = useMemo(createControls, []);

  useEffect(() => {
    if (!enabled) { controls.clear(); return; }

    function keydown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof HTMLElement && event.target.matches('input, select, textarea, [contenteditable]')) return;
      if (ready && !event.repeat && /^Digit[1-6]$/.test(event.code)) {
        event.preventDefault();
        controls.selectSpell(SPELLS[Number(event.code.slice(5)) - 1].id);
        return;
      }
      const hold = heldKeys[event.code];
      if (hold && (event.code !== 'Space' || flying)) {
        event.preventDefault();
        controls.hold(event.code, hold);
      }
      const tap = event.code === 'Escape' && dialogue ? 'interact' : tapKeys[event.code];
      if (ready && tap && !event.repeat) {
        event.preventDefault();
        controls.tap(tap);
      }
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
    };
  }, [controls, dialogue, enabled, flying, ready]);

  return controls;
}
