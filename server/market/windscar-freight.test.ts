import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { WindscarFreightAction } from '../../src/market/protocol';
import { OperationStore } from '../integrations/store';
import { parseMarket } from './requests';
import { MarketRuntime } from './runtime';
import { MarketStore } from './store';

const origin = 'http://127.0.0.1:5230';

describe('Windscar Practice freight', () => {
  let store: MarketStore;
  let operations: OperationStore;
  let market: MarketRuntime;
  beforeEach(() => {
    store = new MarketStore(':memory:', 'windscar-freight');
    operations = new OperationStore(':memory:');
    market = new MarketRuntime(store, operations, { testnet: true, origin });
  });
  afterEach(() => {
    store.close();
    operations.close();
  });

  const session = () => store.session(undefined, false).session;
  const freight = async (owner: ReturnType<typeof session>, action: WindscarFreightAction) => {
    const { windscarFreight } = await market.handle(owner, 'fixture', { type: 'windscar-freight', action });
    return windscarFreight!;
  };

  it('resumes a staged shipment from the same cookie and sells the received crate through Practice checkout', async () => {
    const account = store.session(undefined, false);
    const buyer = session();
    const starting = await freight(account.session, { type: 'status' });
    expect(starting).toEqual({ shipment: null, receipt: null, available: 8, stock: 3, wind: '40' });
    const accepted = await freight(account.session, { type: 'accept' });
    const id = accepted.shipment!.id;
    expect(accepted).toMatchObject({ shipment: { id, stage: 'accepted' }, available: 7, stock: 3, wind: '40' });
    expect((await freight(account.session, { type: 'accept' })).shipment).toEqual(accepted.shipment);
    await expect(freight(account.session, { type: 'weigh', id })).rejects.toThrow(/previous freight stop/);
    await expect(freight(buyer, { type: 'pack', id })).rejects.toThrow(/unavailable/);
    expect(await freight(account.session, { type: 'pack', id })).toMatchObject({ shipment: { id, stage: 'packed' } });
    expect(await freight(account.session, { type: 'pack', id })).toMatchObject({ shipment: { id, stage: 'packed' } });

    market = new MarketRuntime(store, operations, { testnet: true, origin });
    const reopened = store.session(account.cookie!.split(';')[0], false).session;
    expect((await freight(reopened, { type: 'status' })).shipment).toEqual({ id, stage: 'packed' });
    expect(await freight(reopened, { type: 'weigh', id })).toMatchObject({ shipment: { id, stage: 'weighed' } });
    const results = await Promise.all([freight(reopened, { type: 'receive', id }), freight(account.session, { type: 'receive', id })]);
    for (const result of results) expect(result).toEqual({
      shipment: { id, stage: 'received' }, receipt: { id, payout: 3, currency: 'WIND', stockAdded: 1 },
      available: 7, stock: 4, wind: '43',
    });
    const { state } = await market.handle(reopened, 'fixture', { type: 'snapshot' });
    expect(state.operations.filter(({ kind }) => kind === 'freight')).toMatchObject([{ id, status: 'confirmed' }]);
    for (let index = 0; index < 4; index++) {
      const { offer } = await market.handle(buyer, 'fixture', { type: 'offer', station: 'windscar' });
      expect(offer).toMatchObject({ item: 'salt-crate', price: 4 });
      const { state: bought } = await market.handle(buyer, 'fixture', { type: 'buy', offerId: offer!.id });
      expect(bought.bag['salt-crate']).toBe(index + 1);
    }
    expect((await freight(buyer, { type: 'status' })).stock).toBe(0);
    await expect(market.handle(buyer, 'fixture', { type: 'offer', station: 'windscar' })).rejects.toThrow(/shelf is empty/);
  });

  it('keeps one active shipment, permits a new job after receipt and preserves older receipt retries', async () => {
    const owner = session();
    const first = (await freight(owner, { type: 'accept' })).shipment!.id;
    await freight(owner, { type: 'pack', id: first });
    await freight(owner, { type: 'weigh', id: first });
    await freight(owner, { type: 'receive', id: first });
    expect(await freight(owner, { type: 'accept' })).toMatchObject({ shipment: { id: first, stage: 'received' } });
    const second = (await freight(owner, { type: 'accept', after: first })).shipment!.id;
    expect(second).not.toBe(first);
    expect(await freight(owner, { type: 'accept', after: first })).toMatchObject({ shipment: { id: second, stage: 'accepted' } });
    expect(await freight(owner, { type: 'receive', id: first })).toEqual({
      shipment: { id: second, stage: 'accepted' }, receipt: { id: first, payout: 3, currency: 'WIND', stockAdded: 1 },
      available: 6, stock: 4, wind: '43',
    });
    await expect(freight(session(), { type: 'receive', id: first })).rejects.toThrow(/unavailable/);
  });

  it('reserves only funded slots, returns a cancellation once, and rejects Testnet freight', async () => {
    const owners = Array.from({ length: 8 }, session);
    const accepted = await Promise.all(owners.map((owner) => freight(owner, { type: 'accept' })));
    const id = accepted[0].shipment!.id;
    const waiting = session();
    await expect(freight(waiting, { type: 'accept' })).rejects.toThrow(/no funded salt shipments/);
    expect(await freight(owners[0], { type: 'cancel', id })).toMatchObject({ shipment: { id, stage: 'cancelled' }, available: 1 });
    expect(await freight(owners[0], { type: 'cancel', id })).toMatchObject({ available: 1 });
    await expect(freight(owners[0], { type: 'pack', id })).rejects.toThrow(/cancelled/);
    expect(await freight(waiting, { type: 'accept' })).toMatchObject({ shipment: { stage: 'accepted' }, available: 0 });
    await expect(market.handle(owners[0], 'testnet', { type: 'windscar-freight', action: { type: 'accept' } }))
      .rejects.toThrow(/available in Practice/);
    expect((await freight(owners[0], { type: 'status' }))).toMatchObject({ wind: '40', stock: 3 });
  });

  it('only accepts named actions and server-issued identifier shapes', () => {
    const read = (action: unknown) => parseMarket({ mode: 'fixture', command: { type: 'windscar-freight', action } });
    const id = '5f6f88ef-87f9-47d6-ace1-685c97c9664f';
    expect(read({ type: 'status' })).not.toBeNull();
    expect(read({ type: 'accept', after: id })).not.toBeNull();
    expect(read({ type: 'receive', id })).not.toBeNull();
    expect(read({ type: 'receive', id, reward: 9 })).toBeNull();
    expect(read({ type: 'accept', owner: 'another session' })).toBeNull();
    expect(read({ type: 'weigh', id: 'constructor' })).toBeNull();
    expect(read({ type: 'redeem', id })).toBeNull();
  });
});
