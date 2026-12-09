import { describe, expect, it } from 'vitest';
import { createStoryBasinVisit, parkBasinVisit } from '../storyBasinVisit';
import { blocked, canLand } from './collision';
import { POINTS } from './layout';
import { marketGate, marketGateSolids } from './marketGate';
import type { RoamSnapshot } from './types';
import { createRoam, EMPTY_INPUT, stepRoam } from './world';

function cross(world: RoamSnapshot) {
  let approached = world;
  for (let tick = 0; tick < 50; tick++) {
    approached = stepRoam(approached, { ...EMPTY_INPUT, z: 1 });
  }
  return approached;
}

const interact = { ...EMPTY_INPUT, interact: true };

describe('Caravan Exchange gate', () => {
  it('offers a reachable Story prompt without adding it to the standalone basin', () => {
    const sandbox = cross(createRoam());
    const story = cross(createStoryBasinVisit().snapshot);
    expect(sandbox.prompt?.kind).not.toBe('market');
    expect(story.prompt).toEqual({ kind: 'market', label: 'Enter Caravan Exchange' });
    expect(story.player.z).toBeCloseTo(marketGate.z);
    expect(canLand(story, marketGate)).toBe(true);
    expect(blocked(story, marketGateSolids[0])).toBe(true);
    expect(stepRoam(story, interact).marketGate).toBe('requested');
  });

  it('does not send mounted, airborne, or cargo-carrying players through the gate', () => {
    const story = cross(createStoryBasinVisit().snapshot);
    for (const ride of ['horse', 'driver', 'passenger', 'flight'] as const) {
      const player = { ...story.player, ride };
      expect(stepRoam({ ...story, player }, interact).marketGate).toBe('open');
    }
    const delivery = { ...story.life.delivery, helpOwner: 'player' as const };
    expect(stepRoam({ ...story, life: { ...story.life, delivery } }, interact).marketGate).toBe('open');
  });

  it('parks the live visit at a clear return point and keeps its simulation state and camera', () => {
    const visit = createStoryBasinVisit();
    const reached = cross(visit.snapshot);
    const field = { ...reached.field, discovered: ['court-awning'], finds: ['saffron-bobbin'] };
    const departed = stepRoam({ ...reached, field }, interact);
    visit.camera.rotate(.45, .1);
    const pose = visit.camera.read();
    parkBasinVisit(visit, departed, 'perspective');

    expect(visit.snapshot.tick).toBe(departed.tick);
    expect(visit.snapshot.field.finds).toContain('saffron-bobbin');
    expect(visit.snapshot.life).toBe(departed.life);
    expect(visit.snapshot.frontier).toBe(departed.frontier);
    expect(visit.snapshot.player).toMatchObject(POINTS.spawn);
    expect(visit.snapshot.prompt?.kind).not.toBe('market');
    expect(canLand(visit.snapshot, visit.snapshot.player)).toBe(true);
    expect(visit.camera.read()).toBe(pose);
    expect(stepRoam(cross(visit.snapshot), interact).marketGate).toBe('requested');
  });
});
