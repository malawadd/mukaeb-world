import { mothglassBeds, type MothglassBedId } from './mothglassLayout';
import { readyMothglassLot, type MothglassCheckpoint } from './mothglassState';

const phases = ['nursery', 'gallery', 'return', 'clear'] as const;
const starter = ['nursery-west', 'nursery-east'] as const;

export function readMothglassCheckpoint(value: unknown): MothglassCheckpoint | undefined {
  if (!value || typeof value !== 'object') return;
  const raw = value as Record<string, unknown>;
  const phase = phases.find(kind => kind === raw.phase), site = raw.site;
  if (!phase || !Array.isArray(raw.bloomed) || (site !== null && site !== 'west' && site !== 'east')) return;
  const rawBeds: unknown[] = raw.bloomed;
  const bloomed = mothglassBeds.filter(bed => rawBeds.includes(bed.id)).map(bed => bed.id);
  if (rawBeds.length !== bloomed.length) return;
  const nursery = starter.filter(id => bloomed.includes(id)).length;
  if (phase === 'nursery' ? nursery >= 2 || bloomed.length !== nursery : nursery !== 2) return;
  const paired = (['west', 'east'] as const).every(side => !bloomed.includes(`${side}-far` as MothglassBedId) || bloomed.includes(`${side}-near` as MothglassBedId));
  if (!paired) return;
  if (phase === 'return' || phase === 'clear') {
    if (!site || !readyMothglassLot(bloomed, site)) return;
  } else if (site !== null) return;
  return { phase, bloomed, site };
}

export function advanceMothglassCheckpoint(current: MothglassCheckpoint | undefined, proposed: MothglassCheckpoint) {
  const next = readMothglassCheckpoint(proposed);
  if (!next) return current;
  if (!current) return next;
  if (current.phase === 'clear' || phases.indexOf(next.phase) < phases.indexOf(current.phase) ||
    current.bloomed.some(id => !next.bloomed.includes(id)) || current.site && next.site !== current.site) return current;
  return current.phase === next.phase && current.site === next.site && current.bloomed.length === next.bloomed.length ? current : next;
}
