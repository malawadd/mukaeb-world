import { expect, it } from 'vitest';
import type { RoamInput } from '../../free-roam/sim/types';
import { createGorge, gorgeEmptyInput, gorgeGuide, gorgeLayout as at, stepGorge, type GorgeState } from './gorge';
import { gorgeRigLimit } from './gorgeFreightRig';

const actor = (id: string, input: Partial<RoamInput> = {}) => ({ id, input: { ...gorgeEmptyInput, ...input } });

it('honors simultaneous loader and receiver inputs and reserves the brake for its ground operator', () => {
  const state = createGorge({ lot: 'repair' }, { phase: 'return', surveyed: true, route: 'saddle',
    rider: 'secured', record: true, drops: 0, outcome: null });
  const pilot = state.pilots.guest;
  const dock = { ...pilot, ...at.cargoDock, surface: 'recovery' as const };
  const brake = { ...dock, ...at.cargoBrake };
  const deck = { ...pilot, ...at.net, surface: 'depot' as const };
  let live: GorgeState = { ...state, pilots: { loader: dock, operator: brake, receiver: deck },
    rider: { ...state.rider, owner: 'loader' }, record: { ...state.record, owner: 'loader' } };
  const crew = (load = {}, operate = {}, receive = {}) => [actor('loader', load), actor('operator', operate), actor('receiver', receive)];
  const step = (...work: Parameters<typeof crew>) => { live = stepGorge(live, crew(...work), live.tick + 1); };
  step({ interact: true }, {}, { attack: true });
  expect(live).toMatchObject({ rider: { status: 'slung', owner: null }, record: { owner: 'loader' }, net: 'open' });
  expect(gorgeRigLimit(live)).toBeCloseTo(.241);
  expect(gorgeGuide(live, 'operator').attack).toMatch(/Release the cable cradle/);
  expect(gorgeGuide(live, 'loader').attack).toBeUndefined();
  step({ interact: true }, { attack: true });
  expect(live).toMatchObject({ record: { status: 'slung', owner: null }, rig: { mode: 'haul' } });
  step({ attack: true });
  expect(live.rig.brake).toBe(false);
  for (let tick = 0; tick < 360 && live.rig.mode === 'haul'; tick++) step();
  expect(live).toMatchObject({ rider: { status: 'received' }, record: { status: 'home' }, rig: { proved: true } });
  for (let tick = 0; tick < 65; tick++) step({}, {}, { x: -1 });
  expect(gorgeGuide(live, 'receiver').prompt).toContain('Hand Azra over');
  step({}, {}, { interact: true });
  expect(live).toMatchObject({ phase: 'clear', outcome: 'cable' });
});

it('points to the same brake using the compass or the rotated camera controls', () => {
  const state = createGorge({}, { phase: 'return', surveyed: true, route: 'saddle', rider: 'secured', record: true,
    drops: 0, outcome: null, rigFreight: 'both' });
  const live = { ...state, pilots: { guest: { ...state.pilots.guest, ...at.cargoBrake, x: at.cargoBrake.x - 5 } } };
  expect(gorgeGuide(live).detail).toContain('Amber brake wheel 5u E');
  expect(gorgeGuide(live, 'guest', Math.PI / 2).detail).toContain('Amber brake wheel 5u back');
});
