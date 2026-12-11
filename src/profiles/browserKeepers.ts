import { useEffect, useState } from 'react';
import { isBossId, type GearId, type BossId } from '../dungeons/catalog';

export type KeeperBook = { defeated: BossId[]; explored: BossId[]; equipped: GearId };
type Event = { type: 'equip'; id: GearId } | { type: 'win'; id: BossId; dungeon: boolean };
const key = 'mukaeb-world:keepers:v1';
const warning = 'Storage unavailable. This collection lasts until you reload.';
const empty = (): KeeperBook => ({ defeated: [], explored: [], equipped: 'bare' });
let memory: KeeperBook | undefined;

export function parseKeepers(value: unknown): KeeperBook {
  if (!value || typeof value !== 'object' || !('defeated' in value) || !Array.isArray(value.defeated)) return empty();
  const defeated = [...new Set(value.defeated.filter(isBossId))];
  const explored = 'explored' in value && Array.isArray(value.explored)
    ? [...new Set(value.explored.filter((id): id is BossId => defeated.includes(id)))] : [];
  const equipped = 'equipped' in value && isBossId(value.equipped) && defeated.includes(value.equipped) ? value.equipped : 'bare';
  return { defeated, explored, equipped };
}

export function updateKeepers(book: KeeperBook, event: Event): KeeperBook {
  const { id } = event;
  if (event.type === 'equip') {
    return id === 'bare' || book.defeated.includes(id) ? { ...book, equipped: id } : book;
  }
  if (!isBossId(id)) return book;
  const owned = book.defeated.includes(id);
  return {
    defeated: owned ? book.defeated : [...book.defeated, id],
    explored: !event.dungeon || book.explored.includes(id) ? book.explored : [...book.explored, id],
    equipped: owned ? book.equipped : id,
  };
}

// The independent expedition collection is local to this browser, including guest runs.
function readBook() {
  if (memory) return memory;
  let raw;
  try { raw = localStorage.getItem(key); }
  catch { return memory = empty(); }
  try { return parseKeepers(JSON.parse(raw ?? 'null')); }
  catch { return empty(); }
}

export function equippedGear() {
  return readBook().equipped;
}

export function useBrowserKeepers() {
  const [book, setBook] = useState(readBook);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === key || !event.key) setBook(readBook());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  function commit(event: Event) {
    const next = updateKeepers(readBook(), event);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      memory = undefined;
    } catch { memory = next; }
    setBook(next);
  }
  return {
    ...book, warning: memory ? warning : undefined,
    equip: (id: GearId) => commit({ type: 'equip', id }),
    win: (id: BossId, dungeon: boolean) => commit({ type: 'win', id, dungeon }),
  };
}

export type KeeperProfile = ReturnType<typeof useBrowserKeepers>;
