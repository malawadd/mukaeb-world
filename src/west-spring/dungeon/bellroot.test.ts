import { expect, it } from 'vitest';
import type { Point } from '../../free-roam/sim/types';
import { bellrootLayout, bellrootPoses, bellrootTensionBand, createBellroot, retryBellroot, stepBellroot,
  type BellrootActor, type BellrootOptions, type BellrootRoute, type BellrootState } from './bellroot';
import { bellrootDistance } from './bellrootLayout';

const actor = (at: Point, id = 'guest', input: Partial<BellrootActor> = {}): BellrootActor =>
  ({ ...at, y: 0, id, interact: false, attack: false, run: false, ...input });
const from = (state: BellrootState, ...party: BellrootActor[]) => stepBellroot(state, party, state.tick + 1);

function through(state: BellrootState, party: readonly BellrootActor[], goal: (state: BellrootState) => boolean, limit = 600) {
  for (let frame = 0; frame < limit && !goal(state); frame++) state = from(state, ...party);
  expect(goal(state), `${state.phase} pose ${state.pose} tension ${state.tension} fray ${state.tie.fray}`).toBe(true);
  return state;
}

function nearSlot(route: BellrootRoute, state: BellrootState, id = 'guest', attack = false) {
  const at = bellrootPoses[state.pose][route].brake;
  return actor({ x: at.x, z: at.z + 1.18 }, id, { yaw: Math.PI, attack });
}

function sidestep(state: BellrootState, actor: Point): Point {
  const lane = state.threat!;
  const dx = lane.to.x - lane.from.x, dz = lane.to.z - lane.from.z, length = Math.hypot(dx, dz);
  const sx = -dz / length, sz = dx / length;
  const side = Math.sign((actor.x - lane.from.x) * sx + (actor.z - lane.from.z) * sz) || 1;
  return { x: actor.x + sx * side * (lane.width + .82), z: actor.z + sz * side * (lane.width + .82) };
}

function solo(options: Partial<BellrootOptions>) {
  let state = createBellroot(options), player = actor(bellrootLayout.spawn), struck = 0;
  const step = (input: Partial<BellrootActor> = {}) => {
    state = from(state, { ...player, ...input });
    if (state.hits.includes(player.id)) struck++;
  };
  function walk(to: Point) {
    for (let n = 0; n < 340 && bellrootDistance(player, to) > .013; n++) {
      const dx = to.x - player.x, dz = to.z - player.z, length = Math.hypot(dx, dz);
      const stride = Math.min(.107, length) / length;
      player = { ...player, x: player.x + dx * stride, z: player.z + dz * stride, yaw: Math.atan2(dx, dz) };
      step({ run: true });
    }
    expect(bellrootDistance(player, to)).toBeLessThan(.014);
  }
  function until(condition: (state: BellrootState) => boolean) {
    for (let n = 0; n < 640 && !condition(state); n++) step();
    expect(condition(state), `${state.phase}: ${state.notice}`).toBe(true);
  }
  return { step, walk, until, get state() { return state; }, get player() { return player; }, get struck() { return struck; } };
}

function soloEncounter(water: BellrootOptions['water'], kiln: BellrootOptions['kiln']) {
  const play = solo({ water, kiln, dry: water === 'nursery', span: kiln === 'stoves' ? 'high' : 'brace',
    stock: kiln === 'stoves' ? 'living' : 'dry' });
  const waterRoute = water === 'nursery' ? 'lower' : 'upper';
  const kilnRoute = kiln === 'basins' ? 'lower' : 'upper';
  const routes: BellrootRoute[] = [waterRoute, kilnRoute, kilnRoute === 'upper' ? 'lower' : 'upper'];
  routes.forEach((route, index) => {
    const pose = bellrootPoses[index];
    play.walk(bellrootLayout.rack);
    play.step({ interact: true });
    if (!index) play.step({ cast: true });
    if (index < 2) {
      play.walk(bellrootLayout.toolBench);
      play.step(index === 0 ? { interact: true } : { cast: true });
    }
    play.walk(pose[route].footing);
    play.step({ interact: true });
    play.until(state => state.phase === 'locked');
    const shelter = play.state.threat!.shelter;
    if (index) play.walk(sidestep(play.state, play.player));
    else expect(shelter?.at).toEqual(pose[route].footing);
    play.until(state => state.phase === 'brake');
    play.walk(nearSlot(route, play.state));
    const finalBand = bellrootTensionBand(play.state);
    play.until(state => state.tension >= finalBand.low && state.tension <= finalBand.high);
    play.step({ yaw: Math.PI, attack: true });
    expect(play.state.seated).toBe(index + 1);
  });
  expect(play.state.phase).toBe('clear');
  expect(play.struck).toBe(0);
  return play.state;
}

it.each([['nursery', 'basins'], ['nursery', 'stoves'], ['garden', 'basins'], ['garden', 'stoves']] as const)(
  'clears solo from spawn with %s water and %s tools', (water, kiln) => {
    const clear = soloEncounter(water, kiln);
    expect(clear.records.map(record => [record.pose, record.water, record.kiln])).toEqual([[0, water, null], [1, null, kiln], [2, null, null]]);
    expect(clear.records[0].route).toBe(water === 'nursery' ? 'lower' : 'upper');
    expect(clear.records[1].route).toBe(kiln === 'basins' ? 'lower' : 'upper');
    expect(clear.records[2].finalTension).toBeLessThan(62);
    expect(soloEncounter(water, kiln)).toEqual(clear);
  },
);

function handRig(state: BellrootState, route: BellrootRoute) {
  const rack = actor(bellrootLayout.rack, 'runner', { interact: true });
  const runner = actor(bellrootPoses[state.pose][route].footing, 'runner');
  const winch = actor(bellrootLayout.winch, 'wincher');
  const grafter = nearSlot(route, state, 'grafter');
  state = from(state, rack, winch, grafter);
  state = from(state, { ...runner, interact: true }, { ...winch, interact: true }, grafter);
  return { read: () => state, runner, winch, grafter };
}

it('lets three independently controlled players support, pull and brake all three poses', () => {
  let state = createBellroot({ span: 'high', stock: 'dry' });
  for (const route of ['upper', 'lower', 'upper'] as const) {
    const round = handRig(state, route), { runner, winch, grafter } = round;
    const party = [runner, winch, grafter];
    const band = bellrootTensionBand(state), midpoint = (band.low + band.high) * .5;
    state = through(round.read(), party, state => state.tension >= midpoint);
    state = from(state, runner, { ...winch, interact: true }, grafter);
    expect(state.winch).toBe('hold');
    state = through(state, party, state => state.phase === 'locked');
    const outside = { ...grafter, ...sidestep(state, grafter) };
    state = through(state, [runner, winch, outside], state => state.phase === 'brake');
    const progress = state.seated;
    if (state.pose === 2) {
      const premature = from(state, runner, winch, { ...grafter, attack: true });
      expect(premature.seated).toBe(progress);
      expect(premature.notice).toContain('lower blue band');
      state = from(premature, runner, { ...winch, interact: true }, grafter);
      state = through(state, party, state => state.tension <= 56);
      state = from(state, runner, { ...winch, interact: true }, grafter);
      state = from(state, runner, { ...winch, interact: true }, grafter);
      expect(state.winch).toBe('hold');
    }
    state = from(state, runner, winch, { ...grafter, attack: true });
    expect(state.seated).toBe(progress + 1);
    expect(state.crewOrdered).toBe(false);
  }
  expect(state).toMatchObject({ phase: 'clear', seated: 3 });
});

it('salvages a deliberately overpulled clip and preserves seated work on a crew wipe', () => {
  const initial = createBellroot({ stock: 'dry' });
  const cleared = soloEncounter('garden', 'stoves');
  const seeded = { ...initial, pose: 1 as const, seated: 1, records: [cleared.records[0]] };
  const round = handRig(seeded, 'lower');
  let state = through(round.read(), [round.runner, round.winch, round.grafter], state => state.phase === 'recover');
  expect(state.seated).toBe(1);
  const elsewhere = actor(bellrootLayout.rack, 'runner', { interact: true });
  state = from(state, elsewhere, round.winch, round.grafter);
  expect(state.phase).toBe('recover');
  state = from(state, actor(bellrootLayout.clip, 'runner', { interact: true }), round.winch, round.grafter);
  expect(state).toMatchObject({ phase: 'rig', tie: { carrier: 'runner', fray: 0 }, seated: 1 });
  const retry = retryBellroot(state);
  expect(retry).toMatchObject({ phase: 'rig', pose: 1, seated: 1, tie: { carrier: null, fray: 0 }, records: seeded.records });
});

it('locks the visible attack line and emits at most one hit for each actor in a stomp', () => {
  const round = handRig(createBellroot({ span: 'brace', stock: 'dry' }), 'lower');
  const state = through(round.read(), [round.runner, round.winch, round.grafter], state => state.tension >= 55);
  let next = from(state, round.runner, { ...round.winch, interact: true }, round.grafter);
  next = through(next, [round.runner, round.winch, round.grafter], state => state.phase === 'locked');
  const threat = next.threat;
  const line = round.grafter, other = { ...round.runner, ...sidestep(next, line) };
  let hits = 0;
  while (next.phase === 'stomp' || next.phase === 'locked') {
    next = from(next, round.winch, other, line);
    if (next.phase !== 'brake') expect(next.threat).toEqual(threat);
    expect(next.hits).not.toContain(other.id);
    hits += Number(next.hits.includes(line.id));
  }
  expect(hits).toBe(1);
});
