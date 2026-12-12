import { describe, expect, it } from 'vitest';
import type { GuildFill } from '../../src/market/guildProtocol';
import { newBook, player, unit } from './book';
import { day, guildJournal } from './guild-book';
import { confirmGuildFill, reserveGuildFill } from './guild-fills';
import { readGuild } from './guild-read';
import { tradingVolume } from './guild-tape';

describe('Exchange movement board', () => {
  it('separates reservations, two-sided markets and settled units for a staffed specialist', () => {
    const book = newBook();
    const now = Date.now();
    const buyer = 'fixture:private-session';
    const guild = guildJournal(book, 'fixture', now);
    const id = 'copper-factor';
    const lot = `opening-lot-${id}`;
    const metal = guild.shops[id];
    player(book, buyer, 'fixture').coins.GLASS = 20 * unit;
    reserveGuildFill(book, 'fixture', buyer, { id: 'customer-sale', orderId: lot, quantity: 3 }, now);
    const held = readGuild(book, 'fixture', buyer, now);
    expect(held.orders.find(({ id }) => id === lot)).toMatchObject({ remaining: 16, available: 13 });
    expect(held.fills).toHaveLength(0);
    confirmGuildFill(book, 'fixture', buyer, 'customer-sale', undefined, now);
    confirmGuildFill(book, 'fixture', buyer, 'customer-sale', undefined, now);
    reserveGuildFill(book, 'fixture', buyer, { id: 'customer-delivery', orderId: `freight-call-${id}`, quantity: 1 }, now + 10);
    confirmGuildFill(book, 'fixture', buyer, 'customer-delivery', undefined, now + 10);
    const result = readGuild(book, 'fixture', buyer, now + 20);
    expect(result.fills).toHaveLength(2);
    expect(result.fills[0]).toMatchObject({ buyerName: metal.name, sellerName: result.fills[1].buyerName });
    expect(result.fills[1].sellerName).toBe(metal.name);
    expect(result.fills[1].buyerName).toMatch(/^Caravanner [\dA-F]{5}$/);
    expect(result.inventory['copper-ore']).toBe(2);
    expect(metal.stock['copper-ore']).toBe(14);
    expect(result.volume.find((row) => row.item === 'copper-ore' && row.coin === 'GLASS')).toMatchObject({ units24h: 4, value24h: 11 });
    expect(readGuild(newBook(), 'testnet', buyer).orders.some((order) => order.shopId === id)).toBe(false);
  });

  it('aggregates the full ledger across the window even after hundreds of fills', () => {
    const now = 12 * day;
    const base: GuildFill = { id: 'x', orderId: 'lot', shopId: 'copper-factor', side: 'ask', item: 'copper-ore',
      coin: 'GLASS', price: 3, quantity: 1, at: now };
    const fills = Array.from({ length: 130 }, (_, i) => ({ ...base, id: String(i), at: now - i * 60_000 }));
    const rows = tradingVolume([...fills, { ...base, quantity: 10, at: now - day - 1 },
      { ...base, coin: 'WIND', quantity: 4 }, { ...base, at: now + 1 }, { ...base, at: now - 7 * day - 1 }], now);
    const row = rows.find((r) => r.item === base.item && r.coin === base.coin)!;
    expect(row).toMatchObject({ units24h: 130, units7d: 140, value7d: 420 });
    expect(row.hours?.reduce((a, b) => a + b, 0)).toBe(130);
    expect(row.days?.reduce((a, b) => a + b, 0)).toBe(140);
    expect(rows.find((r) => r.item === base.item && r.coin === 'WIND')?.units24h).toBe(4);
  });
});
