import type { PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import type { SpringScenery } from '../rendererTypes';
import { mothglassPalette as p } from './mothglassArtKit';
import { mothglassLighting, mothglassShadeArt } from './mothglassArtLight';
import { mothglassBloomArt, mothglassGateArt, mothglassKeeperArt, mothglassTrayArt } from './mothglassArtLiving';
import { mothglassMothArt } from './mothglassArtMoth';
import { mothglassFloor, mothglassStructure } from './mothglassArtRooms';
import { mothglassStations } from './mothglassArtStations';
import { mothglassBlocked } from './mothglassLayout';
import type { MothglassState } from './mothglassState';

const scenery: SpringScenery = {
  tiles: mothglassFloor(),
  art: [...mothglassStructure(), ...mothglassStations()],
  shades: [-1, 1].flatMap(side => [10, 4.6, -4.8, -14.2, -23.4].map(z => ({
    x: side * 12.35, z, rx: 1.07, rz: 3.6, opacity: .27, tint: p.mortar,
  }))),
  heightAt: () => 0,
  blocked: (point, radius) => point.y < 4.5 && mothglassBlocked(point, radius, 'gallery'),
  interior: { background: 0x91a8c1, fill: 0xd2ddf3, sun: 0xffd49f, tint: 0xfff3e6 },
};

export function mothglassScenery(): SpringScenery {
  return scenery;
}

export function mothglassEffects({ house, player }: { house: MothglassState; player?: Position & { yaw: number } },
  reduced: boolean): PropGroup[] {
  return [...mothglassGateArt(house), ...mothglassLighting(house, reduced), ...mothglassShadeArt(house, reduced),
    ...mothglassBloomArt(house, reduced), mothglassKeeperArt(house, reduced), ...mothglassMothArt(house, reduced),
    ...mothglassTrayArt(house, player)];
}
