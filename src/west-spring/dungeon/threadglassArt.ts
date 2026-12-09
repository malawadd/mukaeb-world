import type { SpringScenery } from '../rendererTypes';
import { archiveFloor, galleryStructure } from './threadglassGalleryArt';
import { threadglassBlocked, threadglassLayout as at } from './threadglassLayout';
import { archiveStations } from './threadglassStationsArt';

export const threadglassArt: SpringScenery = {
  tiles: archiveFloor(),
  art: [...galleryStructure(), ...archiveStations()],
  shades: [-1, 1].flatMap(side => [
    { x: side * 12.35, z: -1.50, rx: .87, rz: 8.7, opacity: .24, tint: 0x493449 },
    { x: side * 12.35, z: 10.65, rx: .93, rz: 6.4, opacity: .24, tint: 0x493449 },
    { x: side * 4.8, z: 3.77, rx: 2.25, rz: .67, opacity: .19, tint: 0x493449 },
  ]),
  heightAt: () => 0,
  // The entrance is open above the walkable floor, giving the trailing camera room at spawn.
  blocked(point, radius) {
    return point.y >= 4.2 || point.y >= 1.0 && point.z + radius >= at.bounds.near
      ? false : threadglassBlocked('archive', point, radius);
  },
  interior: { background: 0x554661, fill: 0xc8b1dd, sun: 0xffd6ac, tint: 0xf5e4e7 },
};
