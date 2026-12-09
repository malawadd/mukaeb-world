import { describe, expect, it } from 'vitest';
import type { Point } from '../../free-roam/sim/types';
import { advanceCommonDrawCheckpoint, commonDrawArrival, commonDrawBlocked, commonDrawGuide, commonDrawLayout as at,
  commonDrawProgress, createCommonDraw, readCommonDrawCheckpoint, stepCommonDraw, type CommonDrawActor,
  type CommonDrawCheckpoint, type CommonDrawState, type CommonDrawSupply } from './commonDraw';
import { commonDrawRamForecast } from './commonDrawWater';

const guest = (point: Point, action: Partial<CommonDrawActor> = {}): CommonDrawActor => ({ ...point, y: 0, id: 'guest', run: false, interact: false, attack: false, ...action });
const weir: CommonDrawCheckpoint = { phase: 'weir', delivered: { cistern: 5, trough: 5, beds: 5, proof: 0 } };

function rig(supply: CommonDrawSupply, checkpoint?: CommonDrawCheckpoint) {
  let state = createCommonDraw(supply, checkpoint);
  const step = (...actors: CommonDrawActor[]) => { state = stepCommonDraw(state, actors, state.tick + 1); return state; };
  const wait = (count: number) => { for (let tick = 0; tick < count; tick++) step(); };
  const drain = () => {
    for (let tick = 0; state.pulse && tick < 600; tick++) {
      expect(state.drawn).toBe(accounted(state));
      step();
    }
    expect(state.pulse).toBeNull();
    expect(state.drawn).toBe(accounted(state));
  };
  const use = (point: Point) => step(guest(point, { interact: true }));
  const release = (point: Point) => step(guest(point, { attack: true }));
  return { get state() { return state; }, step, wait, drain, use, release };
}

const accounted = (state: CommonDrawState) => state.sump + state.reservoir + (state.pulse?.volume ?? 0)
  + Object.values(state.delivered).reduce((sum, volume) => sum + volume, 0);

describe('Charter Weir', () => {
  it('makes the first pulse finite and visible, allows runoff recovery, then primes through the settling box', () => {
    const draw = rig('public');
    expect(commonDrawBlocked('prime', { x: 0, z: 5 }, .5)).toBe(true);
    draw.release({ x: 0, z: 14 });
    expect(draw.state.pulse).toBeNull();
    draw.release(at.charges.prime);
    const start = draw.state.pulse!;
    draw.release(at.charges.prime);
    expect(draw.state.drawn).toBe(6);
    expect(draw.state.reservoir).toBe(0);
    expect(draw.state.pulse?.x).toBeGreaterThan(start.x);
    draw.drain();
    expect(draw.state).toMatchObject({ phase: 'prime', sump: 6, lastSpill: 6, faults: 1, warning: true });
    expect(commonDrawProgress(draw.state)).toBeUndefined();
    draw.use(at.charges.prime);
    expect(draw.state).toMatchObject({ reservoir: 6, sump: 0, drawn: 6 });
    draw.release(at.charges.prime);
    draw.use(at.valves.prime);
    draw.wait(75);
    expect(draw.state.pulse).toMatchObject({ channel: 'cistern', volume: 5 });
    expect(draw.state.lastSpill).toBe(1);
    draw.drain();
    expect(draw.state.delivered).toEqual({ cistern: 5, trough: 0, beds: 0, proof: 0 });
    expect(draw.state.phase).toBe('shares');
    expect(commonDrawBlocked('shares', { x: 0, z: 5 }, .5)).toBe(false);
    expect(commonDrawBlocked('shares', { x: 2, z: 5 }, .5)).toBe(true);
    expect(commonDrawBlocked('shares', { x: 0, z: -6.5 }, .5)).toBe(true);
  });

  it('protects the public-first order and checkpoints a separately booked trough', () => {
    const initial: CommonDrawCheckpoint = { phase: 'shares', delivered: { cistern: 5, trough: 0, beds: 0, proof: 0 } };
    const draw = rig('market', initial);
    draw.use(at.valves.first);
    draw.use(at.valves.second);
    draw.release(at.charges.shares);
    draw.drain();
    expect(draw.state.delivered.beds).toBe(0);
    expect(draw.state.notice).toContain('Fill the public trough first');
    draw.use(at.charges.shares);
    draw.use(at.valves.first);
    draw.release(at.charges.shares);
    draw.drain();
    const checkpoint = commonDrawProgress(draw.state)!;
    expect(checkpoint).toEqual({ phase: 'shares', delivered: { cistern: 5, trough: 5, beds: 0, proof: 0 } });
    expect(advanceCommonDrawCheckpoint(checkpoint, initial)).toBe(checkpoint);
    const resumed = rig('market', checkpoint);
    expect(commonDrawArrival(resumed.state)).toMatchObject(at.arrivals.shares);
    expect(resumed.state.pulse).toBeNull();
    expect(resumed.state.notice).toContain('The public trough is already booked');
    resumed.use(at.valves.first);
    resumed.use(at.valves.second);
    resumed.release(at.charges.shares);
    resumed.drain();
    expect(resumed.state.phase).toBe('weir');
    expect(resumed.state.delivered).toEqual(weir.delivered);
    expect(commonDrawBlocked('weir', { x: 0, z: -6.5 }, .5)).toBe(false);
  });

  it('walks Asha to the tail gate, and accepts three concurrent local actions without conflating them', () => {
    const solo = rig('market', weir);
    expect(commonDrawGuide(solo.state, guest(at.charges.weir)).tool).toContain('tail gate');
    solo.step(guest(at.charges.weir, { cast: true }));
    expect(solo.state.helper).toMatchObject({ job: 'tail', ready: false });
    expect(solo.state.valves.tail).toBe('tailrace');
    const x = solo.state.helper!.x;
    solo.wait(40);
    expect(solo.state.helper!.x).toBeGreaterThan(x);
    expect(solo.state.valves.tail).toBe('tailrace');
    solo.wait(125);
    expect(solo.state.helper?.ready).toBe(true);
    expect(solo.state.valves.tail).toBe('proof');

    const crew = rig('market', weir);
    const actors = [guest(at.charges.weir, { id: 'release', attack: true, cast: true }), guest(at.valves.tail, { id: 'tail', interact: true }),
      guest(at.valves.head, { id: 'head', interact: true })];
    crew.step(...actors);
    expect(crew.state.valves).toMatchObject({ head: 'ledge', tail: 'proof' });
    expect(crew.state.helper).toBeNull();
    expect(crew.state.pulse?.volume).toBe(10);
    expect(stepCommonDraw(createCommonDraw('market', weir), [...actors].reverse(), 1)).toEqual(crew.state);
    crew.drain();
    expect(crew.state).toMatchObject({ phase: 'return', delivered: { proof: 8 }, lastSpill: 2 });
  });

  it('makes the two supplies matter differently during a moving shunt and supports an intact retry', () => {
    const market = rig('market', weir);
    market.use(at.valves.tail);
    const homeX = market.state.ram.x;
    expect(commonDrawRamForecast(market.state)).toBe(true);
    market.release(at.charges.weir);
    market.wait(30);
    expect(market.state.ram.x).toBeLessThan(homeX);
    market.drain();
    expect(market.state).toMatchObject({ phase: 'weir', delivered: { proof: 0 }, faults: 1, sump: 10 });
    expect(market.state.notice).toContain('Only 6 reached the proof cup');
    market.use(at.charges.weir);
    let waits = 0;
    while (commonDrawRamForecast(market.state) && waits++ < 480) market.wait(1);
    expect(waits).toBeLessThan(480);
    market.release(at.charges.weir);
    market.drain();
    expect(market.state).toMatchObject({ phase: 'return', delivered: { proof: 10 }, faults: 1 });

    const publicWorks = rig('public', weir);
    publicWorks.use(at.valves.tail);
    publicWorks.release(at.charges.weir);
    publicWorks.drain();
    expect(publicWorks.state).toMatchObject({ phase: 'return', delivered: { proof: 8 }, faults: 0, sump: 2 });

    const collar = rig('market', weir);
    const baffle = rig('public', weir);
    collar.wait(110);
    baffle.wait(110);
    expect(commonDrawRamForecast(collar.state)).toBe(false);
    expect(commonDrawRamForecast(baffle.state)).toBe(true);
  });

  it('requires the proof ledger to cross both gates and be signed by its carrier', () => {
    const proved: CommonDrawCheckpoint = { phase: 'return', delivered: { ...weir.delivered, proof: 8 } };
    const draw = rig('public', proved);
    expect(commonDrawProgress(draw.state)).toEqual(proved);
    draw.use(at.ledger);
    draw.use(at.ledgerDesk);
    expect(draw.state.phase).toBe('return');
    expect(draw.state.ledger.gates).toBe(0);
    draw.step();
    expect(draw.state.ledger.kind).toBe('ready');
    draw.use(at.ledger);
    draw.step(guest({ x: 0, z: -21 }));
    for (let z = -20.75; z < 13; z += .25) draw.step(guest({ x: 0, z }));
    expect(draw.state.ledger.gates).toBe(2);
    draw.step(guest(at.ledgerDesk, { id: 'visitor', interact: true }), guest(at.ledgerDesk));
    expect(draw.state.phase).toBe('return');
    draw.use(at.ledgerDesk);
    expect(draw.state.phase).toBe('clear');
    expect(commonDrawProgress(draw.state)).toEqual({ phase: 'clear', delivered: proved.delivered });
    expect(readCommonDrawCheckpoint(commonDrawProgress(draw.state))).toEqual(commonDrawProgress(draw.state));
    expect(readCommonDrawCheckpoint({ ...proved, delivered: { ...proved.delivered, proof: 7 } })).toBeUndefined();
    expect(readCommonDrawCheckpoint({ ...weir, delivered: { ...weir.delivered, trough: 0 } })).toBeUndefined();
    expect(readCommonDrawCheckpoint({ phase: 'clear', delivered: weir.delivered })).toBeUndefined();
  });
});
