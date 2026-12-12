import { describe, expect, it } from 'vitest';
import type { GuildFill } from '../../src/market/guildProtocol';
import { newBook } from './book';
import { day, guildJournal, newShop } from './guild-book';
import { readGuild } from './guild-read';
import { tradingVolume } from './guild-tape';
import { recordWorldFill, worldDemand, worldRecent, type WorldHistory } from './world-history';
import { advanceWorld } from './world-economy';
import { createEconomy, goods, interval, lanes } from './world-routes';
import { marketDefinition } from '../../src/market/protocol';

const now = 12 * day + 1_234_567;
const coin = 'GLASS', item = 'glass-sand';
const worldSale = (id: string, at: number, price = 3, quantity = 2): GuildFill => ({
  id, at, price, quantity, coin, item, orderId: id, shopId: 'glass-cutter', side: 'bid',
  buyerShopId: 'glass-cutter', buyerName: 'Safa’s Glassworks', sellerName: 'Outpost miners', source: 'world',
});

describe('world trade journal', () => {
  it('records simultaneous deliveries once per ID, with real price gaps and transparent totals', () => {
    const book = newBook(), guild = guildJournal(book, 'fixture', now);
    const first = worldSale('first', now - 70_000, 3, 2);
    recordWorldFill(guild, first);
    recordWorldFill(guild, worldSale('second', now, 5, 1));
    recordWorldFill(guild, worldSale('third', now, 2, 3));
    recordWorldFill(guild, worldSale('third', now, 8, 10));
    recordWorldFill(guild, first);
    expect(guild.fills).toEqual({});
    const result = readGuild(book, 'fixture', 'visitor', now);
    expect(result.fills.map((fill) => fill.id)).toEqual(['third', 'second', 'first']);
    expect(result.fills[0]).toMatchObject({ source: 'world', buyerName: 'Safa’s Glassworks',
      sellerName: 'Outpost miners', buyerShopId: 'glass-cutter' });
    const row = result.volume.find((entry) => entry.item === item && entry.coin === coin)!;
    expect(row).toMatchObject({ lastPrice: 2, previousPrice: 5, units15m: 6, value15m: 17, units24h: 6, units7d: 6 });
    expect(row.candles!['15m']).toHaveLength(30);
    expect(row.candles!['15m'].at(-2)).toBeNull();
    expect(row.candles!['15m'].at(-1)).toEqual({
      at: now - 30_000, open: 5, high: 5, low: 2, close: 2, units: 4, value: 11, trades: 2,
    });
    expect(row.candles!['24h'].at(-1)).toMatchObject({ open: 3, high: 5, low: 2, close: 2, trades: 3 });
    expect(result.volume.find((entry) => entry.item === item && entry.coin === 'WIND')!.units15m).toBe(0);
  });

  it('keeps exact rolling time boundaries after a restart with mixed district and regular trades', () => {
    const book = newBook(), guild = guildJournal(book, 'fixture', now);
    const full: GuildFill[] = [];
    const ages = [7 * day + 1, 7 * day, day + 1, day, 900_001, 900_000, 1, 0,
      ...Array.from({ length: 490 }, (_, i) => i * 987_601)].sort((a, b) => b - a);
    for (const [i, age] of ages.entries()) {
      const sale = worldSale('sale-' + i, now - age, i % 8 + 1, i % 4 + 1);
      full.unshift(sale);
      if (i % 9 === 0) guild.fills[sale.id] = { ...sale, source: 'market' };
      else recordWorldFill(guild, sale);
    }
    const result = readGuild(JSON.parse(JSON.stringify(book)), 'fixture', 'visitor', now);
    const row = result.volume.find((entry) => entry.item === item && entry.coin === coin)!;
    const expected = tradingVolume(full, now).find((entry) => entry.item === item && entry.coin === coin)!;
    expect(row.candles).toEqual(expected.candles);
    expect(row.units24h).toBe(full.filter((fill) => fill.at >= now - day).reduce((n, fill) => n + fill.quantity, 0));
    expect(row.units7d).toBe(expected.units7d);
    expect(row.recent?.map((fill) => fill.id)).toEqual(full.slice(0, 20).map((sale) => sale.id));
    expect(result.fills).toHaveLength(100);
    const regular = Object.values(guild.fills).filter((f) => f.at >= now - day).reduce((n, f) => n + f.quantity, 0);
    expect(worldDemand(guild.worldHistory!, item, coin, now) + regular).toBe(row.units24h);
  });

  it('keeps owner receipts, freight aliases and slow pairs visible after a busy interval', () => {
    const book = newBook(), guild = guildJournal(book, 'fixture', now);
    const owner = 'player:private-session';
    guild.shops.player = newShop({ id: 'player', owner, name: 'Purple Caravan', pitch: 2, agent: 'Tari',
      slug: 'purple-caravan', location: 'Guild Court', status: 'active' });
    guild.fills.sale = { ...worldSale('sale', now - 160_000), side: 'ask', shopId: 'player',
      buyerShopId: undefined, buyerName: 'Amber Cistern crews', sellerName: undefined, sellerShopId: 'player' };
    book.operations.cargo = { owner, settlement: { id: 'cargo', kind: 'freight', message: 'Received', status: 'confirmed' } };
    guild.fills.cargo = { id: 'cargo', shopId: 'windscar', buyerShopId: 'windscar', orderId: 'windscar-freight',
      at: now - 150_000, item: 'salt-crate', price: 3, quantity: 1, coin: 'WIND', side: 'bid' };
    for (let i = 0; i < 140; i++) recordWorldFill(guild, worldSale(String(i), now - (140 - i) * 1_000));
    const result = readGuild(book, 'fixture', owner, now);
    expect(result.fills).toHaveLength(100);
    expect(result.fills.find((fill) => fill.id === 'sale')).toBeUndefined();
    expect(result.ownFills).toMatchObject([{ buyerName: 'Amber Cistern crews', sellerName: 'Purple Caravan',
      sellerShopId: 'player', source: 'world' }]);
    const salt = result.volume.find((row) => row.item === 'salt-crate' && row.coin === 'WIND')!;
    expect(salt.recent?.[0]).toMatchObject({ buyerName: 'Windscar Provisioner', buyerShopId: 'windscar' });
    expect(salt.recent?.[0].sellerName).toMatch(/^Caravanner [\dA-F]{5}$/);
    expect(JSON.stringify(result)).not.toContain(owner);
  });

  it('uses the active counter price and never reports simulated trade volume on Sepolia', () => {
    const book = newBook(), guild = guildJournal(book, 'fixture', now);
    book.world = createEconomy(now);
    book.world.routes['salt-crate'].price = 6;
    recordWorldFill(guild, worldSale('1', now));
    guild.fills.world = { ...worldSale('world', now), receipt: { reference: '0x' + '1'.repeat(64), url: '' } };
    const snapshot = readGuild(book, 'fixture', 'shopper', now);
    expect(snapshot.orders.find((entry) => entry.id === 'counter-windscar')?.price).toBe(6);
    const sepolia = readGuild(book, 'testnet', 'wallet', now);
    expect(sepolia.world).toBeUndefined();
    expect(sepolia.fills).toEqual([]);
    expect(sepolia.orders.find((entry) => entry.id === 'counter-windscar')?.price).toBe(marketDefinition.goods['salt-crate'].price);
    expect(sepolia.volume.every((row) => row.units7d === 0)).toBe(true);
  });

  it('merges an older shop ledger with autonomous price changes and stays stable across read-only observers', () => {
    const book = newBook(), guild = guildJournal(book, 'fixture', now);
    guild.fills.old = { ...worldSale('old', now - 10_000), coin: 'WIND', price: 7, source: 'market' };
    expect(readGuild(book, 'fixture', 'passerby', now).world).toBeUndefined();
    const trades: GuildFill[] = [];
    for (let i = 0; i < 120; i++) {
      const at = now + interval * i;
      advanceWorld(book, at);
      trades.unshift(...guild.worldHistory!.recent.filter((fill) => fill.at === at));
    }
    const clock = now + interval * 119;
    const first = readGuild(book, 'fixture', 'passerby', clock);
    const replay = readGuild(JSON.parse(JSON.stringify(book)), 'fixture', 'neighbor', clock);
    expect(first.fills).toHaveLength(100);
    expect(first.fills).toEqual(replay.fills);
    expect(first.volume).toEqual(replay.volume);
    expect(first.world).toEqual(replay.world);
    expect(first.volume.find((row) => row.item === item && row.coin === 'WIND')?.recent).toMatchObject([{ id: 'old' }]);
    expect(new Set(trades.map((sale) => sale.id)).size).toBe(trades.length);
    expect(trades.length).toBeGreaterThan(100);
    const expected = tradingVolume(trades, clock);
    for (const good of goods) {
      const coin = lanes[good].coin;
      const row = first.volume.find((v) => v.item === good && v.coin === coin)!;
      const observed = expected.find((v) => v.item === good && v.coin === coin)!;
      expect(row.candles).toEqual(observed.candles);
      expect(row.units15m).toBeGreaterThan(0);
      expect(row.units15m).toBeLessThan(row.units24h);
      expect(new Set(row.candles!['15m'].flatMap((b) => b ? [b.close] : [])).size).toBeGreaterThan(1);
      expect(row.lastPrice).toBe(observed.lastPrice);
    }
  });

  it('caps stored named trades while retaining compact hourly totals over a week', () => {
    const guild = guildJournal(newBook(), 'fixture', now);
    for (let i = 0; i <= 8 * 24 * 60; i++) {
      recordWorldFill(guild, worldSale(String(i), now - 8 * day + i * 60_000));
    }
    const persisted = JSON.stringify(guild.worldHistory);
    const history: WorldHistory = JSON.parse(persisted);
    expect(persisted.length).toBeLessThan(150_000);
    expect(worldRecent(history)).toHaveLength(100);
    expect(history.series['glass-sand:GLASS'].hours.length).toBeLessThanOrEqual(169);
    expect(worldDemand(history, item, coin, now)).toBe(2 * (24 * 60 + 1));
    const volume = tradingVolume(worldRecent(history), now, undefined, history);
    expect(volume.find((row) => row.item === item && row.coin === coin)?.units7d).toBe(2 * (7 * 24 * 60 + 1));
  });
});
