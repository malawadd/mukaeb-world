import { describe, expect, it } from 'vitest';
import { createSoundCursor } from '../basinSfx';
import { createSound, emitSound } from './sound';
import { createRoam } from './world';

describe('Windscar sound events', () => {
  it('keeps the latest 20 spatial cues, without repeating the same cue at the same position in one tick', () => {
    const world = { ...createRoam(), sound: createSound() };
    let state = world;
    for (let tick = 0; tick < 27; tick++) {
      state = emitSound({ ...state, tick }, 'field-pickup');
      expect(emitSound(state, 'field-pickup')).toBe(state);
    }

    expect(world.sound.events).toEqual([]);
    expect(state.sound.events.map(({ id }) => id)).toEqual(Array.from({ length: 20 }, (_, i) => i + 8));
    expect(state.sound.events[0].at).toEqual({ x: world.player.x, y: world.player.y, z: world.player.z });
    expect(emitSound(state, 'field-pickup', { x: 4, y: 0, z: 5 }).sound.nextId).toBe(29);
  });

  it('plays one event across repeated snapshots and skips muted or stale cues', () => {
    const consume = createSoundCursor();
    const world = { ...createRoam(), sound: createSound() };
    expect(consume(world.sound, 0, false).events).toEqual([]);
    const cast = emitSound({ ...world, tick: 25 }, 'ember-bolt-release');
    expect(consume(cast.sound, 25, false).events).toEqual(cast.sound.events);
    expect(consume(cast.sound, 26, false).events).toEqual([]);
    const hit = emitSound({ ...cast, tick: 29 }, 'ember-bolt-impact');
    expect(consume(hit.sound, 29, true).events).toEqual([]);
    expect(consume(hit.sound, 30, false).events).toEqual([]);
    const sighting = emitSound({ ...hit, tick: 32 }, 'ridge-kite');
    expect(consume(sighting.sound, 90, false).events).toEqual([]);
    const newVisit = emitSound({ ...world, tick: 2 }, 'field-discovery');
    expect(consume(newVisit.sound, 2, false)).toEqual({ events: newVisit.sound.events, reset: true });
  });
});
