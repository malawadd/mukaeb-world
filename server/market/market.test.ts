import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { privateKeyToAccount } from 'viem/accounts';
import { createLabServer } from '../integrations/http';
import { LabRuntime } from '../integrations/runtime';
import { OperationStore } from '../integrations/store';
import { claimStall, fixtureExchange, fixtureQuote, newBook, player, unit } from './book';
import { parseMarket } from './requests';
import { MarketRuntime } from './runtime';
import { MarketStore } from './store';

const origin = 'http://127.0.0.1:5230';
const account = privateKeyToAccount('0x0000000000000000000000000000000000000000000000000000000000000001');
const other = privateKeyToAccount('0x0000000000000000000000000000000000000000000000000000000000000002');

describe('Caravan Exchange', () => {
  let store: MarketStore;
  let journal: OperationStore;
  let market: MarketRuntime;
  beforeEach(() => {
    store = new MarketStore(':memory:', 'caravan-exchange');
    journal = new OperationStore(':memory:');
    market = new MarketRuntime(store, journal, { testnet: false, origin });
  });
  afterEach(() => { store.close(); journal.close(); });

  it('reports market readiness only through the private Lab proxy', async () => {
    const runtime = new LabRuntime(journal, { testnet: false });
    const server = createLabServer(runtime, { market, key: 'proxy-key', setupKey: 'setup-key', origin });
    try {
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const address = server.address();
      if (!address || typeof address === 'string') throw Error('Market test could not bind.');
      const url = `http://127.0.0.1:${address.port}/api/market`;
      const headers = { 'x-mukaeb-lab': 'proxy-key' };
      expect((await fetch(`${url}/status`)).status).toBe(403);
      expect((await fetch(`${url}/status`, { headers: { ...headers, Origin: 'https://untrusted.example' } })).status).toBe(403);
      expect(await (await fetch(`${url}/status`, { headers })).json()).toEqual({ testnet: false });
      const response = await fetch(url, {
        method: 'POST', headers: { ...headers, Origin: origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'fixture', command: { type: 'snapshot' } }),
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ state: { mode: 'fixture', live: { enabled: false } } });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('serves fixture actions with no chain setup on a testnet-enabled Lab', async () => {
    market = new MarketRuntime(store, journal, { testnet: true, origin });
    const session = store.session(undefined, false).session;
    const result = await market.handle(session, 'fixture', { type: 'restock', id: randomUUID() });
    expect(result.state.live).toEqual({ enabled: true, bank: false, checkout: false, worker: false, pools: [] });
    expect(result.settlement).toMatchObject({ status: 'confirmed', decision: { source: 'policy' } });
  });

  it('exchanges town money, stocks the empty shelf once, delivers a filter, and pays a player stall', async () => {
    const owner = store.session(undefined, false).session;
    const buyer = store.session(undefined, false).session;
    expect((await market.handle(owner, 'fixture', { type: 'talk', station: 'glasswind', message: 'Do you have filters?' })).message)
      .toMatch(/emptied/);
    const restock = randomUUID();
    const [one, two] = await Promise.all([market.handle(owner, 'fixture', { type: 'restock', id: restock }),
      market.handle(owner, 'fixture', { type: 'restock', id: restock })]);
    expect(one.settlement?.id).toBe(two.settlement?.id);
    expect(two.state.stock['storm-filter']).toBe(2);
    const exchange = async (session: typeof owner) => {
      const { quote } = await market.handle(session, 'fixture', { type: 'quote', pool: 'standard', from: 'WIND', amount: 10 });
      return market.handle(session, 'fixture', { type: 'exchange', quoteId: quote!.id });
    };
    expect(Number((await exchange(owner)).state.balances.GLASS)).toBeGreaterThan(5);
    const { offer } = await market.handle(owner, 'fixture', { type: 'offer', station: 'glasswind' });
    await expect(market.handle(buyer, 'fixture', { type: 'buy', offerId: offer!.id })).rejects.toThrow(/this wallet/);
    const purchase = await market.handle(owner, 'fixture', { type: 'buy', offerId: offer!.id });
    expect(purchase.state.bag['storm-filter']).toBe(1);
    const repeated = await market.handle(owner, 'fixture', { type: 'buy', offerId: offer!.id });
    expect(repeated.state.bag['storm-filter']).toBe(1);
    const delivered = await market.handle(owner, 'fixture', { type: 'deliver' });
    expect(delivered.state.delivered).toBe(true);
    expect(delivered.state.bag['salt-crate']).toBe(1);
    await expect(market.handle(owner, 'fixture', { type: 'claim-stall' })).rejects.toThrow(/Guild Registrar/);
    store.change('fixture', (book) => claimStall(book, `fixture:${owner.key}`));
    await expect(market.handle(owner, 'fixture', { type: 'assign-clerk' })).rejects.toThrow(/paid shift/);
    await market.handle(owner, 'fixture', { type: 'snapshot' });
    await market.handle(owner, 'fixture', { type: 'guild', action: { type: 'hire-clerk', period: 1, id: randomUUID() } });
    await market.handle(owner, 'fixture', { type: 'list-item', item: 'salt-crate', price: 3 });
    await market.handle(owner, 'fixture', { type: 'assign-clerk' });
    await exchange(buyer);
    const listing = await market.handle(buyer, 'fixture', { type: 'offer', station: 'stall' });
    expect(listing.offer?.price).toBe(3);
    const sale = await market.handle(buyer, 'fixture', { type: 'buy', offerId: listing.offer!.id });
    expect(sale.state.bag['salt-crate']).toBe(1);
    const seller = await market.handle(owner, 'fixture', { type: 'snapshot' });
    expect(Number(seller.state.balances.GLASS)).toBeCloseTo(Number(delivered.state.balances.GLASS) + 3);
    expect(seller.state.stall?.item).toBeNull();
  });

  it('refuses stale offers and guards its own pool reserves', async () => {
    const session = store.session(undefined, false).session;
    const { quote } = await market.handle(session, 'fixture', { type: 'quote', pool: 'guarded', from: 'WIND', amount: 10 });
    store.change('fixture', (book) => { book.quotes[quote!.id].expiresAt = 1; });
    await expect(market.handle(session, 'fixture', { type: 'exchange', quoteId: quote!.id })).rejects.toThrow(/expired/);
    const book = newBook();
    player(book, 'fixture:one', 'fixture').coins.WIND = 200 * unit;
    for (let step = 0; step < 4; step++) fixtureExchange(book, fixtureQuote(book, 'fixture:one', 'guarded', 'WIND', 25));
    expect(() => fixtureQuote(book, 'fixture:one', 'guarded', 'WIND', 25)).toThrow(/reserves/);
    expect(fixtureQuote(book, 'fixture:one', 'standard', 'WIND', 25).pool).toBe('standard');
  });

  it('binds a one-use wallet challenge to the current browser and exact signer', async () => {
    const first = store.session(undefined, false);
    const second = store.session(undefined, false).session;
    const challenge = store.challenge(first.session, account.address, origin);
    const signature = await account.signMessage({ message: challenge.message });
    const wrong = await other.signMessage({ message: challenge.message });
    await expect(store.authenticate(second, challenge.id, signature)).rejects.toThrow(/fresh/);
    await expect(store.authenticate(first.session, challenge.id, wrong)).rejects.toThrow(/does not match/);
    await store.authenticate(first.session, challenge.id, signature);
    await expect(store.authenticate(first.session, challenge.id, signature)).rejects.toThrow(/fresh/);
    const reopened = store.session(first.cookie!.split(';')[0], false);
    expect(reopened.session.wallet).toBe(account.address.toLowerCase());
    expect(first.cookie).toContain('HttpOnly; SameSite=Strict');
  });

  it('rejects writable client-supplied destinations, prototype keys, and out-of-range amounts', () => {
    expect(parseMarket({ mode: 'testnet', command: { type: 'quote', pool: 'standard', from: 'WIND', amount: 26 } })).toBeNull();
    expect(parseMarket({ mode: 'fixture', command: { type: 'offer', station: 'glasswind', seller: other.address } })).toBeNull();
    expect(parseMarket({ mode: 'fixture', command: { type: 'list-item', item: '__proto__', price: 3 } })).toBeNull();
  });
});
