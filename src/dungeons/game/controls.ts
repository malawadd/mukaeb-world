import { createTrialAudio } from '../../combat-motion/trialAudio';
import type { Action, GameState, Input } from './model';

const keys: Partial<Record<string, Action>> = {
  KeyJ: 'sword', KeyK: 'gear', KeyL: 'special', Space: 'dash',
};
const axes: Partial<Record<string, [number, number]>> = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyD: [1, 0], ArrowRight: [1, 0], KeyA: [-1, 0], ArrowLeft: [-1, 0],
};

export function createControls() {
  const audio = createTrialAudio();
  const active = new Set<string>();
  const buffered: Action[] = [];
  let stick = { x: 0, z: 0 };
  let sound = true;
  let begun = false;
  function resume() {
    if (sound) audio.resume();
    begun = true;
  }
  function press(action: Action) {
    resume();
    if (action === 'dash') buffered.length = 0;
    if (buffered.length < 3) buffered.push(action);
  }
  function clear() {
    active.clear();
    buffered.length = 0;
    stick = { x: 0, z: 0 };
  }
  return {
    press, clear,
    reset(start: boolean) { clear(); begun = start; },
    started() { return begun; },
    move(x: number, z: number) {
      if (x || z) resume();
      stick = { x, z };
    },
    setSound(value: boolean) {
      sound = value;
      if (sound) audio.resume();
    },
    read(): Input {
      let { x, z } = stick;
      for (const key of active) {
        const change = axes[key]!;
        x += change[0]; z += change[1];
      }
      return { x, z, action: buffered.shift() };
    },
    sounds(s: GameState, before: { pattern: GameState['pattern']; move: GameState['move']; time: number }) {
      if (!sound) return;
      if (s.pattern && before.pattern !== s.pattern) audio.play('tell');
      if (s.move && before.move !== s.move) audio.play('cut');
      for (const fx of s.sparks) {
        if (fx.age > s.time - before.time + 1e-6) continue;
        audio.play(fx.kind === 'hit' || fx.kind === 'hurt' ? fx.kind : fx.kind === 'dodge' ? 'evade' : 'parry');
      }
    },
    listen(activeRound: boolean, pause: () => void) {
      const down = (event: KeyboardEvent) => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
        const { code } = event;
        if (code === 'Escape' || code === 'KeyP') {
          if (!event.repeat) pause();
          return;
        }
        if (!activeRound || !keys[code] && !axes[code]) return;
        if (code === 'Space' && event.target instanceof HTMLButtonElement &&
          event.target.matches(':focus-visible')) return;
        event.preventDefault();
        if (event.repeat) return;
        if (keys[code]) press(keys[code]);
        else {
          resume();
          active.add(code);
        }
      };
      const up = (event: KeyboardEvent) => active.delete(event.code);
      const hidden = () => {
        clear();
        if (document.hidden && activeRound && begun) pause();
      };
      window.addEventListener('keydown', down);
      window.addEventListener('keyup', up);
      window.addEventListener('blur', clear);
      document.addEventListener('visibilitychange', hidden);
      return () => {
        window.removeEventListener('keydown', down);
        window.removeEventListener('keyup', up);
        window.removeEventListener('blur', clear);
        document.removeEventListener('visibilitychange', hidden);
        clear();
      };
    },
    dispose() { clear(); audio.destroy(); },
  };
}

export type Controls = ReturnType<typeof createControls>;
