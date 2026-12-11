import type { PointerEvent } from 'react';
import type { Controls } from './controls';
import ui from './game.module.css';

const actions = [
  ['sword', 'J', 'Sword'], ['gear', 'K', 'Hand'], ['special', 'L', 'Special'], ['dash', 'Space', 'Dash'],
] as const;

export function Pad({ controls, active, cooldown, charge }: {
  controls: Controls; active: boolean; cooldown: number; charge: number;
}) {
  function move(event: PointerEvent<HTMLDivElement>) {
    const pad = event.currentTarget;
    if (!active || !pad.hasPointerCapture(event.pointerId)) return;
    const box = pad.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - .5;
    const z = (event.clientY - box.top) / box.height - .5;
    const length = Math.hypot(x, z);
    const k = .31 / Math.max(.31, length);
    pad.style.setProperty('--x', (x * 100 * k) + '%');
    pad.style.setProperty('--z', (z * 100 * k) + '%');
    if (length < .063) controls.move(0, 0);
    else controls.move(x / length, z / length);
  }
  function release(event: PointerEvent<HTMLDivElement>) {
    controls.move(0, 0);
    event.currentTarget.style.removeProperty('--x');
    event.currentTarget.style.removeProperty('--z');
  }
  return <>
    <div className={ui.stick} role="group" aria-label="Movement pad"
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }} onPointerMove={move} onLostPointerCapture={release}>
      <span>WASD</span>
    </div>
    <div className={ui.actions} role="group" aria-label="Combat actions">
      {actions.map(([key, shortcut, label]) => {
        const locked = key === 'special' && charge < 100 || key === 'dash' && cooldown > 0;
        return <button key={key} type="button" disabled={!active || locked} aria-label={label}
          data-key={key} onPointerDown={event => {
            if (event.button !== 0) return;
            event.preventDefault();
            controls.press(key);
          }} onClick={event => { if (!event.detail) controls.press(key); }}>
          <kbd>{shortcut}</kbd>
          <span>{key === 'special' && locked ? charge + '%' : key === 'dash' && locked ? cooldown.toFixed(1) : label}</span>
        </button>;
      })}
    </div>
  </>;
}
