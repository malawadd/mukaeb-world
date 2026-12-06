import type { Position } from '../types';

const sweepStep = .16;

export function ahead(origin: Position, yaw: number, distance: number): Position {
  return { x: origin.x + Math.sin(yaw) * distance, y: origin.y, z: origin.z + Math.cos(yaw) * distance };
}

function between(from: Position, to: Position, part: number): Position {
  return { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part, z: from.z + (to.z - from.z) * part };
}

function sampleCount(from: Position, to: Position) {
  return Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) / sweepStep));
}

type SegmentStop = { at: Position };

export function sweepSpell<Contact extends SegmentStop>(
  from: Position, to: Position, test: (at: Position, previous: Position) => Contact | undefined,
): Contact | SegmentStop {
  const count = sampleCount(from, to);
  let clear = from;
  for (let index = 1; index <= count; index++) {
    const at = between(from, to, index / count);
    const contact = test(at, clear);
    if (contact) return contact;
    clear = at;
  }
  return { at: to };
}

export function clearSpellSegment(from: Position, to: Position, solidAt: (point: Position) => boolean) {
  const count = sampleCount(from, to);
  for (let index = 1; index < count; index++) {
    if (solidAt(between(from, to, index / count))) return false;
  }
  return true;
}
