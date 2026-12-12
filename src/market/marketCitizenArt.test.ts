import { sharedPlanes } from '../../tests/helpers/coplanarFaces';
import { expect, it } from 'vitest';
import { box, type CubeArt } from '../free-roam/renderers/cubeArt';
import { paintCitizen } from '../free-roam/renderers/lifeArt';
import { makeStreetCitizen } from '../integration-lab/labStreetCitizen';
import { kilnCrew } from '../west-spring/dungeon/kilnPeople';
import { vaultCompanion } from '../west-spring/dungeon/vaultPeople';
import { dispatchPorter } from './marketCargoArt';
import { cargos, createMarketCrowd } from './marketCrowd';
import { promenades } from './marketPromenades';

const origin = { x: 0, y: 0, z: 0, yaw: 0 };

it('catches the rotated, overlapping bottoms of the original copper ore load', () => {
  const ore = [box(-.18, .9, .81, .33, .24, .54, 0xa85737, -.15), box(.16, .9, .85, .35, .22, .46, 0xc57548, .09)];
  expect(sharedPlanes(ore)).toEqual(['0 ↔ 1 normal 0,-10000,0']);
});

it('keeps held loads at a fixed height relative to both hands while walking', () => {
  const load = box(0, .61, .77, .7, .42, .61, 0x754934);
  for (const stride of [-1, -.5, 0, .25, .9]) {
    const parts: CubeArt[] = [];
    paintCitizen(parts, origin, 0x975232, 0xcda778, { stride, wave: stride * .1, load: [load] });
    const cargo = parts.find(p => p.color === load.color)!;
    const hands = parts.filter(p => p.color === 0xcda778 && p.w === 1.92 * .13);
    expect(hands).toHaveLength(2);
    for (const hand of hands) expect(hand.y - cargo.y).toBeCloseTo(.51 * 1.92 - load.y);
    expect(sharedPlanes(parts)).toEqual([]);
  }
});

it('keeps boots, cuffs and headwear clear in full and small citizen poses', () => {
  const hat = box(0, 2.11, 0, 1.52, .18, 1.32, 0xbd8233);
  for (const small of [false, true]) for (const seated of [false, true]) {
    for (const stride of [-1, 0, .5, 1]) {
      const parts: CubeArt[] = [];
      paintCitizen(parts, origin, 0x975232, 0xcda778, { seated, stride, wave: 0, headwear: [hat] }, small);
      expect(sharedPlanes(parts)).toEqual([]);
      const brim = parts.find(part => part.color === hat.color)!;
      expect(brim.y).toBeCloseTo(hat.y + Math.abs(stride) * .055 - (seated ? .26 : 0));
    }
  }
});

it('separates the hat and cargo bands on each market porter', () => {
  const crowd = createMarketCrowd();
  for (const item of cargos) for (const distance of [0, .4, 1]) {
    const boxes: CubeArt[] = [];
    dispatchPorter(crowd, item).paint!(boxes, { ...origin, distance, walking: !!distance }, false);
    expect(sharedPlanes(boxes), item).toEqual([]);
  }
});

it('keeps the market crowd outfits distinct during a walk and conversation', () => {
  for (const [index, entry] of promenades.entries()) for (const walking of [false, true]) {
    const boxes: CubeArt[] = [];
    const resident = makeStreetCitizen({ read: () => undefined, carry: entry.carry,
      speaking: () => entry.carry ? undefined : { text: 'Ready!', age: .4 } }, index);
    resident.paint(boxes, { ...origin, distance: .71, walking }, .4, false);
    expect(sharedPlanes(boxes), 'resident ' + index).toEqual([]);
  }
});

it('keeps dungeon uniforms and their equipment clear during movement', () => {
  for (const tick of [0, 7, 18, 33, 45]) {
    for (const role of ['narin', 'sami'] as const) {
      expect(sharedPlanes(kilnCrew(role, origin, tick, false, true).boxes), role).toEqual([]);
    }
    for (const index of [0, 1]) {
      expect(sharedPlanes(vaultCompanion(origin, index, tick, false).boxes)).toEqual([]);
    }
  }
});
