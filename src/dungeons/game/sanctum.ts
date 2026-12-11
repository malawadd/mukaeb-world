import type { BossId, GearId } from '../catalog';
import type { GameState } from './model';
import { createGame } from './world';
import { firstScale, sealSites } from './sanctumRules';

export { activeSeal, sanctumFloor, sanctumHint, sanctumScale, sealRadius, withinHall } from './sanctumRules';

export function createSanctum(id: BossId, gear: GearId): GameState {
  const s = createGame(id, gear, true);
  s.player = { x: 0, z: 12 };
  s.boss = { x: 0, z: -7 };
  s.facing = Math.PI;
  s.bossFacing = 0;
  s.wait = 1.24;
  s.sanctum = {
    objective: 'waiting', timer: 0, transition: 0, scale: firstScale[id],
    seals: sealSites[id].map(([x, z]) => ({ x, z, value: 0 })),
  };
  return s;
}
