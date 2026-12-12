import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import type { MarketMode } from '../../src/market/protocol';
import { unit } from './book';
import { guildJournal, newShop } from './guild-book';
import { goalLife, proposeGuildGoal, controlGuildGoal } from './guild-goals';
import { guildClerkQuestion } from './guild-goal-status';
import { MarketStore } from './store';
import { recordShift } from './guild-payroll';

const owner = 'test-owner';
const now = 1_800_000_000_000;
const vault = `0x${'3'.repeat(40)}` as const;
const signer = `0x${'4'.repeat(40)}` as const;

function seed(store: MarketStore, mode: MarketMode) {
  store.change(mode, (book) => {
    const guild = guildJournal(book, mode, now);
    const shop = newShop({ id: 'player-stall', owner, pitch: 1, name: 'Caravan Store', slug: 'caravan-store', location: 'Pitch 1',
      agent: 'Clerk', status: 'active', vault, signer });
    shop.mandateApproved = true;
    recordShift(shop, { type: 'hire-clerk', period: 1, id: randomUUID() }, now);
    shop.mandate = { budget: { WIND: 10, GLASS: 0 }, paused: false, rules: [], purchaseScope: [
      { item: 'rough-hide', coin: 'WIND', maxUnitPrice: 5 }, { item: 'copper-ore', coin: 'WIND', maxUnitPrice: 5 },
      { item: 'salt-crate', coin: 'WIND', maxUnitPrice: 5 }, { item: 'glass-sand', coin: 'WIND', maxUnitPrice: 5 },
      { item: 'storm-filter', coin: 'WIND', maxUnitPrice: 5 },
    ] };
    shop.funds.WIND = 11 * unit;
    shop.vaultAuthority = { block: '1', cash: { WIND: shop.funds.WIND, GLASS: 0 }, remaining: { WIND: 10 * unit, GLASS: 0 },
      deadlines: { WIND: now + goalLife, GLASS: 0 }, paused: false };
    guild.shops[shop.id] = shop;
    guild.shops.windscar.vault = vault;
    guild.shops.windscar.signer = signer;
  });
}

function snapshot(store: MarketStore, mode: MarketMode) { return store.read(mode, (book) => JSON.stringify(book)); }

it('answers conversational variants without the model or a journal mutation', async () => {
  const store = new MarketStore(':memory:', 'clerk-answer');
  const interpret = vi.fn(async () => { throw new Error('This read should not reach a model.'); });
  try {
    seed(store, 'testnet');
    const before = snapshot(store, 'testnet');
    for (const message of ['why arent you buying stuff', 'What are you doing?', 'why haven’t you traded?', 'What can I buy?']) {
      const result = await proposeGuildGoal(store, 'testnet', owner, { type: 'propose-goal', id: randomUUID(), message }, interpret, () => now);
      expect(result).toMatchObject({ message: expect.stringContaining('11 WIND available and 10 WIND'), dialogueSource: 'authored' });
      expect(result.message).toContain('salt crate at 4 WIND');
      expect(result.message).toContain('bid for 2');
      expect(result.guildGoal).toBeUndefined();
    }
    expect(snapshot(store, 'testnet')).toEqual(before);
    expect(interpret).not.toHaveBeenCalled();
    expect(guildClerkQuestion('Can you buy 2 salt crates at 4 WIND?')).toBeNull();
  } finally { store.close(); }
});

it('reviews the affordable projected NPC quote for a scope with five permitted items', async () => {
  const store = new MarketStore(':memory:', 'clerk-suggestion');
  const mode = 'testnet';
  try {
    seed(store, mode);
    const id = randomUUID();
    const result = await proposeGuildGoal(store, mode, owner,
      { type: 'propose-goal', id, message: 'Buy some stock with what we have' }, undefined, () => now);
    expect(result.guildGoal).toMatchObject({ id, status: 'draft', item: 'salt-crate', coin: 'WIND', quantity: 2, limit: 5 });
    const board = store.read(mode, (book) => ({ bids: Object.values(book.guild!.orders), operations: book.operations }));
    expect(board).toEqual({ bids: [], operations: {} });
    const reply = await proposeGuildGoal(store, mode, owner,
      { type: 'propose-goal', id: randomUUID(), message: 'Why aren’t you buying?' }, undefined, () => now);
    expect(reply.message).toMatch(/Review the draft and choose Start goal/);
  } finally { store.close(); }
});

it('explains a visible counter whose Sepolia vault cannot yet take clerk orders', async () => {
  const store = new MarketStore(':memory:', 'clerk-vault');
  try {
    seed(store, 'testnet');
    store.change('testnet', (book) => { book.guild!.shops.windscar.vault = undefined; });
    const ask = (message: string) => proposeGuildGoal(store, 'testnet', owner,
      { type: 'propose-goal', id: randomUUID(), message }, undefined, () => now);
    expect((await ask('Why aren’t you buying?')).message).toContain('Windscar Provisioner needs a verified vault');
    const draft = await ask('Keep 2 salt crates stocked at up to 5 WIND');
    store.change('testnet', (book) => controlGuildGoal(book, 'testnet', owner, { type: 'start-goal', id: draft.guildGoal!.id }, now));
    expect((await ask('Trading status')).message).toMatch(/Windscar Provisioner needs a verified vault/);
  } finally { store.close(); }
});

it('explains the absence of quotes in the approved currency without persisting a failed suggestion', async () => {
  const store = new MarketStore(':memory:', 'clerk-no-quote');
  const mode = 'fixture';
  try {
    seed(store, mode);
    store.change(mode, (book) => { book.stock['salt-crate'] = 0; });
    const before = snapshot(store, mode);
    const result = await proposeGuildGoal(store, mode, owner,
      { type: 'propose-goal', id: randomUUID(), message: 'Buy stuff with what we have' }, undefined, () => now);
    expect(result.message).toMatch(/no WIND price.*fixed price in Buying.*prices in GLASS/);
    expect(result.guildGoal).toBeUndefined();
    expect(snapshot(store, mode)).toEqual(before);
  } finally { store.close(); }
});

it('reports treasury and goal progress, separating a pending operation from a published bid', async () => {
  const store = new MarketStore(':memory:', 'clerk-progress');
  const mode = 'fixture';
  try {
    seed(store, mode);
    const id = randomUUID();
    const ask = () => proposeGuildGoal(store, mode, owner,
      { type: 'propose-goal', id: randomUUID(), message: 'Why haven’t you traded?' }, undefined, () => now);
    await proposeGuildGoal(store, mode, owner,
      { type: 'propose-goal', id, message: 'Keep 2 salt crates stocked at up to 5 WIND' }, undefined, () => now);
    store.change(mode, (book) => controlGuildGoal(book, mode, owner, { type: 'start-goal', id }, now));
    store.change(mode, (book) => { book.guild!.shops['player-stall'].funds.WIND = 2 * unit; });
    expect((await ask()).message).toMatch(/One costs 4 WIND.*2 WIND available.*Fund the stall/);
    const bid = { type: 'bid', id: randomUUID(), item: 'salt-crate', coin: 'WIND', price: 4, quantity: 2 } as const;
    store.change(mode, (book) => {
      const guild = book.guild!;
      guild.shops['player-stall'].funds.WIND = 11 * unit;
      guild.clerkGoals![id].pending = { action: bid, text: 'Pending bid' };
    });
    expect((await ask()).message).toMatch(/buy bid is queued/);
    store.change(mode, (book) => {
      const guild = book.guild!;
      guild.clerkGoals![id].pending = undefined;
      guild.orders[bid.id] = { ...bid, shopId: 'player-stall', side: 'bid', remaining: 1, available: 1, expiresAt: now + goalLife };
      guild.shops['player-stall'].stock['salt-crate'] = 1;
    });
    expect((await ask()).message).toMatch(/1 of 2 salt crate stocked.*waiting for sellers to deliver 1.*4 WIND/);
    store.change(mode, (book) => controlGuildGoal(book, mode, owner, { type: 'pause-goal', id: randomUUID(), goalId: id }, now));
    expect((await ask()).message).toMatch(/goal is paused.*Resume goal/);
    store.change(mode, (book) => { book.guild!.clerkGoals![id].goal!.status = 'complete'; });
    expect((await ask()).message).toMatch(/reached the 2-unit goal/);
  } finally { store.close(); }
});
