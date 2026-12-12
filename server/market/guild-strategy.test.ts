import { randomUUID } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
import { guildStrategies, type GuildPurchaseScope, type GuildStrategy } from '../../src/market/guildProtocol';
import { unit } from './book';
import { guildJournal, newShop } from './guild-book';
import { GuildGoalRunner, clerkWorkMs } from './guild-goal-runner';
import { controlGuildGoal, proposeGuildGoal } from './guild-goals';
import { recordShift } from './guild-payroll';
import { strategyIntent } from './guild-strategy';
import { MarketStore } from './store';

const owner = 'fixture:buyer';
const start = 1_800_000_000_000;
const permissions: GuildPurchaseScope[] = [
  { item: 'rough-hide', coin: 'GLASS', maxUnitPrice: 4 },
  { item: 'copper-ore', coin: 'GLASS', maxUnitPrice: 3 },
  { item: 'glass-sand', coin: 'GLASS', maxUnitPrice: 2 },
];
const stores: MarketStore[] = [];
afterEach(() => { for (const store of stores.splice(0)) store.close(); });

function market(budget = 24) {
  const store = new MarketStore(':memory:', 'strategy');
  stores.push(store);
  let now = start;
  store.change('fixture', (book) => {
    const guild = guildJournal(book, 'fixture', now);
    const shop = newShop({ id: 'shop', owner, pitch: 1, name: 'First Star', slug: 'first-star',
      agent: 'Clerk', location: 'Pitch 1', status: 'active' });
    guild.shops.shop = shop;
    shop.mandateApproved = true;
    shop.mandate = { budget: { WIND: 0, GLASS: budget }, paused: false, rules: [], purchaseScope: permissions };
    shop.funds.GLASS = 100 * unit;
    recordShift(shop, { type: 'hire-clerk', id: randomUUID(), period: 1 }, now);
  });
  const runner = new GuildGoalRunner(store, { enabled: () => false, sync: vi.fn(), execute: vi.fn() }, () => now);
  const ask = (message: string, id = randomUUID()) => proposeGuildGoal(store, 'fixture', owner,
    { type: 'propose-goal', id, message }, async () => { throw Error('Strategies do not need inference.'); }, () => now);
  const startGoal = (id: string) => store.change('fixture', (book) =>
    controlGuildGoal(book, 'fixture', owner, { type: 'start-goal', id }, now));
  async function launch(strategy: GuildStrategy) {
    const proposal = await ask(guildStrategies[strategy].label);
    expect(proposal.guildGoal).toMatchObject({ kind: 'strategy', strategy, status: 'draft' });
    return startGoal(proposal.guildGoal!.id);
  }
  const board = () => store.read('fixture', (book) => book.guild!);
  const tick = async () => { await runner.tick(); now += clerkWorkMs; };
  return { store, ask, startGoal, board, tick, launch };
}

it('reviews a multi-item strategy, then fills each approved shelf and replaces sold stock', async () => {
  const { ask, startGoal, board, tick, store } = market();
  const id = randomUUID();
  const draft = await ask('Restock everything', id);
  expect(draft.guildGoal).toMatchObject({ strategy: 'restock', preview: expect.stringContaining('Bid for 2 rough hide') });
  expect((await ask('Restock everything', id)).guildGoal).toEqual(draft.guildGoal);
  await expect(ask('Maximize profit', id)).rejects.toThrow(/already assigned/);
  await tick();
  expect(board().shops.shop.stock).toEqual({});
  startGoal(id);
  for (let i = 0; i < 4; i++) await tick();
  expect(board().shops.shop.stock).toEqual({ 'rough-hide': 2, 'glass-sand': 2, 'copper-ore': 2 });
  expect(board().shops.shop.funds.GLASS).toBe(82 * unit);
  expect((await ask('Why are you waiting?')).message).toMatch(/shelf is full/);
  store.change('fixture', (book) => { book.guild!.shops.shop.stock['glass-sand'] = 1; });
  await tick();
  expect(board().shops.shop.stock['glass-sand']).toBe(2);
  expect(board().clerkGoals![id].goal!.progress).toBe(4);
});

it('ranks live demand and affordability, honoring the reviewed budget after the owner raises limits', async () => {
  const { launch, board, tick, store } = market(8);
  await launch('useful');
  store.change('fixture', (book) => { book.guild!.shops.shop.mandate.budget.GLASS = 100; });
  await tick();
  await tick();
  expect(board().shops.shop.stock).toEqual({ 'glass-sand': 4 });
  expect(board().shops.shop.funds.GLASS).toBe(92 * unit);
  expect(board().shops.shop.funds.WIND).toBe(0);
});

it('waits on unprofitable quotes, then buys a cheaper lot and sells it to a distinct funded buyer', async () => {
  const { launch, store, tick, board, ask } = market();
  store.change('fixture', (book) => { book.guild!.shops.shop.stock['rough-hide'] = 10; });
  await launch('profit');
  await tick();
  expect(Object.values(board().fills)).toHaveLength(0);
  expect((await ask('Why aren’t you buying?')).message).toMatch(/No funded buyer/);
  store.change('fixture', (book) => {
    const lot = book.guild!.orders['opening-lot-loom-broker'];
    lot.price = 2;
    lot.remaining = lot.quantity = 2;
  });
  await tick();
  expect(board().shops.shop.stock['rough-hide']).toBe(12);
  await tick();
  expect(board().shops.shop.stock['rough-hide']).toBe(10);
  expect(board().shops.shop.funds.GLASS).toBe(102 * unit);
  expect(Object.values(board().fills)).toMatchObject([{ price: 2, quantity: 2 }, { price: 3, quantity: 2 }]);
});

it('honors revocation and the original scope, including during a later budget increase', async () => {
  const { launch, store, tick, board, ask } = market();
  await launch('restock');
  store.change('fixture', (book) => {
    const mandate = book.guild!.shops.shop.mandate;
    mandate.purchaseScope = [{ coin: 'WIND', item: 'salt-crate', maxUnitPrice: 5 }];
    mandate.budget.WIND = 20;
  });
  await tick();
  expect((await ask('Why aren’t you buying?')).message).toMatch(/Renew trading limits/);
  expect(Object.values(board().fills)).toHaveLength(0);
});

it('recognizes natural-language templates while preserving specific item instructions', () => {
  expect(strategyIntent('Just buy what’s useful')).toBe('useful');
  expect(strategyIntent('Make as much profit as possible')).toBe('profit');
  expect(strategyIntent('Restock everything!')).toBe('restock');
  expect(strategyIntent('Buy 2 glass sand for 3 GLASS')).toBeUndefined();
});
