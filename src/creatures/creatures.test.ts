import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { actorSampleFrames, CELL, DIRECTIONS, PAGE_ROWS } from '../character/animations/framing';
import { disposeTree } from '../character/rig/geometry';
import { creatureSpecies, speciesIds } from './catalog';
import { resolveActorClip, rotateStage, sampleEncounter } from './encounterModel';
import { encounters } from './encounters';
import { joint, sampleClip, type Pose } from './model';

const commonActions = ['idle', 'alert', 'turn', 'settle', 'sleep', 'wake', 'feed', 'startle', 'flinch', 'recover', 'signal'];
const neutral = joint();

function expectOrdered(frames: readonly number[], end: number, label: string) {
  expect(frames, label).toEqual([...new Set(frames)].sort((a, b) => a - b));
  expect(frames.every((frame) => Number.isInteger(frame) && frame >= 0 && frame <= end), label).toBe(true);
}

function expectPosesNear(left: Pose, right: Pose, label: string) {
  for (const name of new Set([...Object.keys(left), ...Object.keys(right)])) {
    const a = left[name] ?? neutral, b = right[name] ?? neutral;
    for (const vector of ['position', 'rotation'] as const) {
      for (let i = 0; i < 3; i++) expect(a[vector][i], `${label}/${name}`).toBeCloseTo(b[vector][i], 7);
    }
  }
}

describe('Windscar creature library', () => {
  it('provides seven articulated species and all 157 promised clips', () => {
    expect(creatureSpecies.map(({ id }) => id)).toEqual(speciesIds);
    expect(creatureSpecies.map(({ clips }) => clips.length)).toEqual([20, 21, 21, 22, 23, 25, 25]);
    expect(creatureSpecies.flatMap(({ clips }) => clips)).toHaveLength(157);
    expect(DIRECTIONS).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(CELL).toBe(256);
    expect(PAGE_ROWS).toBe(8);
    for (const species of creatureSpecies) {
      const ids = species.clips.map(({ id }) => id);
      expect(new Set(ids).size, species.id).toBe(ids.length);
      expect(ids, species.id).toEqual(expect.arrayContaining(commonActions));
      const rig = species.createRig();
      try {
        rig.apply(sampleClip(species.clips.find(({ id }) => id === 'idle')!, 0));
        const box = new Box3().setFromObject(rig.root);
        expect(box.isEmpty(), species.id).toBe(false);
        expect(box.getSize(new Vector3()).toArray().every((part) => part > 0 && Number.isFinite(part)), species.id).toBe(true);
      } finally {
        disposeTree(rig.root);
      }
    }
  });

  it('resolves finite joints, exact cue samples, and seamless playback', () => {
    for (const species of creatureSpecies) {
      const rig = species.createRig();
      try {
        for (const clip of species.clips) {
          const label = `${species.id}/${clip.id}`;
          const authored = clip.keys.map(([frame]) => frame);
          expect(clip.frames, label).toBeGreaterThan(0);
          expectOrdered(authored, clip.frames, label);
          expect(authored[0], label).toBe(0);
          expect(authored.at(-1), label).toBe(clip.frames);
          expectOrdered(clip.travel.map(([frame]) => frame), clip.frames, label);
          expect(clip.travel.every(([, offset]) => offset.every(Number.isFinite)), label).toBe(true);

          const samples = actorSampleFrames(clip);
          expectOrdered(samples, clip.frames, label);
          expect(samples[0], label).toBe(0);
          for (const { frame, name } of clip.cues) {
            const at = clip.playback === 'loop' && frame === clip.frames ? 0 : frame;
            expect(samples, `${label}/${name}`).toContain(at);
          }

          if (clip.playback === 'loop') {
            expectPosesNear(clip.keys[0][1], clip.keys.at(-1)![1], label);
            expect(samples.at(-1), label).toBeLessThan(clip.frames);
            expectPosesNear(sampleClip(clip, clip.frames + .5), sampleClip(clip, .5), label);
          } else {
            expect(samples.at(-1), label).toBe(clip.frames);
            expectPosesNear(sampleClip(clip, clip.frames + 4), clip.keys.at(-1)![1], label);
          }
          const frames = new Set([...samples, ...authored, ...samples.map((frame) => frame + .5)]);
          for (const frame of frames) {
            const pose = sampleClip(clip, frame);
            const finite = Object.values(pose).every(({ position, rotation }) => [...position, ...rotation].every(Number.isFinite));
            expect(finite, `${label} frame ${frame}`).toBe(true);
            rig.apply(pose);
          }
        }
      } finally {
        disposeTree(rig.root);
      }
    }
  });
});

describe('Windscar curated encounters', () => {
  it('covers all seven creatures and the Traveler with valid deterministic timelines', () => {
    expect(encounters).toHaveLength(10);
    expect(new Set(encounters.map(({ id }) => id)).size).toBe(10);
    const actorTypes = new Set(encounters.flatMap(({ tracks }) => tracks.map(({ species }) => species)));
    expect([...actorTypes].sort()).toEqual([...speciesIds, 'traveler'].sort());
    for (const scene of encounters) {
      expect(scene.tracks.length, scene.id).toBeGreaterThan(1);
      expect(new Set(scene.tracks.map(({ id }) => id)).size, scene.id).toBe(scene.tracks.length);
      expect(scene.cues.length, scene.id).toBeGreaterThan(0);
      expectOrdered(scene.cues.map(({ frame }) => frame), scene.frames, scene.id);
      expect(sampleEncounter(scene, -7, 2), scene.id).toEqual(sampleEncounter(scene, 0, 2));
      expect(sampleEncounter(scene, scene.frames + 5, 7), scene.id).toEqual(sampleEncounter(scene, scene.frames, 7));
      for (const track of scene.tracks) {
        expect(track.path[0][0], track.id).toBe(0);
        expect(track.actions[0][0], track.id).toBe(0);
        expectOrdered(track.path.map(([frame]) => frame), scene.frames, track.id);
        expectOrdered(track.actions.map(([frame]) => frame), scene.frames, track.id);
        for (const [frame, id] of track.actions) {
          const clip = resolveActorClip(track.species, id);
          expect(clip.frames).toBeGreaterThan(0);
          expect(sampleEncounter(scene, frame, 0).actors.find((actor) => actor.id === track.id))
            .toMatchObject({ species: track.species, clip: id, frame: 0 });
        }
        for (const [frame, x, y, z, direction] of track.path) {
          expect(DIRECTIONS).toContain(direction);
          expect([x, y, z].every(Number.isFinite)).toBe(true);
          expect(sampleEncounter(scene, frame, 0).actors.find(({ id }) => id === track.id))
            .toMatchObject({ position: [x, y, z], direction });
        }
      }
      for (const { frame, effect, at } of scene.cues) {
        const straight = sampleEncounter(scene, frame, 0);
        const angled = sampleEncounter(scene, frame, 5);
        expect(straight.actors).toEqual(angled.actors);
        expect(straight.props).toEqual(angled.props);
        expect(straight.effects).toEqual(angled.effects);
        if (effect) expect(straight.effects).toContainEqual({ kind: effect, age: 0, position: at });
      }
    }
  });

  it('keeps the Shardback impact aligned to its cue during a Traveler encounter', () => {
    const scene = encounters.find(({ id }) => id === 'den-warning')!;
    const impact = scene.cues.find(({ effect }) => effect === 'impact')!;
    const sampled = sampleEncounter(scene, impact.frame, 0);
    expect(sampled.actors.find(({ species }) => species === 'shardback')).toMatchObject({ clip: 'impact', frame: 4 });
    expect(sampled.actors.some(({ species }) => species === 'traveler')).toBe(true);
    expect(rotateStage([0, .5, 2], 2)[0]).toBeCloseTo(2);
    expect(rotateStage([0, .5, 2], 2)[1]).toBe(.5);
    expect(rotateStage([0, .5, 2], 2)[2]).toBeCloseTo(0);
  });
});
