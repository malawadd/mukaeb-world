import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { player, unit } from './book';
import { clerkPollMs, GuildGoalRunner } from './guild-goal-runner';
import { controlGuildGoal, proposeGuildGoal } from './guild-goals';
import { readGuild } from './guild-read';
import { executeGuildAction } from './guild-runtime';
import { MarketStore } from './store';
import { advanceWorld } from './world-economy';
import { inputs, interval } from './world-routes';

it.each([0, 11, 20, 30])('a paid clerk earns a margin from live district prices starting at tick %i', async warmup => {
  const store = new MarketStore(':memory:', 'district-profit');
  const mode = 'fixture';
  const owner = 'fixture:shopkeeper';
  const start = Date.now();
  let now = start;
  const snapshot = () => store.read(mode, (book) => readGuild(book, mode, owner, now));
  try {
    const caps = store.change(mode, (book) => {
      for (let tick = warmup; tick >= 0; tick--) advanceWorld(book, now - tick * interval);
      const purse = player(book, owner, mode).coins;
      purse.GLASS = 20 * unit;
      const marks = purse.WIND;
      executeGuildAction(book, mode, owner, { type: 'license', id: randomUUID(), name: 'Cedar Lane', pitch: 1 }, now);
      executeGuildAction(book, mode, owner, { type: 'fund', id: randomUUID(), coin: 'GLASS', amount: 10 }, now);
      const { orders } = readGuild(book, mode, owner, now);
      const purchaseScope = inputs.map((item) => {
        const asks = orders.filter(o => o.item === item && o.side === 'ask' && o.coin === 'GLASS' && o.available > 0);
        return { item, coin: 'GLASS' as const, maxUnitPrice: Math.min(...asks.map(o => o.price)) };
      });
      executeGuildAction(book, mode, owner, { type: 'mandate', id: randomUUID(),
        mandate: { budget: { GLASS: 10, WIND: 0 }, rules: [], purchaseScope, paused: false } }, now);
      executeGuildAction(book, mode, owner, { type: 'hire-clerk', id: randomUUID(), period: 1 }, now);
      expect(purse.WIND).toBe(marks - unit);
      return purchaseScope;
    });
    const id = randomUUID();
    const review = await proposeGuildGoal(store, mode, owner,
      { type: 'propose-goal', message: 'Maximize profit', id }, undefined, () => now);
    expect(review.guildGoal).toMatchObject({ kind: 'strategy', strategy: 'profit', status: 'draft' });
    store.change(mode, book => controlGuildGoal(book, mode, owner, { type: 'start-goal', id }, now));
    const runner = new GuildGoalRunner(store, { enabled: () => false, sync: vi.fn(), execute: vi.fn() }, () => now);
    const shop = snapshot().own!;
    expect(shop.funded.GLASS).toBe(10);
    for (; now <= start + 300_000; now += clerkPollMs) {
      store.change(mode, book => advanceWorld(book, now));
      await runner.tick();
      const view = snapshot();
      if (view.ownFills?.some(fill => fill.sellerShopId === shop.id) && view.own!.funded.GLASS > 10) break;
    }
    const { own, ownFills } = snapshot();
    const trades = ownFills ?? [];
    const diagnosis = JSON.stringify({ caps, elapsed: now - start, log: own?.clerkGoal?.log, trades });
    const sale = trades.find(fill => fill.sellerShopId === shop.id);
    const buy = trades.find(fill => fill.buyerShopId === shop.id && fill.item === sale?.item);
    expect(sale, diagnosis).toBeDefined();
    expect(buy, diagnosis).toBeDefined();
    expect(buy!.coin).toBe('GLASS');
    expect(sale!.coin).toBe('GLASS');
    expect(buy!.at).toBeLessThan(sale!.at);
    expect(buy!.sellerShopId).not.toBe(sale!.buyerShopId);
    expect(buy!.price).toBeLessThanOrEqual(caps.find(entry => entry.item === buy!.item)!.maxUnitPrice);
    expect(buy!.price * buy!.quantity).toBeLessThanOrEqual(10);
    expect(sale!.price).toBeGreaterThan(buy!.price);
    expect(sale!.quantity).toBeLessThanOrEqual(buy!.quantity);
    const balance = trades.reduce((total, fill) =>
      total + (fill.sellerShopId === shop.id ? 1 : -1) * fill.price * fill.quantity, 10);
    expect(own!.funded.GLASS).toBe(balance);
    expect(own!.funded.GLASS, diagnosis).toBeGreaterThan(10);
    expect(store.read(mode, book => book.guild?.caravan)).toBeUndefined();
    expect(store.read('testnet', book => book.guild)).toBeUndefined();
  } finally { store.close(); }
});
