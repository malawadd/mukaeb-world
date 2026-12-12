import { describe, expect, it } from 'vitest';
import type { GuildFill, GuildOrder, GuildSnapshot, GuildVolume } from '../guildProtocol';
import { openBook, periodStatistics, recentSales } from './marketData';

const now = 1_900_000_000_000;
const pair = { item: 'copper-ore', coin: 'GLASS' } as const;
const sale: GuildFill = {
  id: 'cart-1', orderId: 'load-1', ...pair, at: now, shopId: 'copper-factor',
  side: 'ask', quantity: 2, price: 3, source: 'world',
};
const row: GuildVolume = {
  ...pair, units15m: 0, units24h: 0, units7d: 0, value15m: 0, value24h: 0, value7d: 0, recent: [sale],
};

describe('market movements desk', () => {
  it('merges the town feed and receipts across goods without duplicating a fill, preserving less busy shops', () => {
    const shop = { ...sale, source: 'market', sellerShopId: 'mine', at: now - 100, id: 'mine' };
    const guild = {
      fills: [{ ...sale, at: now + 20, id: 'future' }, { ...sale, at: now - 8 * 86_400_000, id: 'old' },
        sale, { ...sale, id: 'salt', item: 'salt-crate', coin: 'WIND', at: now - 50 }],
      volume: [row], ownFills: [shop], own: { id: 'mine' },
    } as GuildSnapshot;
    const ids = (filter: Parameters<typeof recentSales>[2]) => recentSales(guild, pair, filter, now).map(s => s.id);
    expect(ids('all')).toEqual(['cart-1', 'salt', 'mine']);
    expect(ids('pair')).toEqual(['cart-1', 'mine']);
    expect(ids('mine')).toEqual(['mine']);
    expect(ids('WIND')).toEqual(['salt']);
  });

  it('keeps price points chronological and uses their actual quantities for the latest range', () => {
    const early = { ...sale, at: now - 3_600_000, price: 4, quantity: 3, id: 'cart-0' };
    const series = periodStatistics({ ...row, recent: [sale, early] }, 'latest');
    expect(series.bars.map(bar => bar?.close)).toEqual([4, 3]);
    expect(series.units).toBe(5);
    expect(series.value).toBe(18);
    expect(row.recent).toEqual([sale]);
    expect(periodStatistics(undefined, 'latest')).toEqual({ units: 0, value: 0, bars: [] });
  });

  it('counts perpetual counter offers and omits expired, held and other-currency units', () => {
    const order: GuildOrder = { ...sale, remaining: 2, available: 2, expiresAt: 0 };
    const result = openBook([order, { ...order, id: 'expired', expiresAt: now }, { ...order, id: 'other', coin: 'WIND' },
      { ...order, id: 'zero', available: 0 }, { ...order, id: 'held', available: 1, price: 1, side: 'bid' },
      { ...order, id: 'best', side: 'bid', price: 2 }], pair, now);
    expect(result.ask).toMatchObject({ quantity: 2, price: 3 });
    expect(result.bid).toMatchObject({ quantity: 3, price: 2 });
  });
});
