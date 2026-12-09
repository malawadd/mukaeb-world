import { describe, expect, it } from 'vitest';
import { blocked, canLand } from '../collision';
import { groundHeight } from '../terrain';
import type { Player, Position, RoamSnapshot } from '../types';
import { createRoam, EMPTY_INPUT, stepRoam } from '../world';
import { advanceActivity, startActivityAction } from './activityRuntime';
import { fieldInteraction } from './field';
import { fieldSitesById } from './sites';
import { SPINE_ACTIVITIES, SPINE_SITES, spineCarriedToken, spineCompleted, type SpineActivityId } from './spineActivities';

function moveTo(world: RoamSnapshot, point: Position, ride: Player['ride'] = 'foot'): RoamSnapshot {
  return { ...world, player: { ...world.player, ...point, ride } };
}

function interact(world: RoamSnapshot) {
  return stepRoam(world, { ...EMPTY_INPUT, interact: true });
}

describe('Windscar district activities', () => {
  it('keeps old starts in the original basin and suppresses the two duplicate salt prompts in the preview', () => {
    for (const [activity, station] of [['deema-salt-sort', 'salt-frames'], ['glasswind-salt-load', 'glasswind-salt-load']]) {
      const site = fieldSitesById.get(station)!;
      const preview = { id: 'flats', variant: 0, changed: false } as const;
      expect(startActivityAction(moveTo(createRoam(), site))?.id).toBe(`start-${activity}`);
      const world = moveTo(createRoam('settlement', { preview }), site);
      expect(startActivityAction(world)?.id).not.toBe(`start-${activity}`);
    }
  });

  it('places all interaction stations on clear supported surfaces', () => {
    const world = createRoam();
    for (const site of SPINE_SITES) expect(canLand(world, site), site.name).toBe(true);
    for (const activity of SPINE_ACTIVITIES) {
      if (activity.mode === 'route') {
        for (const station of activity.stations) expect(canLand(world, station), station.label).toBe(true);
      }
      if (activity.mode === 'flight') {
        for (const gate of activity.gates) {
          expect(blocked(world, gate, .65, 1.75), `flight gate at ${gate.x}, ${gate.z}`).toBe(false);
          if (gate.landing) expect(canLand(world, gate), `landing at ${gate.x}, ${gate.z}`).toBe(true);
        }
      }
    }
  });

  it('advances the six physical routes, honors the cart bay, and records their payoff', () => {
    for (const entry of SPINE_ACTIVITIES) {
      if (entry.mode !== 'route') continue;
      const site = SPINE_SITES.find(({ id }) => id === entry.siteId)!;
      let world = interact(moveTo(createRoam(), site));
      expect(world.field.activeTrial?.id, entry.id).toBe(entry.id);
      for (const [index, station] of entry.stations.entries()) {
        if (station.requiresCart) {
          const waiting = interact(moveTo(world, station));
          expect(waiting.field.activeTrial?.nextGate).toBe(index);
          expect(waiting.notice).toContain('Bring your cart');
          const { x, y, z } = station;
          world = { ...waiting, vehicles: { ...waiting.vehicles, cart: { x, y, z, speed: 0, yaw: 0 } } };
        }
        const next = interact(moveTo(world, station));
        if (index === 0 && entry.id === 'court-roof-dispatch') expect(spineCarriedToken(next)).toBe('ribbon-spool');
        if (index === 0 && entry.id === 'canyon-spillway-check') expect(spineCarriedToken(next)).toBe('water-seal');
        if (index + 1 < entry.stations.length) expect(next.field.activeTrial?.nextGate, station.label).toBe(index + 1);
        world = next;
      }
      expect(world.field.activeTrial, entry.id).toBeNull();
      expect(spineCompleted(world, entry.id as SpineActivityId), entry.id).toBe(true);
      expect(world.notice, entry.id).toBe(entry.completion);
      expect(spineCarriedToken(world)).toBeNull();
    }
  });

  it('does not interact with an upper route station from its ground projection', () => {
    const activity = SPINE_ACTIVITIES.find(({ id }) => id === 'canyon-spillway-check');
    const site = SPINE_SITES.find(({ id }) => id === activity?.siteId)!;
    if (activity?.mode !== 'route') throw new Error('Canyon route missing');
    const started = interact(moveTo(createRoam(), site));
    const progressed = interact(moveTo(started, activity.stations[0]));
    const upper = activity.stations[1];
    const under = moveTo(progressed, { ...upper, y: groundHeight(upper.x, upper.z) });
    expect(fieldInteraction(under)?.id).not.toBe('canyon-spillway-check:2');
    expect(interact(under).field.activeTrial?.nextGate).toBe(1);
    expect(fieldInteraction(moveTo(progressed, upper))?.id).toBe('canyon-spillway-check:2');
  });

  it('requires two controlled landings and rejects hovering over the glowing pads', () => {
    const activity = SPINE_ACTIVITIES.find(({ id }) => id === 'ridge-sky-beacon');
    const site = SPINE_SITES.find(({ id }) => id === activity?.siteId)!;
    if (activity?.mode !== 'flight') throw new Error('Ridge flight route missing');
    let world = interact(moveTo(createRoam(), site));
    for (const [index, gate] of activity.gates.entries()) {
      if (gate.landing) {
        const hovering = moveTo(world, { ...gate, y: gate.y + 1 }, 'flight');
        expect(advanceActivity(hovering, world).field.activeTrial?.nextGate).toBe(index);
        const under = moveTo(world, { ...gate, y: gate.y - 3 }, 'foot');
        expect(advanceActivity(under, world).field.activeTrial?.nextGate).toBe(index);
      }
      const next = moveTo({ ...world, tick: world.tick + 40 }, gate, gate.landing ? 'foot' : 'flight');
      world = advanceActivity(next, world);
      if (index + 1 < activity.gates.length) expect(world.field.activeTrial?.nextGate).toBe(index + 1);
    }
    expect(spineCompleted(world, 'ridge-sky-beacon')).toBe(true);
    expect(world.field.activeTrial).toBeNull();
  });
});
