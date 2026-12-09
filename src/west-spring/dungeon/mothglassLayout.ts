import type { Point, Position } from '../../free-roam/sim/types';

export type MothglassSide = 'west' | 'east';
export type MothglassTone = 'blue' | 'amber';
export type MothglassPhase = 'nursery' | 'gallery' | 'return' | 'clear';
export type MothglassRoom = 'nursery' | 'gallery';

export const mothglassLayout = {
  bounds: { x: 13, near: 16, far: -29 }, wall: { z: 2, opening: 2.65 },
  spawn: { x: 0, y: 0, z: 13.8 }, desk: { x: -3.15, y: 0, z: 12 },
  source: { nursery: { x: 0, y: 0, z: 12.5 }, gallery: { x: 0, y: 0, z: -2 } },
  prism: { nursery: { x: 0, y: 0, z: 8.5 }, gallery: { x: 0, y: 0, z: -6 } },
  ward: { x: -3.7, y: 0, z: -7.5 }, plate: { x: -8, y: 0, z: -15 },
  harvest: { west: { x: -8, y: 0, z: -22 }, east: { x: 8, y: 0, z: -22 } },
  roost: { nursery: { x: 0, y: 1.7, z: 4.3 }, gallery: { x: 0, y: 1.7, z: -14.5 } },
  guide: { nursery: { x: 2.2, y: 0, z: 11.2 }, gallery: { x: 2.2, y: 0, z: -3.2 } },
} as const;

export type MothglassBedId = 'nursery-west' | 'nursery-east' | 'west-near' | 'east-near' | 'west-far' | 'east-far';
export type MothglassBed = Position & { id: MothglassBedId; name: string; side: MothglassSide; tone: MothglassTone; room: MothglassRoom };
export const mothglassBeds: readonly MothglassBed[] = [
  { id: 'nursery-west', name: 'Nursery Moonleaf', room: 'nursery', side: 'west', tone: 'blue', x: -6.2, y: 0, z: 5.2 },
  { id: 'nursery-east', name: 'Nursery Copperbell', room: 'nursery', side: 'east', tone: 'amber', x: 6.2, y: 0, z: 5.2 },
  { id: 'west-near', name: 'West Moonleaf', room: 'gallery', side: 'west', tone: 'blue', x: -6.4, y: 0, z: -11 },
  { id: 'east-near', name: 'East Moonleaf', room: 'gallery', side: 'east', tone: 'blue', x: 6.4, y: 0, z: -11 },
  { id: 'west-far', name: 'West Copperbell', room: 'gallery', side: 'west', tone: 'amber', x: -6.4, y: 0, z: -21 },
  { id: 'east-far', name: 'East Copperbell', room: 'gallery', side: 'east', tone: 'amber', x: 6.4, y: 0, z: -21 },
];

export const mothglassBed = (id: MothglassBedId | null) => mothglassBeds.find(bed => bed.id === id);
export const mothglassDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const mothglassNear = (a: Point, b: Point, reach = 2) => mothglassDistance(a, b) <= reach;

export function mothglassBlocked(point: Point, radius: number, phase: MothglassPhase) {
  const { bounds, wall } = mothglassLayout;
  if (Math.abs(point.x) + radius >= bounds.x || point.z + radius >= bounds.near || point.z - radius <= bounds.far) return true;
  return Math.abs(point.z - wall.z) <= .55 + radius && (phase === 'nursery' || Math.abs(point.x) + radius > wall.opening);
}
