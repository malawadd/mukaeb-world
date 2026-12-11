import { expect, it } from 'vitest';
import { sigils } from '../catalog';
import { distance, unit, type Input } from './model';
import { center, ready } from './trial';
import { createGame, stepGame } from './world';

// Steer from the actual entrance with the same normalized input as the touch pad.
// Returning to the gate after each objective avoids cutting through the outer ruins.
for (const id of sigils) it('walks the full ' + id + ' route with the starter hands', () => {
  const state = createGame(id, 'bare', false);
  let headingIn = true;
  for (let tick = 0; tick < 30 * 30 && state.mode === 'trial'; tick++) {
    if (distance(state.player, center) < .65) headingIn = false;
    const mark = state.marks.find(m => m.value < 1);
    const target = headingIn || !mark ? center : mark;
    const gap = distance(state.player, target);
    const input: Input = unit(target.x - state.player.x, target.z - state.player.z);
    if (target === mark) {
      if (id === 'gloves' && gap < 2.7 && !state.cooldown) input.action = 'dash';
      if (id === 'gauntlets' && gap < 1.7 && !state.move) input.action = 'gear';
      if (id === 'bloom' && gap < .57) input.x = input.z = 0;
    }
    stepGame(state, input, 1 / 30);
    if (mark?.value === 1) headingIn = true;
  }
  expect(ready(state)).toBe(true);
  expect(state.mode).toBe('arena');
  for (let i = 0; i < 90 && state.mode === 'arena'; i++) {
    stepGame(state, { ...center, action: i % 5 === 4 ? 'gear' : 'sword' }, .18);
  }
  expect(state.mode).toBe('won');
});
