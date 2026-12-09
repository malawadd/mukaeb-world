import { describe, expect, it } from 'vitest';
import type { Player, Point, RoamInput } from '../../free-roam/sim/types';
import { vaultSpawn, walkVault } from './movement';
import { orchardScenery } from './orchardArt';
import type { OrchardCeramic } from './orchardCeramic';
import { ceramicEffects } from './orchardCeramicArt';
import { createOrchardRooms, orchardGraftStations as graft, orchardRoomsGuide, orchardSpanStations as span,
  orchardWashBlocked, stepOrchardRooms, type ForkId, type OrchardActor, type OrchardRoomsState } from './orchardRooms';
import { createOrchard } from './orchardSimulation';

const neutral: RoamInput = { x: 0, z: 0, run: false, attack: false, interact: false, launch: false, ascend: false, descend: false };
const cast = { cast: true };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (point: Point, id: string, input: Partial<OrchardActor> = {}): OrchardActor =>
  ({ ...point, y: 0, yaw: 0, id, run: false, attack: false, interact: false, ...input });

function begin(dry = false, kiln?: OrchardCeramic) {
  let state = createOrchardRooms(dry, kiln), player = vaultSpawn(13);
  let room = state.room, scenery = orchardScenery('span');
  const read = () => state;
  const position = (): Player => player;

  function step(input: Partial<RoamInput> = {}, crew: readonly OrchardActor[] = []) {
    const controls = { ...neutral, ...input };
    player = walkVault(player, controls, scenery);
    const actor = { ...player, id: 'guest', run: controls.run, attack: controls.attack, interact: controls.interact, cast: controls.cast };
    state = stepOrchardRooms(state, [actor, ...crew], state.tick + 1);
    if (state.room !== room) {
      room = state.room;
      if (room !== 'complete') scenery = orchardScenery(room);
      player = vaultSpawn(13);
    }
  }

  function move(point: Point, run = false, crew: readonly OrchardActor[] = []) {
    for (let tick = 0; tick < 1200 && distance(player, point) > .093; tick++) {
      step({ x: point.x - player.x, z: point.z - player.z, run }, crew);
    }
    expect(distance(player, point), `footing toward ${point.x}, ${point.z}; current ${player.x}, ${player.y}, ${player.z}`).toBeLessThan(.093);
  }

  function until(predicate: (state: OrchardRoomsState) => boolean, limit = 340) {
    for (let tick = 0; tick < limit && !predicate(state); tick++) step();
    expect(predicate(state), `${state.room}, ${state.tick}: ${state.graft.notice}`).toBe(true);
  }

  function use(point: Point, input: Partial<RoamInput> = { interact: true }) { move(point); step(input); }
  return { read, position, step, move, until, use };
}

type Expedition = ReturnType<typeof begin>;

function crossBank(expedition: Expedition) {
  const { move, read, use } = expedition;
  move({ x: 10.55, z: 6 });
  move({ x: 10.55, z: -6 });
  expect(read().span.route).toBe('bank');
  use(span.cradle);
  expect(read().room).toBe('graft');
}

function moveToShoot(expedition: Expedition, id: ForkId) {
  const { shoot } = graft.forks[id], sign = id === 'east' ? 1 : -1;
  expedition.move({ x: shoot.x + sign * 2.1, z: shoot.z });
  expedition.move({ x: shoot.x + sign * 1.18, z: shoot.z });
}

function stemApproach(id: ForkId) {
  const { stem } = graft.forks[id];
  return { x: stem.x + (id === 'east' ? .98 : -.98), z: stem.z };
}

function preserve(expedition: Expedition, id: ForkId) {
  const { read, step, until, use } = expedition;
  moveToShoot(expedition, id);
  step(cast);
  until(state => state.graft.forks[id].bracedUntil > state.tick);
  until(state => state.graft.pulse !== id || !state.graft.pulseLive);
  step({ attack: true });
  expect(read().graft.forks[id].condition, read().graft.notice).toBe('cut');
  use(stemApproach(id));
  expect(read().graft.forks[id].condition).toBe('grafted');
}

describe('The Orchard Below with real walking and chamber footing', () => {
  it('drives a heavy basket over the raised deck and binds two living ties with a solo grafter', () => {
    const expedition = begin(), { move, read, step, use } = expedition;
    use(span.basket);
    move({ ...span.winch, z: span.winch.z + 1.26 });
    step({ interact: true });
    step({ interact: true });
    step(cast);
    expect(read().span).toMatchObject({ load: 'heavy', tension: 2, helper: true });
    move({ x: 0, z: 7 });
    move({ x: 0, z: .5 });
    expect(expedition.position().y).toBeCloseTo(1.2);
    move({ x: 0, z: -5 });
    expect(read().span).toMatchObject({ route: 'span', faults: 0 });
    use(span.cradle);
    expect(read().room).toBe('graft');
    preserve(expedition, 'west');
    preserve(expedition, 'crown');
    expect(read().graft.result).toBe('living');
    use(graft.case);
    expect(read()).toMatchObject({ room: 'complete', graft: { delivered: true, faults: 0 } });
  });

  it('recovers a snag and keeps a spare brace via the bank, then works the dry bypass on a shifted start', () => {
    const expedition = begin(true), { move, read, step, use } = expedition;
    use(span.basket);
    move({ x: 0, z: -2 });
    expect(read().span).toMatchObject({ basket: { snagged: true }, route: null, faults: 1 });
    move({ x: 0, z: 6.1 });
    use(span.catch);
    crossBank(expedition);
    expect(read().graft.forks).toMatchObject({ east: { salted: true }, west: { salted: false } });
    use(graft.bypass);
    move({ x: 0, z: -.1 });
    move({ x: 0, z: -1.45 });
    step({ attack: true });
    expect(read().graft.result, read().graft.notice).toBe('dry');
    move({ x: 2.35, z: -5 });
    move({ x: 2.35, z: -10.8 });
    use(graft.case);
    expect(read()).toMatchObject({ room: 'complete', span: { route: 'bank' }, graft: { result: 'dry', delivered: true } });
  });

  it('makes a bad cut visible and supports a second living-tie attempt using a reserve cutting', () => {
    const expedition = begin(true), { read, step, use } = expedition;
    use(span.basket);
    crossBank(expedition);
    moveToShoot(expedition, 'west');
    step({ attack: true });
    expect(read().graft).toMatchObject({ faults: 1, forks: { west: { condition: 'damaged' } } });
    use({ ...graft.reserve, z: graft.reserve.z + 1.10 });
    use(stemApproach('west'));
    expect(read().graft.forks.west.condition).toBe('intact');
    preserve(expedition, 'east');
    preserve(expedition, 'crown');
    use(graft.case);
    expect(read()).toMatchObject({ room: 'complete', graft: { result: 'living', faults: 1 } });
  });

  it('previews a glazed route, opens the source fork, blocks the receiver and releases the surge at the same valve', () => {
    const expedition = begin(false, 'basins'), { read, step, use, move, until } = expedition;
    use(span.basket);
    crossBank(expedition);
    move(graft.fittings.west);
    const preview = orchardRoomsGuide(read(), { ...expedition.position(), id: 'guest', run: false, attack: false, interact: false });
    expect(preview.supply).toContain('West → Crown');
    expect(preview.prompt).toBe('Divert West sap to Crown');
    expect(read().graft.fitting).toBeNull();
    expect(ceramicEffects(read().graft, expedition.position()).map(group => group.id)).toContain('orchard-fitting-preview');
    step({ interact: true });
    expect(ceramicEffects(read().graft, expedition.position()).map(group => group.id)).toContain('orchard-fitting-active');
    moveToShoot(expedition, 'west');
    step(cast);
    until(state => state.graft.forks.west.bracedUntil > state.tick && state.graft.diverted);
    expect(read().graft.pulse).toBe('crown');
    step({ attack: true });
    expect(read().graft.forks.west.condition).toBe('cut');
    use(stemApproach('west'));

    moveToShoot(expedition, 'crown');
    step(cast);
    until(state => state.graft.forks.crown.bracedUntil > state.tick && state.graft.diverted);
    step({ attack: true });
    expect(read().graft.notice).toContain('receiving diverted sap');
    expect(read().graft.forks.crown.condition).toBe('intact');
    use(graft.fittings.west);
    expect(read().graft.fitting).toBeNull();
    preserve(expedition, 'crown');
    use(graft.case);
    expect(read().graft).toMatchObject({ result: 'living', delivered: true, faults: 0 });
  });

  it('uses the market brick to grip during a surge and releases on the cut before ordinary binding', () => {
    const expedition = begin(true, 'stoves'), { read, step, use, move, until } = expedition;
    use(span.basket);
    crossBank(expedition);
    move(graft.fittings.east);
    const preview = orchardRoomsGuide(read(), { ...expedition.position(), id: 'guest', run: false, attack: false, interact: false });
    expect(preview.prompt).toBe('Fit East brick collar');
    expect(preview.supply).toContain('braces the fork during its surge');
    step({ interact: true });
    expect(ceramicEffects(read().graft, expedition.position()).map(group => group.id)).toContain('orchard-brick-jaws-east');
    step({ interact: true });
    expect(read().graft.fitting).toBeNull();
    step({ interact: true });
    moveToShoot(expedition, 'east');
    until(state => state.graft.pulse !== 'east' || !state.graft.pulseLive);
    step({ attack: true });
    expect(read().graft.notice).toContain('collar is shut');
    expect(read().graft.forks.east.condition).toBe('intact');
    until(state => state.graft.pulse === 'east' && state.graft.pulseLive);
    expect(read().graft.forks.east.bracedUntil).toBe(0);
    step({ attack: true });
    expect(read().graft).toMatchObject({ fitting: null, forks: { east: { condition: 'cut', bracedUntil: 0 } } });
    use(stemApproach('east'));
    preserve(expedition, 'crown');
    use(graft.case);
    expect(read().graft).toMatchObject({ result: 'living', delivered: true, faults: 0 });
  });

  it.each(['basins', 'stoves'] as const)('can still isolate and pack a dry tie after fitting %s', kiln => {
    const expedition = begin(true, kiln), { move, read, step, use } = expedition;
    use(span.basket);
    crossBank(expedition);
    use(graft.fittings.east);
    expect(read().graft.fitting).toBe('east');
    use(graft.bypass);
    move({ x: 0, z: -.1 });
    move({ x: 0, z: -1.45 });
    step({ attack: true });
    expect(read().graft.result, read().graft.notice).toBe('dry');
    move({ x: 2.35, z: -5 });
    move({ x: 2.35, z: -10.8 });
    use(graft.case);
    expect(read()).toMatchObject({ room: 'complete', graft: { result: 'dry', delivered: true } });
  });
});

it.each(['basins', 'stoves'] as const)('rebuilds the %s fitting from the campaign supply at a graft checkpoint', kiln => {
  const world = createOrchard(false, { kiln, water: 'garden' }, { room: 'graft', route: 'bank', dry: true });
  expect(world).toMatchObject({ room: 'graft', dry: true, rooms: { graft: { kiln, fitting: null } } });
});

it('routes distinct hauler, operator and grafter inputs deterministically and blocks unsupplied crossings', () => {
  const initial = createOrchardRooms();
  const team = [at(span.basket, 'hauler', { interact: true }), at(span.winch, 'operator', { interact: true }), at(span.near, 'climber', { interact: true })];
  const first = stepOrchardRooms(initial, team, 1);
  expect(first.span).toMatchObject({ basket: { carrier: 'hauler' }, tension: 1, brace: 'near' });
  expect(stepOrchardRooms(initial, [...team].reverse(), 1)).toEqual(first);
  expect(orchardRoomsGuide(first, team[2]).tool).toBeUndefined();
  expect(orchardWashBlocked('span', { x: 4, z: 0, y: 0 }, .39, 2.66)).toBe(true);
  expect(orchardWashBlocked('span', { x: 10.5, z: 0, y: 0 }, .39, 2.66)).toBe(false);
  expect(orchardWashBlocked('span', { x: 0, z: 0, y: 1.2 }, .39, 2.66)).toBe(false);
});

it('lets three crew members brace, prune and bind the same fork from distinct stations', () => {
  const expedition = begin(), { read, step, use, until } = expedition;
  use(span.basket);
  crossBank(expedition);
  for (const id of ['west', 'crown'] as const) {
    const { brace } = graft.forks[id];
    const climber = at(brace, 'climber'), grafter = at(stemApproach(id), 'grafter');
    moveToShoot(expedition, id);
    step(cast, [climber, grafter]);
    expect(read().graft.helperOrder).toBeNull();
    expect(read().graft.forks[id].bracedUntil).toBe(0);
    step({}, [{ ...climber, cast: true }, grafter]);
    expect(read().graft.forks[id].bracedUntil).toBeGreaterThan(read().tick);
    until(state => state.graft.pulse !== id || !state.graft.pulseLive);
    step({ attack: true }, [climber, { ...grafter, interact: true }]);
    expect(read().graft.forks[id].condition).toBe('grafted');
  }
  use(graft.case);
  expect(read()).toMatchObject({ room: 'complete', graft: { result: 'living', delivered: true, faults: 0 } });
});
