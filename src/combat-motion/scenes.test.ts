import { expect, test } from 'vitest';
import { getClip } from '../character/animations/catalog';
import { creatureClip } from '../creatures/catalog';
import { resolveActorClip, sampleEncounter } from '../creatures/encounterModel';
import { getStudy } from '../vfx/catalog';
import { combatStyles } from './poses';
import { createSceneSampler } from './sceneSampler';
import { combatScenes, type StrikeBeat } from './scenes';

const contactNames: Record<StrikeBeat['kind'], readonly string[]> = {
  blade: ['blade-contact'], shield: ['shield-contact'], fist: ['contact', 'fist-contact'],
  natural: ['jaw-contact', 'shell-impact'],
};

test('stages nine complete encounters across combat roles', () => {
  expect(combatScenes).toHaveLength(9);
  expect(new Set(combatScenes.map(({ id }) => id)).size).toBe(9);
  expect(new Set(combatScenes.flatMap(({ roles }) => Object.values(roles)))).toEqual(
    new Set(['player', 'father', 'ochre-bandit', 'indigo-bandit', 'creature']),
  );
  for (const scene of combatScenes) {
    const actorIds = scene.tracks.map(({ id }) => id);
    expect(actorIds).toContain('player');
    expect(new Set(actorIds)).toEqual(new Set(Object.keys(scene.roles)));
    for (const { actions, path, species } of scene.tracks) {
      expect(actions[0][0]).toBe(0);
      expect(path[0][0]).toBe(0);
      for (const track of [actions, path]) {
        expect(track.at(-1)![0]).toBeLessThanOrEqual(scene.frames);
        expect(track.every(([frame], index) => index === 0 || frame > track[index - 1][0])).toBe(true);
      }
      for (const [, clip] of actions) expect(resolveActorClip(species, clip).frames).toBeGreaterThan(0);
    }
    expect(sampleEncounter(scene, scene.frames, 7).actors).toHaveLength(actorIds.length);
  }
});

test('checks contact at the animation cue for every authored strike', () => {
  for (const scene of combatScenes) {
    for (const strike of scene.strikes) {
      const actors = sampleEncounter(scene, strike.cue, 0).actors;
      const attacker = actors.find(({ id }) => id === strike.attacker)!;
      const target = actors.find(({ id }) => id === strike.target)!;
      expect(strike.active[0]).toBeLessThanOrEqual(strike.cue);
      expect(strike.active[1]).toBeGreaterThanOrEqual(strike.cue);
      if (strike.reaction) resolveActorClip(target.species, strike.reaction);
      if (attacker.species === 'warden') {
        expect(attacker.clip).toBe('sweep');
        expect(attacker.frame).toBe(10);
      } else {
        const clip = attacker.species === 'traveler' ? getClip(attacker.clip)! : creatureClip(attacker.species, attacker.clip);
        expect(clip.cues.some(({ frame, name }) => frame === attacker.frame && contactNames[strike.kind].includes(name)),
          `${scene.id}/${attacker.clip} at ${attacker.frame}`).toBe(true);
      }
    }
  }
});

test('keeps single-exchange gaps and spell endpoints aligned with stage fixtures', () => {
  for (const scene of combatScenes) {
    if (scene.gap) {
      const actors = sampleEncounter(scene, 0, 0).actors;
      const player = actors.find(({ id }) => id === 'player')!;
      const target = actors.find(({ id }) => id === scene.gap!.target)!;
      expect(target.position[2] - player.position[2]).toBeCloseTo(scene.gap.initial);
    }
    const actorIds = scene.tracks.map(({ id }) => id);
    for (const cast of scene.casts ?? []) {
      expect(actorIds).toContain(cast.actor);
      expect(getStudy(cast.spell).variants.some(({ id }) => id === cast.outcome)).toBe(true);
      if (cast.target) expect(actorIds).toContain(cast.target);
      if (cast.point) expect(scene.props.some(({ position }) => position[0] === cast.point![0]
        && Math.abs(position[2] - cast.point![2]) < .33)).toBe(true);
    }
    for (const effect of scene.effects ?? []) {
      expect(actorIds).toContain(effect.actor);
      expect(getStudy(effect.study).variants.some(({ id }) => id === (effect.variant ?? 'default'))).toBe(true);
    }
  }
});

test('resolves the intended hits, guards, and escapes at default Elastic staging', () => {
  const expected = {
    'dad-spacing': ['hit', 'whiff'],
    'dad-guard': ['block', 'parry', 'hit'],
    'shield-bandit': ['block', 'whiff', 'hit'],
    'bandit-flank': ['hit'],
    'hound-lunge': ['whiff', 'hit'],
    'shardback-roll': ['whiff', 'hit'],
    'kite-swoop': [],
    'warden-sweep': ['whiff', 'hit'],
    'spell-lane': [],
  };
  for (const scene of combatScenes) {
    const sampler = createSceneSampler(scene, 'elastic', scene.gap?.initial ?? 0);
    try {
      expect(sampler.strikes.map(({ outcome }) => outcome), scene.id).toEqual(expected[scene.id as keyof typeof expected]);
    } finally {
      sampler.destroy();
    }
  }
});

test('separates the reach styles at the same gap while keeping the staged cues', () => {
  const scene = combatScenes[0];
  for (const [style, outcome] of [['current', 'whiff'], ['subtle', 'whiff'], ['elastic', 'hit'], ['exaggerated', 'hit']] as const) {
    const sampler = createSceneSampler(scene, style, 3.50);
    try {
      expect(sampler.strikes[0].outcome).toBe(outcome);
      expect(sampler.timeline.cues).toContainEqual({ frame: 24, name: 'First reach test' });
    } finally {
      sampler.destroy();
    }
  }
});

test('keeps both Dad fights on the same root tracks in all four comparison panels', () => {
  const display = { effects: false, overlay: false, reduced: false, alignedTimeline: true };
  for (const scene of combatScenes.filter(({ id }) => id === 'dad-spacing' || id === 'dad-guard')) {
    const samplers = combatStyles.map((style) => createSceneSampler(scene, style, 3.5));
    try {
      for (let frame = 0; frame <= scene.frames; frame++) {
        const tracks = samplers.map((sampler) => sampler.sample(frame, 2, display).actors.map(({ position }) => position));
        for (const positions of tracks.slice(1)) expect(positions).toEqual(tracks[0]);
      }
    } finally {
      samplers.forEach((sampler) => sampler.destroy());
    }
  }
});

test('leaves the actual attack path when dodging a Hound, Shardback, or Warden', () => {
  for (const id of ['hound-lunge', 'shardback-roll', 'warden-sweep']) {
    const scene = combatScenes.find((candidate) => candidate.id === id)!;
    const stationary = { ...scene, tracks: scene.tracks.map((track) => track.id === 'player' ? {
      ...track, path: [track.path[0]], actions: [[0, 'sword-ready'] as const],
    } : track) };
    const sampler = createSceneSampler(stationary, 'elastic', 0);
    try {
      expect(sampler.strikes[0].outcome, id).toBe('hit');
    } finally {
      sampler.destroy();
    }
  }
});

test('stops Frost at the lane wall and replays spell cues in any order', () => {
  const scene = combatScenes.find(({ id }) => id === 'spell-lane')!;
  const sampler = createSceneSampler(scene, 'elastic', 0);
  const display = { effects: true, overlay: false, reduced: false };
  try {
    const hit = sampler.timeline.cues.find(({ name }) => name === 'Hit · spell contact')!;
    const wall = sampler.timeline.cues.find(({ name }) => name === 'Stopped by cover · spell contact')!;
    const receiver = sampler.timeline.cues.find(({ name }) => name === 'Receiver activates')!;
    expect(hit.frame).toBeLessThan(wall.frame);
    expect(wall.frame).toBeLessThan(receiver.frame);
    expect(sampler.stateAt(wall.frame)).toMatchObject({ outcome: 'cover', at: [expect.any(Number), expect.any(Number), 4.75] });
    const frost = sampler.sample(wall.frame - 1, 2, display);
    const trail = frost.vfx?.filter(({ phase }) => phase === 'travel') ?? [];
    expect(trail.length).toBeGreaterThan(0);
    expect(trail.flatMap(({ points }) => points).every((point) => point[2] <= 4.75 + 1e-6)).toBe(true);
    sampler.sample(receiver.frame, 6, display);
    sampler.sample(hit.frame, 0, display);
    expect(sampler.sample(wall.frame - 1, 2, display)).toEqual(frost);
  } finally {
    sampler.destroy();
  }
});
