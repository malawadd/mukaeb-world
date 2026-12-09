import type { LanternRailCargo } from '../dungeon/lanternRailLayout';

export type LanternCargo = LanternRailCargo;
export type LanternResult = LanternCargo & { gallery: 'quiet' | 'iron' };
export type LanternCheckpoint = { room: 'gallery'; dry: boolean; cargo: LanternCargo } | {
  room: 'matron'; dry: boolean; cargo: LanternResult; cleared: 0 | 1 | 2 | 3;
};

export function readLanternCheckpoint(value: unknown): LanternCheckpoint | undefined {
  if (!value || typeof value !== 'object') return;
  const { room, dry, cargo, cleared } = value as Record<string, unknown>;
  if (typeof dry !== 'boolean' || !cargo || typeof cargo !== 'object') return;
  const { shipment, yard, integrity, gallery, sealSlot, strap } = cargo as Record<string, unknown>;
  if ((shipment !== 'light' && shipment !== 'ballast') || (yard !== 'bank' && yard !== 'iron')
    || typeof integrity !== 'number' || !Number.isFinite(integrity) || integrity < 0 || integrity > 100) return;
  if (sealSlot !== undefined && sealSlot !== 'left' && sealSlot !== 'right') return;
  if (strap !== undefined && (typeof strap !== 'number' || !Number.isFinite(strap) || strap < 0 || strap > 100)) return;
  const load = { shipment, yard, integrity, ...(sealSlot ? { sealSlot } : {}), ...(strap === undefined ? {} : { strap }) } satisfies LanternCargo;
  if (room === 'gallery') return { room, dry, cargo: load };
  if (room === 'matron' && (gallery === 'quiet' || gallery === 'iron') && (cleared === 0 || cleared === 1 || cleared === 2 || cleared === 3)) {
    return { room, dry, cargo: { ...load, gallery }, cleared };
  }
}

export function advanceLanternCheckpoint(current: LanternCheckpoint | undefined, candidate: LanternCheckpoint) {
  if (!current || (candidate.room === 'matron' && (current.room === 'gallery' || candidate.cleared > current.cleared))) return candidate;
  return current;
}
