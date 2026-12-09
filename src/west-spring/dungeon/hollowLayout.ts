import type { Point, Position } from '../../free-roam/sim/types';

export type HollowSide = 'west' | 'east';
export type HollowSupply = 'nursery' | 'growers';
export type HollowPhase = 'survey' | 'carry' | 'pair' | 'return' | 'clear';
export type HollowActor = Position & { id: string; run: boolean; interact: boolean; attack: boolean; cast?: boolean; yaw?: number };
export type HollowGuide = { objective: string; detail: string; notice: string; prompt: string | null; warning: boolean; tool?: string };

export const hollowSides = ['west', 'east'] as const;
export const hollowLayout = {
  spawn: { x: 0, z: 13 }, samples: { west: { x: -5, z: 9 }, east: { x: 5, z: 9 } },
  stock: { x: 0, z: 6 }, gates: { west: { x: -6, z: 2 }, east: { x: 6, z: 2 } },
  catches: { west: { x: -8, z: 0 }, east: { x: 8, z: 0 } },
  shutters: { west: { x: -6, z: -4 }, east: { x: 6, z: -4 } },
  bells: { west: { x: -8, z: -8 }, east: { x: 8, z: -8 } },
  beds: { west: { x: -4, z: -11 }, east: { x: 4, z: -11 } },
  returnDesk: { x: 0, z: 12 }, kiteRoost: { x: 0, z: -18 },
  pairSpawn: { west: { x: -6, z: -.75 }, east: { x: 6, z: -.75 } },
  wall: { z: 2, halfDepth: .35, opening: 1.95 },
  bounds: { x: 13, near: 16, far: -20 },
} as const;

export const hollowDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const hollowNear = (actor: Position, point: Point, reach = 1.85) => Math.abs(actor.y) < 1.2 && hollowDistance(actor, point) <= reach;
export const hollowOther = (side: HollowSide): HollowSide => side === 'west' ? 'east' : 'west';
export const hollowSideName = (side: HollowSide) => side === 'west' ? 'West' : 'East';

export function hollowGateBlocked(phase: HollowPhase, at: Point, radius = 0) {
  const { wall, bounds } = hollowLayout;
  if (Math.abs(at.x) + radius > bounds.x || at.z + radius > bounds.near || at.z - radius < bounds.far) return true;
  if (Math.abs(at.z - wall.z) >= wall.halfDepth + radius) return false;
  return phase === 'survey' || !hollowSides.some(side => Math.abs(at.x - hollowLayout.gates[side].x) + radius <= wall.opening);
}
