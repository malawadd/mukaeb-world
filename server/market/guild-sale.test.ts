import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GuildItem, GuildSalePlan, GuildStock } from '../../src/market/guildProtocol';
import type { MarketCoin, MarketMode } from '../../src/market/protocol';
import { player, unit } from './book';
import { approveGuildMandate } from './guild-agent';
import { emptyMandate, guildJournal } from './guild-book';
import { grantInventory } from './guild-inventory';
import { postGuildOrder } from './guild-orders';
import { recordShift } from './guild-payroll';
import { readGuild } from './guild-read';
import { activateRegistration, stageRegistration } from './guild-registration';
import { validGuildCommand } from './guild-requests';
import { executeGuildAction } from './guild-runtime';
import { postGuildSalePlan, proposeGuildSale } from './guild-sale';
import { readGuildSaleIntent } from './guild-sale-intent';
import { MarketStore } from './store';

const owner = 'fixture:seller';
const other = 'fixture:other';
const customer = 'fixture:customer';
const now = Date.UTC(2026, 11, 6);
const receipt = { reference: `0x${'a'.repeat(64)}`,
  url: 'https://sepolia.etherscan.io/tx/0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' };
const vault = '0x0000000000000000000000000000000000000001';
const signer = '0x0000000000000000000000000000000000000002';

describe('clerk market-price sale reviews', () => {
  let store: MarketStore;
  beforeEach(() => {
    store = new MarketStore(':memory:', 'caravan-exchange');
    store.change('fixture', (book) => {
      // Seed just Glasswind’s bids so each test can supply its own competing asks.
      for (const order of Object.values(guildJournal(book, 'fixture', now).orders)) if (order.shopId !== 'glasswind') order.closed = true;
    });
  });
  afterEach(() => store.close());

  function shop(who: string, pitch: number, goods: GuildStock, mode: MarketMode = 'fixture') {
    return store.change(mode, (book) => {
      const id = randomUUID();
      if (mode === 'fixture') player(book, who, mode).coins.GLASS = 20 * unit;
      stageRegistration(book, mode, who, { id, name: `Dune Market ${pitch}`, pitch }, now);
      const seller = activateRegistration(book, mode, who, id, mode === 'testnet' ? { vault, signer, ens: 'market.example.eth',
        clerkEns: 'clerk.market.example.eth', receipts: [receipt] } : undefined);
      recordShift(seller, { type: 'hire-clerk', period: 1, id: randomUUID() }, now);
      const guild = guildJournal(book, mode, now);
      grantInventory(book, guild, who, mode, `freight-${pitch}`, goods);
      for (const [item, quantity] of Object.entries(goods) as [GuildItem, number][]) {
        executeGuildAction(book, mode, who, { type: 'deposit', id: randomUUID(), item, quantity }, now);
      }
      return id;
    });
  }

  function ask(who: string, item: GuildItem, coin: MarketCoin, price: number, quantity: number, at = now) {
    return store.change('fixture', (book) => {
      const existing = readGuild(book, 'fixture', who, at).own!.mandate.rules;
      const rule = { item, side: 'ask', coin, price, quantity } as const;
      const rules = existing.filter((entry) => entry.item !== item || entry.side !== 'ask' || entry.coin !== coin);
      approveGuildMandate(book, 'fixture', who, { type: 'mandate', id: randomUUID(),
        mandate: { ...emptyMandate(), paused: false, rules: [...rules, rule] } });
      return postGuildOrder(book, 'fixture', who, { type: 'list', id: randomUUID(), item, coin, price, quantity }, at);
    });
  }

  const review = (message: string, id: string = randomUUID(), mode: MarketMode = 'fixture', who = owner) =>
    store.change(mode, (book) => proposeGuildSale(book, mode, who, { type: 'propose-sale', id, message }, now));
  const post = (plan: GuildSalePlan, mode: MarketMode = 'fixture', who = owner, at = now + 1_000) =>
    store.change(mode, (book) => postGuildSalePlan(book, mode, who, plan.id, at));

  it('reviews all deposited stock at actual prices with no spending approval, and applies the exact plan once', () => {
    const seller = shop(owner, 1, { 'copper-ore': 6, 'rough-hide': 4 });
    expect(() => store.change('fixture', (book) => postGuildOrder(book, 'fixture', owner, {
      type: 'list', id: randomUUID(), item: 'copper-ore', quantity: 1, price: 2, coin: 'GLASS',
    }, now))).toThrow(/paused/);
    const message = 'Could you sell what’s on my store at market price?';
    const plan = review(message).guildSalePlan!;
    expect(plan.status).toBe('review');
    expect(plan.lines).toMatchObject([
      { item: 'copper-ore', quantity: 6, coin: 'GLASS', unitPrice: 2, basis: { kind: 'funded-bid' } },
      { item: 'rough-hide', quantity: 4, coin: 'GLASS', unitPrice: 3, basis: { kind: 'funded-bid' } },
    ]);
    expect(review(message, plan.id).guildSalePlan).toEqual(plan);
    expect(() => review('Sell two rough hides', plan.id)).toThrow(/already assigned/);
    expect(() => post(plan, 'fixture', customer)).toThrow(/your own stall/);
    expect(() => post(plan, 'testnet')).toThrow(/your own stall/);
    expect(store.change('fixture', (book) => Object.values(guildJournal(book, 'fixture').orders).some(({ shopId }) => shopId === seller))).toBe(false);
    expect(post(plan).guildSalePlan).toMatchObject({ status: 'posted', orders: [`${plan.id}-copper-ore`, `${plan.id}-rough-hide`] });
    expect(post(plan).guildSalePlan?.orders).toHaveLength(2);
    const after = store.change('fixture', (book) => readGuild(book, 'fixture', owner, now + 2_000));
    expect(after.orders.filter(({ shopId }) => shopId === seller)).toHaveLength(2);
    expect(after.own).toMatchObject({ mandate: emptyMandate(), saleReviewAvailable: true, available: { GLASS: 0 }, reserved: { GLASS: 0 } });
    expect(after.fills).toHaveLength(0);
    store.change('fixture', (book) => approveGuildMandate(book, 'fixture', owner, { type: 'mandate', id: randomUUID(), mandate: emptyMandate() }));
    expect(post(plan).guildSalePlan?.orders).toEqual([`${plan.id}-copper-ore`, `${plan.id}-rough-hide`]);
  });

  it('keeps currency markets separate, caps exact reviewed amounts, and rejects moved prices and old reviews', () => {
    shop(owner, 1, { 'rough-hide': 18 });
    shop(other, 2, { 'rough-hide': 12 });
    shop(customer, 3, { 'rough-hide': 6 });
    ask(other, 'rough-hide', 'GLASS', 25, 4);
    ask(customer, 'rough-hide', 'WIND', 1, 4);
    expect(review('Sell my rough hide at market rate').message).toMatch(/Choose WIND or GLASS/);
    const plan = review('Sell all my rough hides at the current market price in Glasswind Seals').guildSalePlan!;
    expect(plan.lines).toMatchObject([{ quantity: 4, coin: 'GLASS', unitPrice: 25, basis: { kind: 'active-ask', observations: 1 } }]);
    expect(plan.explanation).toMatch(/100-coin/);
    ask(customer, 'rough-hide', 'GLASS', 15, 2, now + 100);
    expect(() => post(plan)).toThrow(/market price.*changed/);
    expect(() => post(plan, 'fixture', owner, now + 300_000)).toThrow(/expired/);
    const replacement = review('Sell four rough hides at market price in GLASS').guildSalePlan!;
    expect(replacement.lines).toMatchObject([{ quantity: 4, unitPrice: 15 }]);
  });

  it('protects the lot and applies no part of a stale plan if shop stock is already committed or the clerk is paused', () => {
    const seller = shop(owner, 1, { 'copper-ore': 6, 'rough-hide': 4 });
    const initial = review('Sell all my inventory at market price').guildSalePlan!;
    post(review('List my rough hide at market price').guildSalePlan!);
    expect(() => post(initial)).toThrow(/unlisted stock/);
    expect(store.change('fixture', (book) => readGuild(book, 'fixture', owner, now + 2_000)).orders
      .filter((order) => order.shopId === seller).map((order) => order.item)).toEqual(['rough-hide']);
    const copper = review('Sell one copper ore at market price').guildSalePlan!;
    store.change('fixture', (book) => approveGuildMandate(book, 'fixture', owner, { type: 'mandate', id: randomUUID(), mandate: emptyMandate() }));
    expect(() => post(copper)).toThrow(/paused/);
    expect(review('Sell all my stock at market price').message).toMatch(/paused/);
  });

  it('falls back to a recent confirmed Sepolia sale without inventing a quote or recording a chain write', () => {
    const wallet = '0x0000000000000000000000000000000000000003';
    const seller = shop(wallet, 1, { 'glass-sand': 3 }, 'testnet');
    expect(review('Sell glass sand at market price in GLASS', randomUUID(), 'testnet', wallet).guildSalePlan).toBeUndefined();
    store.change('testnet', (book) => {
      const guild = guildJournal(book, 'testnet');
      const common = { orderId: 'quoted-ask', shopId: 'other-shop', side: 'ask', item: 'glass-sand', coin: 'GLASS', quantity: 2 } as const;
      guild.fills.verified = { ...common, id: 'verified', price: 8, at: now - 6_000, receipt };
      guild.fills.unverified = { ...common, id: 'unverified', price: 1, at: now - 1_000 };
      guild.fills.wrongCoin = { ...common, id: 'wrongCoin', coin: 'WIND', price: 3, at: now - 2_000, receipt };
    });
    const plan = review('Sell two glass sand for market price in GLASS', randomUUID(), 'testnet', wallet).guildSalePlan!;
    expect(plan.lines).toMatchObject([{ quantity: 2, coin: 'GLASS', unitPrice: 8, basis: { kind: 'recent-sale' } }]);
    expect(post(plan, 'testnet', wallet).guildSalePlan?.status).toBe('posted');
    const ledger = store.change('testnet', (book) => ({ orders: readGuild(book, 'testnet', wallet, now + 2_000).orders, operations: book.operations }));
    expect(ledger.orders.find(({ shopId }) => shopId === seller)).toMatchObject({ side: 'ask', price: 8, remaining: 2 });
    expect(ledger.operations).toEqual({});
  });

  it('honors a selling floor approved after the price was reviewed', () => {
    shop(owner, 1, { 'copper-ore': 4 });
    const draft = review('Sell copper at market price in GLASS').guildSalePlan!;
    store.change('fixture', (book) => approveGuildMandate(book, 'fixture', owner, { type: 'mandate', id: randomUUID(),
      mandate: { ...emptyMandate(), paused: false, rules: [{ side: 'ask', item: 'copper-ore', coin: 'GLASS', price: 3, quantity: 4 }] } }));
    expect(() => post(draft)).toThrow(/approved price or currency/);
    expect(review('Sell copper at market price in GLASS').message).toMatch(/below your 3 GLASS minimum/);
  });

  it('parses named materials and logged quantities without mistaking glass sand for a currency', () => {
    expect(readGuildSaleIntent('Please sell two glass sand at market price.')).toEqual({ items: ['glass-sand'], quantity: 2, coin: undefined });
    expect(readGuildSaleIntent('Sell 2 copper ore and 4 hides')).toHaveProperty('reason');
    expect(readGuildSaleIntent('Do not sell copper')).toHaveProperty('reason');
    expect(readGuildSaleIntent('Sell 2 copper ore at 5 GLASS each')).toHaveProperty('reason');
    expect(readGuildSaleIntent('Sell 0 rough hides')).toHaveProperty('reason');
    const id = randomUUID();
    expect(validGuildCommand({ type: 'propose-sale', id, message: 'Sell my stock' })).toBe(true);
    expect(validGuildCommand({ type: 'post-sale-plan', id, price: 1 })).toBe(false);
  });
});
