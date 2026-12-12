import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MarketMode, MarketSettlement } from '../../src/market/protocol';
import type { GuildMandate } from '../../src/market/guildProtocol';
import { OperationStore } from '../integrations/store';
import { player, unit } from './book';
import { guildJournal, newShop, ownedShop } from './guild-book';
import { interpretGuildGoal } from './guild-goal-intent';
import { runLiveGuildGoal } from './guild-goal-live';
import { clerkWorkMs, GuildGoalRunner, type ClerkLiveOrders } from './guild-goal-runner';
import { controlGuildGoal, goalLife, proposeGuildGoal } from './guild-goals';
import { reservedFunds } from './guild-orders';
import { recordShift } from './guild-payroll';
import { executeGuildAction, readGuild } from './guild-runtime';
import { MarketStore } from './store';

const owner = 'fixture:test-owner';
const seller = 'fixture:test-seller';
const mode = 'fixture';
const noChain: ClerkLiveOrders = { enabled: () => false, sync: vi.fn(), execute: vi.fn() };
const startingTime = 1_800_000_000_000;
const authority: GuildMandate = { paused: false, budget: { WIND: 0, GLASS: 6 }, rules: [],
  purchaseScope: [{ item: 'rough-hide', coin: 'GLASS', maxUnitPrice: 4 }] };

function seed(store: MarketStore, scope: MarketMode = mode) {
  store.change(scope, (book) => {
    const guild = guildJournal(book, scope, startingTime);
    // This market exercises the fallback price from Glasswind’s funded material bids.
    for (const order of Object.values(guild.orders)) if (order.shopId !== 'glasswind') order.closed = true;
    guild.shops.player = newShop({ id: 'player', owner, pitch: 1, name: 'Hide Post', slug: 'hide-post',
      agent: 'Clerk', location: 'Pitch 1', status: 'active' });
    guild.shops.player.funds.GLASS = 6 * unit;
    recordShift(guild.shops.player, { type: 'hire-clerk', period: 1, id: randomUUID() }, startingTime);
  });
}

function goal(store: MarketStore, scope: MarketMode = mode) { return store.read(scope, (book) => readGuild(book, scope, owner).own?.clerkGoal); }

function proposal(store: MarketStore, message: string, now = startingTime, scope: MarketMode = mode, id = randomUUID()) {
  return proposeGuildGoal(store, scope, owner, { type: 'propose-goal', id, message }, interpretGuildGoal, () => now);
}

function approve(store: MarketStore, mandate = authority) {
  store.change(mode, (book) => executeGuildAction(book, mode, owner, { type: 'mandate', id: randomUUID(), mandate }));
}

afterEach(() => vi.unstubAllEnvs());

describe('Guild clerk goals', () => {
  it('reviews an affordable starter target, blocks wrong owners, funds only once, and tracks deliveries', async () => {
    vi.stubEnv('MUKAEB_LAB_CODEX', '0');
    const store = new MarketStore(':memory:', 'goal-practice');
    let now = startingTime;
    const runner = new GuildGoalRunner(store, noChain, () => now);
    seed(store);
    await runner.tick();
    expect(goal(store)).toBeUndefined();
    expect((await proposal(store, 'Buy stuff with what we have')).message).toMatch(/Approve a spending limit in Treasury/);
    approve(store);
    const { guildGoal } = await proposal(store, 'Buy stuff with what we have');
    expect(guildGoal).toMatchObject({ kind: 'stock', item: 'rough-hide', coin: 'GLASS', quantity: 2, limit: 4, status: 'draft' });
    const id = guildGoal!.id;
    const start = { type: 'start-goal', id } as const;
    expect(() => store.change(mode, (book) => controlGuildGoal(book, mode, seller, start, now))).toThrow(/own|stall/i);
    await runner.tick();
    expect(goal(store)).toBeUndefined();
    store.change(mode, (book) => controlGuildGoal(book, mode, owner, start, now));
    await Promise.all([runner.tick(), runner.tick(), new GuildGoalRunner(store, noChain, () => now).tick()]);
    const posts = store.read(mode, (book) => Object.values(book.guild!.orders).filter((order) => order.shopId === 'player'));
    expect(posts).toMatchObject([{ remaining: 2, price: 3, side: 'bid' }]);
    expect(store.read(mode, (book) => reservedFunds(book.guild!, 'player', mode, now).GLASS)).toBe(6 * unit);
    expect(goal(store)?.progress).toBe(0);
    store.change(mode, (book) => {
      executeGuildAction(book, mode, seller, { type: 'freight', id: randomUUID() }, now);
      executeGuildAction(book, mode, seller, { type: 'fill', id: randomUUID(), orderId: posts[0].id, quantity: 1 }, now);
    });
    now += clerkWorkMs;
    await runner.tick();
    expect(goal(store)).toMatchObject({ status: 'running', progress: 1, reason: expect.stringContaining('already on your buy orders') });
    store.change(mode, (book) => executeGuildAction(book, mode, seller,
      { type: 'fill', id: randomUUID(), orderId: posts[0].id, quantity: 1 }, now));
    now += clerkWorkMs;
    await runner.tick();
    expect(goal(store)).toMatchObject({ status: 'complete', progress: 2 });
    store.change(mode, (book) => controlGuildGoal(book, mode, owner, start, now));
    expect(goal(store)?.status).toBe('complete');
    store.close();
  });

  it('waits for a same-currency price, honors pause and changed authority, and stops at expiry', async () => {
    const store = new MarketStore(':memory:', 'goal-quote');
    let now = startingTime;
    seed(store);
    approve(store, { ...authority, budget: { WIND: 100, GLASS: 0 },
      purchaseScope: [{ item: 'rough-hide', coin: 'WIND', maxUnitPrice: 20 }] });
    const draft = await proposal(store, 'Keep 4 rough hide in stock at up to 20 WIND');
    const id = draft.guildGoal!.id;
    store.change(mode, (book) => controlGuildGoal(book, mode, owner, { type: 'start-goal', id }, now));
    const runner = new GuildGoalRunner(store, noChain, () => now);
    await runner.tick();
    expect(goal(store)?.reason).toMatch(/Waiting for a WIND price/);
    const pause = { type: 'pause-goal', id: randomUUID(), goalId: id } as const;
    store.change(mode, (book) => controlGuildGoal(book, mode, owner, pause, now));
    now += clerkWorkMs;
    await runner.tick();
    expect(goal(store)).toMatchObject({ status: 'paused' });
    expect(goal(store)?.nextRunAt).toBeUndefined();
    approve(store, authority);
    const resume = { type: 'resume-goal', id: randomUUID(), goalId: id } as const;
    expect(() => store.change(mode, (book) => controlGuildGoal(book, mode, owner, resume, now))).toThrow(/Approve a WIND spending limit/);
    now += goalLife;
    store.change(mode, (book) => controlGuildGoal(book, mode, owner, resume, now));
    expect(goal(store)?.status).toBe('expired');
    expect(store.read(mode, (book) => Object.values(book.guild!.orders).filter(({ shopId }) => shopId === 'player'))).toEqual([]);
    store.close();
  });

  it('lists only held stock after a sale-goal review and reports the units a buyer actually received', async () => {
    const store = new MarketStore(':memory:', 'goal-sale');
    let now = startingTime;
    seed(store);
    store.change(mode, (book) => {
      ownedShop(book.guild!, owner).stock['rough-hide'] = 2;
      // List above the standing NPC bids so a walk-up buyer can still take the lot.
      book.guild!.orders['opening-lot-loom-broker'].closed = false;
    });
    const draft = await proposal(store, 'Sell all rough hide from shop stock');
    expect(draft.guildGoal).toMatchObject({ kind: 'sell', limit: 4, quantity: 2, status: 'draft' });
    store.change(mode, (book) => controlGuildGoal(book, mode, owner, { type: 'start-goal', id: draft.guildGoal!.id }, now));
    const runner = new GuildGoalRunner(store, noChain, () => now);
    await runner.tick();
    const listed = store.read(mode, (book) => Object.values(book.guild!.orders).find((order) => order.shopId === 'player')!);
    expect(listed).toMatchObject({ side: 'ask', price: 4, quantity: 2 });
    expect(goal(store)?.progress).toBe(0);
    store.change(mode, (book) => {
      player(book, seller, mode).coins.GLASS = 8 * unit;
      executeGuildAction(book, mode, seller, { type: 'fill', id: randomUUID(), orderId: listed.id, quantity: 2 }, now);
    });
    now += clerkWorkMs;
    await runner.tick();
    expect(goal(store)).toMatchObject({ status: 'complete', progress: 2 });
    store.close();
  });

  it('validates a bounded model interpretation and handles a model failure', async () => {
    vi.stubEnv('MUKAEB_LAB_CODEX', '1');
    const store = new MarketStore(':memory:', 'goal-model');
    seed(store);
    const shop = store.read(mode, (book) => book.guild!.shops.player);
    const good = vi.fn(async () => ({ kind: 'stock', item: 'rough-hide', coin: 'GLASS', quantity: 4, limit: 3 }));
    const request = 'The caravans need four hides for winter; three GLASS is our ceiling.';
    expect(await interpretGuildGoal(request, shop, good)).toMatchObject({ intent: { quantity: 4 }, source: 'ai' });
    expect(good.mock.calls[0]).toHaveLength(3);
    expect(await interpretGuildGoal(request, shop, async () => ({ kind: 'stock', item: 'made-up', coin: 'GLASS', quantity: 101, limit: 3 })))
      .toEqual({ intent: null, source: 'authored' });
    expect(await interpretGuildGoal(request, shop, async () => { throw new Error('Model unavailable'); }))
      .toEqual({ intent: null, source: 'authored' });
    store.close();
  });

  it('recovers only the original mocked Testnet operation across database reopen and a pause', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'mukaeb-clerk-test-'));
    const path = join(directory, 'guild.sqlite');
    let store = new MarketStore(path, 'goal-live-mock');
    const journal = new OperationStore(join(directory, 'operations.sqlite'));
    let now = startingTime;
    const vault = `0x${'a'.repeat(40)}` as const;
    const signer = `0x${'b'.repeat(40)}` as const;
    try {
      seed(store, 'testnet');
      store.change('testnet', (book) => {
        const guild = book.guild!;
        Object.assign(guild.shops.player, { vault, signer, mandate: authority, mandateApproved: true,
          vaultAuthority: { deadlines: { GLASS: now + goalLife, WIND: 0 }, cash: { GLASS: 6 * unit, WIND: 0 },
            remaining: { GLASS: 6 * unit, WIND: 0 }, paused: false } });
        Object.assign(guild.shops.glasswind, { vault, signer, mandate: { ...authority, paused: false } });
        guild.orders.source = { id: 'source', shopId: 'glasswind', side: 'bid', coin: 'GLASS', item: 'rough-hide', price: 3,
          quantity: 5, available: 5, remaining: 5, expiresAt: now + goalLife, fundedBlock: '123' };
      });
      const { guildGoal } = await proposal(store, 'Keep 2 rough hide stocked at up to 3 GLASS', now, 'testnet');
      const id = guildGoal!.id;
      store.change('testnet', (book) => controlGuildGoal(book, 'testnet', owner, { type: 'start-goal', id }, now));
      const proof = { reference: `0x${'a'.repeat(64)}`, url: 'https://sepolia.example/tx/' };
      const execute = vi.fn<ClerkLiveOrders['execute']>().mockImplementationOnce(async (_owner, action) => {
        const operation = `guild:reserve:${action.id}`;
        journal.start({ id: operation, station: 'ens', mode: 'testnet', action: 'provision', input: {} }, null);
        await journal.step(operation, 'reserve', async () => ({ kind: 'transaction', ...proof }));
        throw new Error('Private RPC token diagnostic');
      }).mockImplementation(async (_owner, action) => ({ kind: 'guild', id: action.id, status: 'confirmed', message: 'Verified bid.',
        receipts: [proof] }) satisfies MarketSettlement);
      const live: ClerkLiveOrders = { enabled: () => true, sync: vi.fn(async () => undefined),
        execute: (owner, action, expiresAt) => runLiveGuildGoal(store, journal, owner, action, () => execute(owner, action, expiresAt), () => now) };
      await new GuildGoalRunner(store, live, () => now).tick();
      expect(execute).toHaveBeenCalledTimes(1);
      expect(goal(store, 'testnet')?.reason).not.toContain('Private RPC');
      const first = execute.mock.calls[0][1];
      const pause = { type: 'pause-goal', id: randomUUID(), goalId: id } as const;
      store.change('testnet', (book) => controlGuildGoal(book, 'testnet', owner, pause, now));
      store.close();
      store = new MarketStore(path, 'goal-live-mock');
      const restarted = new GuildGoalRunner(store, live, () => now);
      await restarted.tick();
      now += 60_000;
      await restarted.tick();
      expect(execute.mock.calls.map((call) => call[1])).toEqual([first, first]);
      expect(goal(store, 'testnet')?.nextRunAt).toBeUndefined();
      expect(goal(store, 'testnet')).toMatchObject({ status: 'paused',
        log: expect.arrayContaining([expect.objectContaining({ kind: 'bid', operationId: first.id })]) });

      const unsent = { ...first, id: randomUUID() };
      store.change('testnet', (book) => {
        book.guild!.clerkGoals![id].pending = { action: unsent, text: 'New unsent bid.' };
      });
      const result = await runLiveGuildGoal(store, journal, owner, unsent, () => execute(owner, unsent, now + goalLife), () => now);
      expect(result.status).toBe('failed');
      expect(execute).toHaveBeenCalledTimes(2);
    } finally {
      journal.close();
      store.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
