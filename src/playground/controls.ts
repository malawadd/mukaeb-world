import { useEffect, useMemo } from 'react';
import type { WorldInput } from './world';

export type Direction = 'up' | 'down' | 'left' | 'right';
const directions: Record<string, Direction> = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};

function makeControls() {
  const keyboard = new Set<string>();
  const pointers = new Map<number, Direction>();
  let pendingInteract = false;

  function clear() {
    keyboard.clear();
    pointers.clear();
    pendingInteract = false;
  }

  return {
    clear,
    hold(code: string) { keyboard.add(code); },
    release(code: string) { keyboard.delete(code); },
    point(id: number, direction: Direction) { pointers.set(id, direction); },
    unpoint(id: number) { pointers.delete(id); },
    interact() { pendingInteract = true; },
    read(): WorldInput {
      const pressed = new Set<Direction>(pointers.values());
      for (const code of keyboard) pressed.add(directions[code]);
      const input = {
        x: Number(pressed.has('right')) - Number(pressed.has('left')),
        z: Number(pressed.has('down')) - Number(pressed.has('up')),
        interact: pendingInteract,
      };
      pendingInteract = false;
      return input;
    },
  };
}

export type GameControls = ReturnType<typeof makeControls>;

export function useControls(available: boolean, dialogue: boolean) {
  const controls = useMemo(makeControls, []);

  useEffect(() => {
    if (!available) { controls.clear(); return; }

    function down(event: KeyboardEvent) {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.target instanceof HTMLElement && event.target.matches('input, textarea, select, [contenteditable]')) return;
      if (directions[event.code]) {
        event.preventDefault();
        controls.hold(event.code);
      }
      if (!event.repeat && (event.code === 'KeyE' || (event.code === 'Escape' && dialogue))) {
        event.preventDefault();
        controls.interact();
      }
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
    };
  }, [available, controls, dialogue]);

  return controls;
}
