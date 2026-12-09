import { expect, it } from 'vitest';
import { createTrial, stepTrial, TRIAL_HEALTH, type TrialInput, type TrialState } from './trialSim';

const continuous = { impactPause: false };

function reach(initial: TrialState, check: (world: TrialState) => boolean, input: (world: TrialState) => TrialInput = () => ({})) {
  let state = initial;
  for (let step = 0; step < 240 && !check(state); step++) state = stepTrial(state, input(state), continuous);
  expect(check(state)).toBe(true);
  return state;
}

function firstContact(state = createTrial(), input: (world: TrialState) => TrialInput = () => ({})) {
  return reach(state, (world) => world.event !== null && world.event !== state.event, input);
}

it('buffers a follow-up on hit and carries the blade into a distinct return cut', () => {
  const begun = stepTrial(createTrial(), { attack: true }, continuous);
  const landed = firstContact(begun);
  expect(landed.event).toMatchObject({ actor: 'player', kind: 'hit' });
  expect(landed.dad.health).toBe(TRIAL_HEALTH.dad - 1);
  const late = reach(landed, ({ player }) => player.action?.age === 12);
  const buffer = stepTrial(late, { attack: true }, continuous);
  expect(buffer.player.action?.id).toBe('sword-slash-out');
  const chained = reach(buffer, ({ player }) => player.action?.id === 'sword-slash-return');
  const follow = firstContact(chained);
  expect(follow.event).toMatchObject({ actor: 'player', kind: 'hit' });
  expect(follow.dad.health).toBe(TRIAL_HEALTH.dad - 2);
});

it('keeps an out-of-reach swing in recovery without opening a combo', () => {
  const start = stepTrial(createTrial(4.6), { attack: true }, continuous);
  const missed = firstContact(start);
  expect(missed.event).toMatchObject({ actor: 'player', kind: 'whiff' });
  expect(missed.dad.health).toBe(TRIAL_HEALTH.dad);
  const pressed = stepTrial(missed, { attack: true }, continuous);
  const recovered = reach(pressed, ({ player }) => player.action === null);
  expect(recovered.event).toEqual(missed.event);
  expect(recovered.attackBuffer).toBe(0);
});

it('alternates telegraphs and blocks both on a held shield at the starting gap', () => {
  const held = () => ({ guard: true });
  const first = firstContact(createTrial(), held);
  expect(first.event).toMatchObject({ actor: 'dad', kind: 'block' });
  expect(first.dad.action?.id).toBe('sword-heavy-overhead');
  const second = firstContact(first, held);
  expect(second.event).toMatchObject({ actor: 'dad', kind: 'block' });
  expect(second.dad.action?.id).toBe('sword-slash-out');
  expect(second.player.health).toBe(TRIAL_HEALTH.player);
});

it('interrupts Dad on physical contact so a suppressed swing cannot hit', () => {
  const tell = reach(createTrial(), ({ dad }) => dad.action?.id === 'sword-heavy-overhead');
  const struck = firstContact(stepTrial(tell, { attack: true }, continuous));
  expect(struck.event).toMatchObject({ actor: 'player', kind: 'hit' });
  expect(struck.dad.action?.id).toBe('flinch');
  const pastContact = reach(struck, ({ tick }) => tick === tell.tick + 38);
  expect(pastContact.player.health).toBe(TRIAL_HEALTH.player);
});

it('opens a riposte on a timed shield contact', () => {
  const parried = firstContact(createTrial(), ({ dad }) => ({
    guard: !!dad.action?.contact && dad.action.age >= dad.action.contact - 6,
  }));
  expect(parried.event).toMatchObject({ actor: 'dad', kind: 'parry' });
  expect(parried.dad.action?.id).toBe('flinch');
  const early = reach(parried, ({ player }) => player.action?.age === 3);
  const reply = stepTrial(early, { attack: true }, continuous);
  const moving = reach(reply, ({ player }) => player.action?.id === 'sword-riposte');
  expect(firstContact(moving).event).toMatchObject({ actor: 'player', kind: 'hit' });
});

it('leaves the attack lane and gets a counter window after a timed sidestep', () => {
  const dodged = firstContact(createTrial(), ({ dad }) => {
    const dodge = !!dad.action?.contact && dad.action.age === dad.action.contact - 8;
    return { dodge, strafe: dodge ? 1 : 0 };
  });
  expect(dodged.event).toMatchObject({ actor: 'dad', kind: 'evade' });
  expect(dodged.player.health).toBe(TRIAL_HEALTH.player);
  expect(Math.abs(dodged.player.x)).toBeGreaterThan(.32);
  const landed = reach(dodged, ({ player }) => player.action === null);
  const counter = stepTrial(landed, { attack: true }, continuous);
  expect(counter.player.action?.id).toBe('sword-riposte');
  expect(firstContact(counter).dad.health).toBe(TRIAL_HEALTH.dad - 2);
});

it('freezes the contact pose briefly while accepting a follow-up input', () => {
  let state = stepTrial(createTrial(), { attack: true });
  for (let tick = 0; tick < 20 && !state.hitstop; tick++) state = stepTrial(state);
  expect(state.hitstop).toBeGreaterThan(0);
  const frozen = stepTrial(state, { attack: true });
  expect(frozen.player).toBe(state.player);
  expect(frozen.dad).toBe(state.dad);
  expect(frozen.attackBuffer).toBeGreaterThan(0);
  expect(frozen.hitstop).toBe(state.hitstop - 1);
  const resumed = stepTrial(state, {}, continuous);
  expect(resumed.hitstop).toBe(0);
  expect(resumed.player.motionTick).toBe(state.player.motionTick + 1);
});

it('punishes a repeated stationary whiff while leaving time to guard the step-in cut', () => {
  const mash = (world: TrialState) => ({ attack: world.tick % 4 === 0 });
  let stepped = createTrial();
  for (let tick = 0; tick < 180 && stepped.dad.action?.id !== 'sword-running-cut'; tick++) {
    stepped = stepTrial(stepped, mash(stepped));
  }
  expect(stepped.dad.action?.id).toBe('sword-running-cut');
  expect(stepped.event).toMatchObject({ actor: 'player', kind: 'whiff' });
  expect(stepped.dad.health).toBe(TRIAL_HEALTH.dad - 2);
  const exposed = firstContact(stepped, mash);
  expect(exposed.event).toMatchObject({ actor: 'dad', kind: 'hit' });
  expect(exposed.player.health).toBe(TRIAL_HEALTH.player - 1);
  const guarded = firstContact(stepped, () => ({ guard: true }));
  expect(['block', 'parry']).toContain(guarded.event?.kind);
  expect(guarded.player.health).toBe(TRIAL_HEALTH.player);
});
