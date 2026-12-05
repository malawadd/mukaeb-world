import { groundHeight } from './terrain';
import type { Monument } from './types';

function structure(id: string, kind: Monument['kind'], x: number, z: number, w: number, h: number, d: number, color: number): Monument {
  return { id, kind, x, y: groundHeight(x, z), z, w, h, d, color };
}

const clay = 0xb47453, sandstone = 0xbb825f, pale = 0xd29b6f, brick = 0x9f6347;

export const spineStructureSolids: readonly Monument[] = [
  structure('spine-court-windcatcher', 'building', -22, -5, 4.0, 12, 4.2, clay),
  structure('spine-court-cloth-tower', 'building', -34, -5, 3.8, 10.2, 4.2, brick),
  structure('spine-court-step-house', 'building', -42, -7, 5.5, 6, 4.7, sandstone),
  structure('spine-court-bell-loft', 'building', -3.8, -11.4, 3.1, 8.9, 3.3, pale),
  structure('spine-court-sun-room', 'building', 14, .1, 4.9, 6.7, 4.0, clay),
  structure('spine-court-gatehouse', 'building', 18, -8, 6, 6.6, 5, clay),
  structure('spine-canyon-fin-south', 'rock', 25, -17, 7.4, 9.5, 6.8, sandstone),
  structure('spine-canyon-fin-north', 'rock', 24, -45, 9, 14.4, 6, pale),
  structure('spine-canyon-shelter', 'building', 29, -53, 6, 5.3, 4, sandstone),
  structure('spine-ridge-fin-west', 'rock', 80, -129, 7, 10.6, 12.5, sandstone),
  structure('spine-ridge-fin-east', 'rock', 136, -115, 7, 12, 7, pale),
  structure('spine-ridge-weather-store', 'building', 111, -144, 5.5, 6, 5.2, brick),
  structure('spine-northwatch-hall', 'building', -135, -104, 7, 5.4, 6.1, sandstone),
  structure('spine-northwatch-split-fin', 'rock', -129, -66, 6.4, 7.2, 4.2, pale),
  structure('spine-east-granary', 'building', 82, 12, 6.1, 7.2, 6.2, brick),
  structure('spine-east-waystation', 'building', 91, 19, 6.2, 5.4, 6.4, clay),
  structure('spine-glasswind-depot', 'building', 84, 122, 6.2, 4.9, 5.8, sandstone),
  structure('spine-spring-hall', 'building', -133, 108, 6.2, 5.3, 5.5, clay),
];
