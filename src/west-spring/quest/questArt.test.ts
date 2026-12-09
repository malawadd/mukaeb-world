import { describe, expect, it } from 'vitest';
import { springBlocked } from '../scenery';
import { loomAftermath } from '../dungeon/loomHubArt';
import { springHeightAt } from '../terrain';
import { questActors } from './questActors';
import { emptyQuestBook } from './questBook';
import { questResponses } from './questResponses';
import { charterSites } from './questSites';
import { questWagon, type DepartureBook } from './questWagon';

function scene(x: number, z: number, flags: DepartureBook['flags'] = {}) {
  return { tick: 0, player: { x, y: springHeightAt(x, z), z }, book: { ...emptyQuestBook(), flags } };
}

describe('Quest world response art', () => {
  it('shows the glaze that the Glass Loom actually issued', () => {
    const lot = (blue: boolean) => loomAftermath({ ...emptyQuestBook(), flags: { loomResolved: true, loomRepair: true },
      loomCheckpoint: { phase: 'clear', marks: { amber: !blue, blue }, grade: 'repair', fouls: 0 } })[0].boxes.slice(2);
    expect(new Set(lot(true).map(box => box.color)).size).toBe(1);
    expect(new Set(lot(false).map(box => box.color)).size).toBe(1);
    expect(lot(true)[0].color).not.toBe(lot(false)[0].color);
  });

  it('gives eight job leads distinct grounded bodies at clear interaction points', () => {
    const leads = ['sana', 'intake-tech', 'intake-refuge', 'irrigation-advisor', 'kite-base',
      'kite-landing', 'charter-kiln', 'freight-ready'];
    const designs = leads.map((id) => {
      const station = charterSites.find((entry) => entry.id === id)!;
      const local = scene(station.x, station.z);
      const body = questActors(local, false).find((group) => group.id === 'quest-actor-' + id)!;
      expect(body.boxes.length).toBeGreaterThan(20);
      expect(body.y).toBe(local.player.y);
      expect(springBlocked(body, .37, 2.66), id).toBe(false);
      return body.boxes.map(({ color, w, h, d }) => [color, w, h, d]).join(':');
    });
    expect(new Set(designs).size).toBe(leads.length);
  });

  it('shares rehearsal residents without duplicating Razan at the two quest desks', () => {
    const terrace = questActors(scene(4, 64), false);
    expect(terrace.some(({ id }) => id === 'quest-actor-manifest-zahra' || id === 'quest-actor-freight-rafi')).toBe(false);
    const kiln = scene(92, 44);
    const normal = questActors(kiln, false).map(({ id }) => id);
    expect(normal).toContain('quest-actor-charter-kiln');
    expect(normal).not.toContain('quest-actor-audit-stamp');
    const register = { ...kiln, book: { ...kiln.book, progress: { 'two-marks': 'register' } } };
    const alternate = questActors(register, false).map(({ id }) => id);
    expect(alternate).not.toContain('quest-actor-charter-kiln');
    expect(alternate).toContain('quest-actor-audit-stamp');
  });

  it('freezes idle gesture motion on request while retaining roles and positions', () => {
    const terrace = scene(2.42, 68.4);
    expect(questActors(terrace, true)).toEqual(questActors({ ...terrace, tick: 3600 }, true));
    expect(questActors(terrace, false)).not.toEqual(questActors({ ...terrace, tick: 3600 }, false));
  });

  it('makes both water release decisions, shade, roots, meals and crockery outcomes visible', () => {
    const names = (result: ReturnType<typeof questResponses>) => result.map(({ id }) => id);
    expect(names(questResponses(scene(-53, -11, { brakeFitted: true, deepRelease: true }), true)))
      .toContain('quest-response-nursery-release');
    expect(names(questResponses(scene(-53, -11, { brakeFitted: true, townRelease: true }), true)))
      .toContain('quest-response-town-release');
    expect(names(questResponses(scene(26, 38, { shadeSold: true, rootsNursery: true, mealCaravan: true, auditRepacked: true }), true)))
      .toEqual(expect.arrayContaining(['quest-response-shade-lot', 'quest-response-nursery-mother-stock',
        'quest-response-caravan-meal-served', 'quest-response-crockery-repacked']));
    expect(names(questResponses(scene(26, 38, { shadeHung: true, rootsHerbs: true, mealShared: true, auditSupervised: true }), true)))
      .toEqual(expect.arrayContaining(['quest-response-guest-shade', 'quest-response-shared-herb-starts',
        'quest-response-guest-meal-served', 'quest-response-crockery-supervised']));
  });

  it('moves the departure wagon from the fixed dispatch tick and leaves the loading bay clear', () => {
    const parked = scene(6.9, 123.4, { freightCleared: true, freightFruit: true }).book;
    expect(questWagon(parked, 1900, false)[0].id).toBe('quest-response-charter-wagon');
    const departed = { ...parked, departedAt: 2000, flags: { ...parked.flags, wagonDeparted: true } as const };
    expect(questWagon(departed, 2000, false)[0].z).toBe(questWagon(parked, 1900, false)[0].z);
    expect(questWagon(departed, 2110, true)[0].z).toBeGreaterThan(questWagon(departed, 2000, false)[0].z);
    expect(questWagon(departed, 2110, true)[0].z).toBe(questWagon(departed, 2110, false)[0].z);
    expect(questWagon(departed, 2500, false).map(({ id }) => id)).toEqual(['quest-response-cleared-wagon-bay']);
  });
});
