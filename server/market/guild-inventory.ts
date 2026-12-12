import type { GuildItem } from '../../src/market/guildProtocol';
import { MarketError, player, playerView, type MarketBook } from './book';
import type { MarketMode } from '../../src/market/protocol';
import type { GuildJournal } from './guild-book';

export type GuildStock = Partial<Record<GuildItem, number>>;

const legacyItem = (item: GuildItem) => item === 'storm-filter' || item === 'salt-crate';

export function inventory(book: MarketBook, guild: GuildJournal, owner: string, mode: MarketMode): GuildStock {
  const legacy = playerView(book, owner, mode).bag;
  return { ...guild.bags[owner], ...legacy };
}

export function moveInventory(book: MarketBook, guild: GuildJournal, owner: string, mode: MarketMode,
  item: GuildItem, quantity: number) {
  const bag = legacyItem(item) ? player(book, owner, mode).bag : guild.bags[owner] ??= {};
  moveStock(bag, item, quantity);
}

export function moveStock(stock: GuildStock, item: GuildItem, quantity: number) {
  const next = (stock[item] ?? 0) + quantity;
  if (!Number.isSafeInteger(next) || next < 0) throw new MarketError('There are not enough units of that good.');
  stock[item] = next;
}

export function grantInventory(book: MarketBook, guild: GuildJournal, owner: string, mode: MarketMode,
  eventId: string, goods: GuildStock) {
  const key = `inventory:${eventId}`;
  const source = JSON.stringify({ owner, goods: Object.entries(goods).sort(([a], [b]) => a.localeCompare(b)) });
  if (Object.hasOwn(guild.sources, key)) {
    if (guild.sources[key] !== source) throw new MarketError('That inventory event belongs to another grant.');
    return false;
  }
  for (const [item, quantity] of Object.entries(goods) as [GuildItem, number][]) {
    if (!Number.isSafeInteger(quantity) || quantity <= 0) throw new MarketError('Invalid inventory grant quantity.');
    moveInventory(book, guild, owner, mode, item, quantity);
  }
  guild.sources[key] = source;
  return true;
}
