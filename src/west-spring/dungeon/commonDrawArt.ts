import type { SpringScenery } from '../rendererTypes';
import { commonDrawBlocked, commonDrawLayout as at } from './commonDrawLayout';
import { commonDrawStations } from './commonDrawStationArt';
import { commonWeirStructure, drawWeirFloor } from './commonDrawWeirArt';

export const commonDrawArt: SpringScenery = {
  tiles: drawWeirFloor(),
  art: [...commonWeirStructure(), ...commonDrawStations()],
  shades: [-1, 1].flatMap(side => [
    { x: side * 12.4, z: 8.6, rx: .76, rz: 6.8, opacity: .21, tint: 0x5b574f },
    { x: side * 12.4, z: -3.7, rx: .86, rz: 6.4, opacity: .23, tint: 0x57616a },
    { x: side * 12.4, z: -17.1, rx: .96, rz: 5.7, opacity: .23, tint: 0x57616a },
  ]),
  heightAt: () => 0,
  blocked(point, radius) {
    return point.y >= 5.2 || point.y >= 1.0 && point.z + radius >= at.bounds.near
      ? false : commonDrawBlocked('return', point, radius);
  },
  interior: { background: 0x8ab7ce, fill: 0xc5e5fa, sun: 0xffe4a8, tint: 0xfff0cd },
};
