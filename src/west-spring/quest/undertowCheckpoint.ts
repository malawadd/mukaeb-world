import type { VaultRoom, VaultState } from '../dungeon/vaultSimulation';

const rooms: readonly VaultRoom[] = ['water', 'animal', 'boss'];
type Count = 0 | 1 | 2 | 3;
export type UndertowCheckpoint = { room: VaultRoom; latch: boolean; cuts: 0 | 1 | 2; bank: 'west' | 'east' | null;
  coils: Count; conductor: Count; dry: boolean };

export function readUndertowCheckpoint(value: unknown): UndertowCheckpoint | undefined {
  if (!value || typeof value !== 'object') return;
  const { room, latch, cuts, bank, coils, conductor, dry } = value as Record<string, unknown>;
  const chamber = rooms.find(name => room === name);
  const count = (value: unknown): value is Count => value === 0 || value === 1 || value === 2 || value === 3;
  if (!chamber || typeof dry !== 'boolean' || typeof latch !== 'boolean' || !count(cuts) || cuts === 3 ||
    !count(coils) || !count(conductor) || (bank !== 'west' && bank !== 'east' && bank !== null)) return;
  if (chamber === 'water' && cuts > 0 || chamber !== 'water' && !latch || chamber !== 'boss' && coils > 0 ||
    chamber === 'boss' && cuts !== 2 || !!bank !== (chamber === 'animal' && cuts > 0)) return;
  return { room: chamber, latch, cuts, bank, coils, conductor, dry };
}

function milestone(checkpoint: UndertowCheckpoint) {
  return checkpoint.room === 'water' ? Number(checkpoint.latch) : checkpoint.room === 'animal' ? 2 + checkpoint.cuts : 5 + checkpoint.coils;
}

export function advanceUndertowCheckpoint(saved: UndertowCheckpoint | undefined, next: UndertowCheckpoint) {
  if (saved && milestone(saved) >= milestone(next) || !milestone(next)) return saved;
  return readUndertowCheckpoint(next) ?? saved;
}

export function undertowCheckpoint(world: VaultState): UndertowCheckpoint {
  const cuts = world.rooms.animal.stage;
  return { room: world.room, latch: world.rooms.water.round > 0, cuts,
    bank: world.room !== 'animal' || cuts === 0 ? null : world.rooms.animal.pup.x < 0 ? 'west' : 'east',
    coils: world.boss.stage as Count, conductor: world.boss.conductor as Count, dry: world.dry };
}
