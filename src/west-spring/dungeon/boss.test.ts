import { expect, it } from 'vitest';
import { bossCompanions, bossConductorSites, bossPrompt, bossWave, createBoss, stepBoss, type BossActor, type BossInput, type BossState } from './boss';

const neutral: BossInput = { interact: false, attack: false };
const activate: BossInput = { interact: true, attack: false };
const sword: BossInput = { interact: false, attack: true };

function until(state: BossState, next: BossState['phase'], actor: BossActor, allies?: readonly BossActor[]) {
  for (let steps = 0; state.phase !== next && steps < 700; steps++) state = stepBoss(state, actor, neutral, allies).state;
  expect(state.phase).toBe(next);
  return state;
}

function active(state: BossState) { return bossConductorSites(state).find(at => at.active)!; }

function lure(state: BossState) {
  const at = active(state), { origin } = state;
  return { x: origin.x + (at.x - origin.x) * 1.27, z: origin.z + (at.z - origin.z) * 1.27 };
}

function sidestep(state: BossState) {
  const at = lure(state), { origin } = state;
  return { x: at.x + (at.z - origin.z) * .28, z: at.z - (at.x - origin.x) * .28 };
}

it('grounds three aimed charges with walking companions, striking each coil and changing ring direction', () => {
  let state = createBoss();
  const hashes: string[] = [];
  for (let i = 0; i < 3; i++) {
    state = until(state, 'locked', lure(state));
    expect(active(state).primed).toBe(true);
    expect(bossCompanions(state)).toHaveLength(2);
    state = until(state, 'exposed', sidestep(state));
    const at = { x: state.x + 1.72, z: state.z, yaw: -Math.PI / 2 };
    const first = stepBoss(state, at, sword);
    expect(first.state.hits).toBe(1);
    state = stepBoss(first.state, at, sword).state;
    expect(state.hits).toBe(1);
    for (let step = 0; state.phase === 'exposed' && step < 180; step++) state = stepBoss(state, at, sword).state;
    expect(state.stage).toBe(i + 1);
    hashes.push(JSON.stringify(state));
    if (i === 2) break;
    state = until(state, 'sweep', lure(state));
    expect(bossWave(state)).toMatchObject({ dangerous: false, inward: i === 1 });
    for (let step = 0; state.phase === 'sweep' && step < 200; step++) {
      const safe = stepBoss(state, lure(state), neutral);
      expect(safe.damage).toBe(0);
      state = safe.state;
    }
    expect(state.phase).toBe('windup');
  }
  expect(hashes).toHaveLength(3);
  expect(state.phase).toBe('defeated');
  expect(stepBoss(state, { x: 0, z: 0 }, sword)).toMatchObject({ completed: true, damage: 0 });
});

it('preserves completed coils after a missed charge and hits the stationary lure only once', () => {
  let state = { ...createBoss(), stage: 1 };
  const wrong = { x: 8.9, z: 0 };
  state = until(state, 'locked', wrong);
  state = until(state, 'charge', wrong);
  let damage = 0;
  for (let step = 0; state.phase === 'charge' && step < 70; step++) {
    const hit = stepBoss(state, wrong, neutral);
    state = hit.state;
    damage += hit.damage;
  }
  expect(damage).toBe(1);
  expect(state).toMatchObject({ phase: 'recover', stage: 1 });
  state = until(state, 'locked', lure(state));
  expect(until(state, 'exposed', sidestep(state)).stage).toBe(1);
});

it('telegraphs the wave before applying its one hit to an actor outside the gap', () => {
  const exposedEdge = { x: 5, z: 0 };
  let state: BossState = { ...createBoss(), phase: 'recover', wavePending: true, stage: 1, until: 1 };
  state = until(state, 'sweep', exposedEdge);
  let damage = 0, warning = 0;
  for (let step = 0; state.phase === 'sweep' && step < 200; step++) {
    const during = bossWave(state)!;
    const next = stepBoss(state, exposedEdge, neutral);
    if (!during.dangerous) warning += next.damage;
    damage += next.damage;
    state = next.state;
  }
  expect(warning).toBe(0);
  expect(damage).toBe(1);
});

it('accepts three individual players with separate lure, anchor and breaker actions', () => {
  let state = createBoss({ x: 35, z: -9 });
  const at = active(state);
  const anchor: BossActor = { x: at.x + 1.88, z: at.z, id: 'keeper', role: 'anchor' };
  const lurePlayer: BossActor = { ...lure(state), id: 'scout', role: 'lure' };
  const breaker: BossActor = { x: at.x - 2.58, z: at.z - 1.2, id: 'maker', role: 'breaker' };
  const roster = [lurePlayer, breaker];
  state = until(state, 'windup', anchor, roster);
  expect(active(state).primed).toBe(false);
  expect(bossPrompt(state, anchor)).toBe('Prime south conductor');
  state = stepBoss(state, anchor, activate, roster).state;
  expect(active(state).primed).toBe(true);
  state = until(state, 'locked', anchor, roster);
  const dodge = { ...lurePlayer, ...sidestep(state) };
  state = until(state, 'exposed', anchor, [dodge, breaker]);
  const strike = { ...breaker, x: state.x - 2, z: state.z, yaw: Math.PI / 2, attack: true };
  const assist = { ...anchor, x: state.x + 2, z: state.z, yaw: -Math.PI / 2 };
  state = stepBoss(state, assist, sword, [dodge, strike]).state;
  expect(state.hits).toBe(2);
  for (let i = 0; i < 29; i++) state = stepBoss(state, assist, neutral, [dodge, breaker]).state;
  expect(stepBoss(state, assist, sword, [dodge, breaker]).state.stage).toBe(1);
});

it('allows a full solo fight from the doorway at normal run speed', () => {
  let state = createBoss();
  let runner = { x: 0, z: 11.8, yaw: Math.PI };
  let health = 4;
  for (let ticks = 0; state.phase !== 'defeated' && ticks < 6_000; ticks++) {
    const goal = state.phase === 'locked' || state.phase === 'charge' ? sidestep(state)
      : state.phase === 'exposed' ? state : lure(state);
    const length = Math.hypot(goal.x - runner.x, goal.z - runner.z);
    const strike = state.phase === 'exposed' && length <= 2.46;
    if (length > .11 && !strike) {
      const distance = Math.min(7.1 / 60, length);
      runner = { x: runner.x + (goal.x - runner.x) * distance / length,
        z: runner.z + (goal.z - runner.z) * distance / length, yaw: Math.atan2(goal.x - runner.x, goal.z - runner.z) };
    }
    const next = stepBoss(state, runner, strike ? sword : neutral);
    health -= next.damage;
    state = next.state;
  }
  expect(health).toBe(4);
  expect(state).toMatchObject({ phase: 'defeated', stage: 3 });
  expect(state.tick).toBeLessThan(2_600);
});
