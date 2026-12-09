import type { ButtonHTMLAttributes, PointerEvent } from 'react';
import type { HoldAction, RoamControls } from '../free-roam/input';

export const directions = [
  ['up', 'Move up', '▲'], ['left', 'Move left', '◀'], ['down', 'Move down', '▼'], ['right', 'Move right', '▶'],
] as const;

export function hold(controls: RoamControls, action: HoldAction): ButtonHTMLAttributes<HTMLButtonElement> {
  const release = (event: PointerEvent<HTMLButtonElement>) => controls.release(event.pointerId);
  return {
    onPointerDown(event) {
      if (event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      controls.hold(event.pointerId, action);
    },
    onPointerUp: release, onPointerCancel: release, onLostPointerCapture: release,
    onKeyDown(event) {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      controls.hold(`button-${action}`, action);
    },
    onKeyUp(event) { if (event.key === 'Enter' || event.key === ' ') controls.release(`button-${action}`); },
    onBlur() { controls.release(`button-${action}`); },
  };
}
