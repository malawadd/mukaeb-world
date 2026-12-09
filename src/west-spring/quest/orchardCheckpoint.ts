export type OrchardRoute = 'span' | 'bank';
export type OrchardStock = 'living' | 'dry';

export type OrchardCheckpoint = { room: 'graft'; dry: boolean; route: OrchardRoute } | {
  room: 'engine'; dry: boolean; route: OrchardRoute; stock: OrchardStock; seated: 0 | 1 | 2 | 3;
};

export function readOrchardCheckpoint(value: unknown): OrchardCheckpoint | undefined {
  if (!value || typeof value !== 'object') return;
  const checkpoint = value as Record<string, unknown>;
  const { room, dry, route, stock, seated } = checkpoint;
  if (typeof dry !== 'boolean' || (route !== 'span' && route !== 'bank')) return;
  if (room === 'graft') return { room, dry, route };
  if (room === 'engine' && (stock === 'living' || stock === 'dry') && (seated === 0 || seated === 1 || seated === 2 || seated === 3)) {
    return { room, dry, route, stock, seated };
  }
}

export function advanceOrchardCheckpoint(current: OrchardCheckpoint | undefined, next: OrchardCheckpoint) {
  if (!current) return next;
  if (current.room === 'graft') return next.room === 'engine' ? next : current;
  if (next.room === 'engine' && next.seated > current.seated) return next;
  return current;
}
