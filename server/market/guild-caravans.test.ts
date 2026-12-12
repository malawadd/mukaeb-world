import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { unit } from './book';
import { guildJournal, newShop } from './guild-book';
import { caravanInterval, dispatchPracticeCaravan } from './guild-caravans';
import { reserveGuildFill } from './guild-fills';
import { GuildGoalRunner, clerkWorkMs } from './guild-goal-runner';
import { controlGuildGoal, proposeGuildGoal } from './guild-goals';
import { recordShift } from './guild-payroll';
import { readGuild } from './guild-read';
import { MarketStore } from './store';

const owner = 'fixture:merchant';
const mode = 'fixture';
const start = 1_800_000_000_000;
const item = 'copper-ore';
const source = 'opening-lot-copper-factor';
let store: MarketStore;

async function prepare() {
  store = new MarketStore(':memory:', 'wholesale');
  store.change(mode, (book) => {
    const guild = guildJournal(book, mode, start);
    const shop = guild.shops.merchant = newShop({ id: 'merchant', owner, name: 'Wayfarer', agent: 'Shop clerk',
      status: 'active', slug: 'wayfarer', pitch: 1, location: 'Court' });
    recordShift(shop, { type: 'hire-clerk', period: 1, id: randomUUID() }, start);
    shop.funds.GLASS = 10 * unit;
    shop.mandateApproved = true;
    shop.mandate = { budget: { GLASS: 6, WIND: 0 }, paused: false, rules: [],
      purchaseScope: [{ item, coin: 'GLASS', maxUnitPrice: 3 }] };
  });
  const id = randomUUID();
  await proposeGuildGoal(store, mode, owner, { type: 'propose-goal', message: 'Maximize profit', id }, undefined, () => start);
  store.change(mode, (book) => controlGuildGoal(book, mode, owner, { type: 'start-goal', id }, start));
  return id;
}

function board() { return store.read(mode, (book) => book.guild!); }

afterEach(() => store.close());

describe('Practice wholesale caravans', () => {
  it('runs both legs of an approved profit shift using finite inventory and two distinct other shops', async () => {
    await prepare();
    let now = start;
    const runner = new GuildGoalRunner(store, { enabled: () => false, sync: vi.fn(), execute: vi.fn() }, () => now);
    const stop = runner.start();
    try {
      await vi.waitFor(() => expect(board().shops.merchant.stock[item]).toBe(2));
      expect(board().shops.merchant.funds.GLASS).toBe(8 * unit);
      expect(board().shops['copper-factor'].stock[item]).toBe(14);
      expect(board().shops['copper-factor'].funds.GLASS).toBe(14 * unit);
      now += clerkWorkMs;
      await runner.tick();
      const result = store.read(mode, (book) => readGuild(book, mode, owner, now));
      expect(result.fills).toMatchObject([
        { buyerShopId: 'glasswind', sellerShopId: 'merchant', price: 2, quantity: 2 },
        { buyerShopId: 'merchant', sellerShopId: 'copper-factor', price: 1, quantity: 2 },
      ]);
      expect(result.own?.funded.GLASS).toBe(12);
      expect(result.own?.stock[item]).toBe(0);
      expect(result.own?.reserved.GLASS).toBe(0);
      expect(result.own?.clerkGoal?.log.map((log) => log.kind)).toEqual(['started', 'bid', 'bought', 'listing', 'sold']);
      expect(board().shops.glasswind.funds.GLASS).toBe(66 * unit);
      expect(board().shops.glasswind.stock[item]).toBe(2);
      expect(board().orders['glasswind-copper-ore'].remaining).toBe(8);
      expect(store.read('testnet', (book) => book.guild)).toBeUndefined();
    } finally { stop(); }
  });

  it('respects wallet holds, leaves the tape clean and returns a withdrawn discount to its original shelf', async () => {
    await prepare();
    store.change(mode, (book) => reserveGuildFill(book, mode, 'fixture:visitor',
      { id: 'hold', orderId: source, quantity: 15 }, start));
    dispatchPracticeCaravan(store, start);
    dispatchPracticeCaravan(store, start);
    const guild = board();
    expect(guild.caravan?.sourceId).toBe(source);
    const lotId = guild.caravan!.lotId;
    expect(guild.orders[lotId].remaining).toBe(1);
    expect(guild.orders[source].remaining).toBe(15);
    expect(guild.shops['copper-factor'].stock[item]).toBe(16);
    expect(guild.fills).toEqual({});
    dispatchPracticeCaravan(store, start + caravanInterval - 1);
    expect(board().orders[source]).toMatchObject({ quantity: 16, remaining: 16 });
    expect(board().orders[lotId].remaining).toBe(0);
    expect(Object.keys(board().orders).filter((id) => id.startsWith('caravan-'))).toEqual([lotId]);
    dispatchPracticeCaravan(store, start + caravanInterval);
    expect(board().caravan?.openedAt).toBe(start + caravanInterval);
    expect(board().orders[source].remaining).toBe(15);
  });

  it('cannot start a discount for a paused shift, exhausted treasury or expired demand', async () => {
    await prepare();
    store.change(mode, (book) => { book.guild!.shops.merchant.payroll!.paused = true; });
    dispatchPracticeCaravan(store, start);
    expect(board().caravan).toBeUndefined();
    store.change(mode, (book) => {
      book.guild!.shops.merchant.payroll!.paused = false;
      book.guild!.shops.merchant.funds.GLASS = 0;
    });
    dispatchPracticeCaravan(store, start);
    expect(board().caravan).toBeUndefined();
    store.change(mode, (book) => {
      book.guild!.shops.merchant.funds.GLASS = 10 * unit;
      book.guild!.shops.glasswind.funds.GLASS = 0;
    });
    dispatchPracticeCaravan(store, start);
    expect(board().caravan).toBeUndefined();
    store.change(mode, (book) => {
      book.guild!.shops.glasswind.funds.GLASS = 70 * unit;
      book.guild!.orders['glasswind-copper-ore'].expiresAt = start;
    });
    dispatchPracticeCaravan(store, start);
    expect(board().caravan).toBeUndefined();
  });
});
