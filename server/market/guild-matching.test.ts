import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OperationStore } from '../integrations/store';
import { MarketError, offerSale, unit } from './book';
import { day, guildJournal, newShop } from './guild-book';
import { confirmGuildFill, releaseGuildFill, reserveGuildFill } from './guild-fills';
import { controlGuildGoal, proposeGuildGoal } from './guild-goals';
import { runLiveGuildGoal } from './guild-goal-live';
import { GuildGoalRunner } from './guild-goal-runner';
import { matchGuildOrders } from './guild-matching';
import { postGuildOrder, reservedFunds } from './guild-orders';
import { recordShift } from './guild-payroll';
import { readGuild } from './guild-read';
import { GuildService } from './guild-service';
import { MarketStore } from './store';

const now = 1_800_000_000_000;
const mode = 'fixture';
const receipt = { reference: `0x${'b'.repeat(64)}`, url: 'https://sepolia.example/tx/' };
const buyer = 'fixture:buyer';
const seller = 'fixture:seller';
const bid = { type: 'bid', id: 'wanted', item: 'copper-ore', price: 3, quantity: 4, coin: 'GLASS', manual: true } as const;
const ask = { ...bid, type: 'list', id: 'supply' } as const;
const noChain = { enabled: () => false, sync: vi.fn(), execute: vi.fn() };
let store: MarketStore;

function open(live = false) {
  store = new MarketStore(':memory:', 'matching');
  store.change(live ? 'testnet' : mode, (book) => {
    const guild = guildJournal(book, live ? 'testnet' : mode, now);
    for (const [index, owner] of [buyer, seller].entries()) {
      const shop = guild.shops[owner] = newShop({ id: owner, name: index ? 'Mine' : 'Workshop', owner, status: 'active',
        slug: `shop-${index}`, location: 'Court', agent: 'Clerk', pitch: index + 1 });
      shop.funds = { WIND: 40 * unit, GLASS: 30 * unit };
      shop.mandateApproved = true;
      shop.mandate = { paused: false, rules: [], budget: { WIND: 20, GLASS: 20 }, purchaseScope: [
        { item: 'copper-ore', coin: 'GLASS', maxUnitPrice: 4 }, { item: 'salt-crate', coin: 'WIND', maxUnitPrice: 5 },
      ] };
      recordShift(shop, { type: 'hire-clerk', period: 1, id: randomUUID() }, now);
      if (live) {
        shop.vault = index ? '0x1111111111111111111111111111111111111111' : '0x2222222222222222222222222222222222222222';
        shop.signer = '0x3333333333333333333333333333333333333333';
      }
    }
    guild.shops[seller].stock['copper-ore'] = 5;
  });
}

function view() {
  return store.read(mode, (book) => readGuild(book, mode, buyer, now));
}

afterEach(() => store.close());

describe('automatic Guild matching', () => {
  it('crosses a manual order immediately at its funded price, cheapest lot first, with no additional clerk hire', async () => {
    open();
    const journal = new OperationStore(':memory:');
    try {
      const service = new GuildService(store, journal, { testnet: false, origin: 'http://localhost' });
      store.change(mode, (book) => {
        delete book.guild!.shops[buyer].payroll;
        postGuildOrder(book, mode, seller, { ...ask, price: 2, quantity: 1 }, Date.now());
      });
      const response = await service.command(mode, buyer, bid);
      expect(response.message).toContain('Bought 4 of 4');
      await service.command(mode, buyer, bid);
      const guild = store.read(mode, (book) => book.guild!);
      expect(Object.values(guild.fills)).toMatchObject([
        { matchedAskId: ask.id, orderId: bid.id, quantity: 1, price: 3 },
        { matchedAskId: 'opening-lot-copper-factor', orderId: bid.id, quantity: 3, price: 3 },
      ]);
      expect(guild.shops[buyer].stock['copper-ore']).toBe(4);
      expect(guild.shops[buyer].funds.GLASS).toBe(18 * unit);
    } finally { journal.close(); }
  });

  it('executes an approved goal against a posted specialist lot on the first tick, once', async () => {
    open();
    const id = randomUUID();
    const draft = await proposeGuildGoal(store, mode, buyer,
      { type: 'propose-goal', id, message: 'Keep 4 copper ore in stock at up to 3 GLASS' }, undefined, () => now);
    expect(draft.guildGoal?.status).toBe('draft');
    const tick = () => new GuildGoalRunner(store, noChain, () => now).tick();
    await tick();
    expect(view().fills).toHaveLength(0);
    store.change(mode, (book) => controlGuildGoal(book, mode, buyer, { type: 'start-goal', id }, now));
    await Promise.all([tick(), tick()]);
    const { own, fills, orders } = view();
    expect(own).toMatchObject({ stock: { 'copper-ore': 4 }, funded: { GLASS: 18 }, reserved: { GLASS: 0 },
      authority: { remaining: { GLASS: 8 } }, clerkGoal: { status: 'complete', progress: 4,
        log: expect.arrayContaining([expect.objectContaining({ kind: 'bought', text: expect.stringContaining('Tamar') })]) } });
    expect(fills).toMatchObject([{ quantity: 4, price: 3, buyerName: 'Workshop', sellerName: 'Tamar’s Weighhouse',
      buyerShopId: buyer, sellerShopId: 'copper-factor' }]);
    expect(orders.find((entry) => entry.id === 'opening-lot-copper-factor')?.available).toBe(12);
  });

  it('matches a later seller, protects other shoppers’ holds and leaves the unfilled bid funded', async () => {
    open();
    store.change(mode, (book) => {
      book.guild!.orders['opening-lot-copper-factor'].closed = true;
      postGuildOrder(book, mode, buyer, bid, now);
    });
    await matchGuildOrders(store, mode, now);
    expect(view().fills).toHaveLength(0);
    store.change(mode, (book) => {
      postGuildOrder(book, mode, seller, { ...ask, quantity: 3 }, now);
      reserveGuildFill(book, mode, 'other', { id: 'pending', orderId: ask.id, quantity: 1 }, now);
    });
    await matchGuildOrders(store, mode, now);
    expect(view().fills).toMatchObject([{ quantity: 2, price: 3, matchedAskId: ask.id, sellerName: 'Mine' }]);
    expect(view().own?.reserved.GLASS).toBe(6);
    expect(view().orders.find((entry) => entry.id === ask.id)).toMatchObject({ remaining: 1, available: 0 });
    expect(store.read(mode, (book) => book.guild!.shops[seller])).toMatchObject({
      stock: { 'copper-ore': 3 }, funds: { GLASS: 36 * unit },
    });
  });

  it('uses the provisioner’s stock, excluding wallet reservations, without creating duplicate sales', async () => {
    open();
    store.change(mode, (book) => {
      book.stock['salt-crate'] = 3;
      offerSale(book, 'another-visitor', 'windscar', 'guild:windscar', now);
      postGuildOrder(book, mode, buyer, { ...bid, coin: 'WIND', price: 4, item: 'salt-crate' }, now);
    });
    await matchGuildOrders(store, mode, now);
    await matchGuildOrders(store, mode, now);
    expect(view().fills).toMatchObject([{ quantity: 2, price: 4, sellerName: 'Windscar Provisioner' }]);
    expect(view().own?.stock['salt-crate']).toBe(2);
    expect(store.read(mode, (book) => book.stock['salt-crate'])).toBe(1);
  });

  it('rejects self trades, mismatched coin, expensive asks, expired quotes and paused vaults', async () => {
    open();
    store.change(mode, (book) => {
      book.guild!.orders['opening-lot-copper-factor'].closed = true;
      book.guild!.shops[buyer].stock['copper-ore'] = 1;
      postGuildOrder(book, mode, buyer, { ...ask, id: 'self', quantity: 1 }, now);
      postGuildOrder(book, mode, buyer, bid, now);
      postGuildOrder(book, mode, seller, { ...ask, id: 'wrong', coin: 'WIND', quantity: 1 }, now);
      postGuildOrder(book, mode, seller, { ...ask, id: 'high', price: 5, quantity: 1 }, now);
      postGuildOrder(book, mode, seller, { ...ask, quantity: 1 }, now, now + 1);
      book.guild!.shops[buyer].mandate.paused = true;
    });
    await matchGuildOrders(store, mode, now);
    store.change(mode, (book) => { book.guild!.shops[buyer].mandate.paused = false; });
    await matchGuildOrders(store, mode, now + 1);
    expect(view().fills).toHaveLength(0);
  });

  it('recovers the same issued Sepolia pair, requiring confirmed funding and payment before awarding units', async () => {
    open(true);
    store.change('testnet', (book) => {
      postGuildOrder(book, 'testnet', buyer, bid, now);
      postGuildOrder(book, 'testnet', seller, ask, now);
    });
    const settle = vi.fn(async (owner: string, id: string) => {
      expect(owner).toBe(seller);
      if (settle.mock.calls.length === 1) throw new Error('simulated timeout');
      store.change('testnet', (book) => {
        confirmGuildFill(book, 'testnet', owner, id, receipt, now + 31_000);
        confirmGuildFill(book, 'testnet', owner, id, receipt, now + 31_000);
      });
      return { id, kind: 'guild' as const, status: 'confirmed' as const, message: 'Verified.' };
    });
    await matchGuildOrders(store, 'testnet', now, settle);
    expect(settle).not.toHaveBeenCalled();
    store.change('testnet', (book) => {
      Object.assign(book.guild!.orders[bid.id], { pending: false, fundedBlock: '123' });
    });
    await expect(matchGuildOrders(store, 'testnet', now, settle)).rejects.toThrow('simulated timeout');
    expect(() => store.change('testnet', (book) => reserveGuildFill(book, 'testnet', seller,
      { id: settle.mock.calls[0][1], orderId: bid.id, quantity: 1 }, now))).toThrow(/already assigned/);
    await matchGuildOrders(store, 'testnet', now + 5_000, settle);
    expect(settle).toHaveBeenCalledTimes(1);
    expect(store.read('testnet', (book) => book.guild!.shops[buyer].stock)).toEqual({});
    await matchGuildOrders(store, 'testnet', now + 31_000, settle);
    expect(settle.mock.calls[1][1]).toBe(settle.mock.calls[0][1]);
    const guild = store.read('testnet', (book) => book.guild!);
    expect(guild.shops[seller].stock['copper-ore']).toBe(1);
    expect(guild.shops[buyer].stock['copper-ore']).toBe(4);
    expect(Object.values(guild.fills)).toMatchObject([{ receipt, quantity: 4 }]);
  });

  it('returns a definite preflight refusal instead of waiting on a transaction that was never submitted', async () => {
    open(true);
    const journal = new OperationStore(':memory:');
    try {
      store.change('testnet', (book) => {
        const guild = book.guild!;
        guild.shops[buyer].clerkGoalId = 'goal';
        guild.clerkGoals = { goal: {
          owner: buyer, shopId: buyer, message: '', source: 'authored', draftUntil: now, attempts: 1,
          listings: [], deliveries: [], pending: { action: bid, text: 'Waiting' },
          goal: { kind: 'stock', item: bid.item, coin: bid.coin, limit: bid.price, quantity: bid.quantity, id: 'goal',
            status: 'running', summary: 'Stock copper', expiresAt: now + day, progress: 0, log: [] },
        } };
      });
      const execute = vi.fn(async () => { throw new MarketError('Approve a higher ceiling.'); });
      const settlement = await runLiveGuildGoal(store, journal, buyer, bid, execute, () => now);
      expect(settlement).toMatchObject({ status: 'failed', message: 'Approve a higher ceiling.' });
      await runLiveGuildGoal(store, journal, buyer, bid, execute, () => now);
      expect(execute).toHaveBeenCalledTimes(1);
    } finally { journal.close(); }
  });

  it('restores an unpaid lot on a reverted operator fill and avoids repeating the failed trade', async () => {
    open(true);
    store.change('testnet', (book) => {
      const order = postGuildOrder(book, 'testnet', buyer, bid, now);
      Object.assign(order, { pending: false, fundedBlock: '123' });
      postGuildOrder(book, 'testnet', seller, ask, now);
    });
    const revert = vi.fn(async (owner: string, id: string) => {
      store.change('testnet', (book) => releaseGuildFill(book, owner, id, now, true));
      return { id, kind: 'guild' as const, status: 'failed' as const, message: 'Reverted.' };
    });
    await matchGuildOrders(store, 'testnet', now, revert);
    await matchGuildOrders(store, 'testnet', now + day / 2, revert);
    expect(revert).toHaveBeenCalledTimes(1);
    const guild = store.read('testnet', (book) => book.guild!);
    expect(guild.orders[ask.id].remaining).toBe(4);
    expect(guild.shops[seller].stock['copper-ore']).toBe(5);
    expect(reservedFunds(guild, buyer, 'testnet', now).GLASS).toBe(12 * unit);
    expect(guild.fills).toEqual({});
  });
});
