import type { Position } from '../../free-roam/sim/types';
import type { TutorialCue, TutorialState } from './types';

export function cue(world: TutorialState, name: TutorialCue, at: Position = world.player): TutorialState {
  const { x, y, z } = at;
  const event = { id: world.nextEventId, tick: world.tick, cue: name, at: { x, y, z } };
  return { ...world, nextEventId: event.id + 1, events: [...world.events.slice(-23), event] };
}
