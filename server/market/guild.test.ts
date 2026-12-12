import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GuildCommand, GuildMandate } from '../../src/market/guildProtocol';
import { claimStall, fulfill, offerSale, ownedSale, player, unit } from './book';
import { draftGuildMandate } from './guild-agent';
import { confirmGuildFill, reserveGuildFill } from './guild-fills';
import { readGuild } from './guild-read';
import { guildAction } from './guild-runtime';
import { MarketStore } from './store';

const owner = 'fixture:owner';
const buyer = 'fixture:buyer';
const second = 'fixture:second';
const now = Date.UTC(2026, 11, 6);
const hours = (count: number) => count * 3_600_000;
const id = () => randomUUID();
const mandate: GuildMandate = { paused: false, budget: { WIND: 0, GLASS: 20 }, rules: [
  { side: 'ask', quantity: 4, item: 'copper-ore', coin: 'GLASS', price: 3 },
  { side: 'bid', quantity: 10, item: 'rough-hide', coin: 'GLASS', price: 2 },
] };

describe('Guild practice ledger', () => {
  let store: MarketStore;
  const act = (who: string, action: GuildCommand, at = now) => store.change('fixture', (book) => guildAction(book, 'fixture', who, action, at));
  const snapshot = (who: string, at = now) => store.change('fixture', (book) => readGuild(book, 'fixture', who, at));
  const register = (who = owner, pitch = 1) => act(who, { type: 'license', id: id(), name: pitch === 1 ? 'Copper Dune' : 'Sand Loom', pitch });
  const setup = () => {
    register();
    act(owner, { type: 'hire-clerk', period: 1, id: id() });
    act(owner, { type: 'freight', id: id() });
    act(owner, { type: 'deposit', id: id(), item: 'copper-ore', quantity: 4 });
    act(owner, { type: 'fund', id: id(), coin: 'GLASS', amount: 20 });
    act(owner, { type: 'mandate', id: id(), mandate });
    return act(owner, { type: 'agent', id: id() });
  };

  beforeEach(() => {
    store = new MarketStore(':memory:', 'caravan-exchange');
    store.change('fixture', (book) => {
      player(book, owner, 'fixture').coins.GLASS = 50 * unit;
      player(book, buyer, 'fixture').coins.GLASS = 40 * unit;
      player(book, second, 'fixture').coins.GLASS = 40 * unit;
    });
  });
  afterEach(() => store.close());

  it('licenses once, trades partial orders, reports currency-specific volume and releases unspent funds', () => {
    const clerk = setup();
    const shopId = clerk.own!.id;
    const asks = clerk.orders.find((order) => order.shopId === shopId && order.side === 'ask')!;
    const bids = clerk.orders.find((order) => order.shopId === shopId && order.side === 'bid')!;
    expect(clerk.own?.reserved.GLASS).toBe(20);
    const purchase = { type: 'fill', id: id(), orderId: asks.id, quantity: 2 } as const;
    expect(act(buyer, purchase).inventory['copper-ore']).toBe(2);
    expect(act(buyer, purchase).inventory['copper-ore']).toBe(2);
    expect(() => act(second, purchase)).toThrow(/already assigned/);
    act(buyer, { type: 'freight', id: id() });
    const trades = act(buyer, { type: 'fill', id: id(), orderId: bids.id, quantity: 4 });
    expect(trades.inventory['rough-hide']).toBe(0);
    expect(trades.orders.find((row) => row.id === bids.id)?.remaining).toBe(6);
    expect(trades.fills).toHaveLength(2);
    expect(trades.volume.find((row) => row.item === 'rough-hide' && row.coin === 'GLASS')).toMatchObject({
      units24h: 4, units7d: 4, value24h: 8, value7d: 8,
    });
    expect(trades.volume.find((row) => row.item === 'rough-hide' && row.coin === 'WIND')?.units7d).toBe(0);
    expect(snapshot(owner).own).toMatchObject({ available: { GLASS: 6 }, reserved: { GLASS: 12 } });
    expect(() => act(owner, { type: 'withdraw', id: id(), amount: 7, coin: 'GLASS' })).toThrow(/reserved/);
    act(owner, { type: 'cancel', id: id(), orderId: bids.id });
    expect(act(owner, { type: 'withdraw', id: id(), coin: 'GLASS', amount: 18 }).own?.available.GLASS).toBe(0);
    expect(snapshot(owner, now + hours(25)).volume.find((row) => row.item === 'rough-hide' && row.coin === 'GLASS')?.units24h).toBe(0);
    expect(snapshot(owner, now + hours(169)).volume.find((row) => row.item === 'rough-hide' && row.coin === 'GLASS')?.units7d).toBe(0);
  });

  it('enforces funded budget, pauses, future reservations and expiry atomically', () => {
    const state = setup();
    const shopId = state.own!.id;
    const ask = state.orders.find((order) => order.shopId === shopId && order.side === 'ask')!;
    expect(() => act(owner, { type: 'bid', id: id(), item: 'rough-hide', quantity: 1, price: 2, coin: 'GLASS' })).toThrow(/quantity/);
    act(owner, { type: 'mandate', id: id(), mandate: { ...mandate, paused: true } });
    expect(() => act(owner, { type: 'agent', id: id() })).toThrow(/paused/);
    const offer = { id: id(), orderId: ask.id, quantity: 4 };
    store.change('fixture', (book) => reserveGuildFill(book, 'fixture', buyer, offer, now));
    expect(snapshot(buyer).orders.find((order) => order.id === ask.id)?.available).toBe(0);
    expect(() => act(second, { type: 'fill', id: id(), orderId: ask.id, quantity: 1 })).toThrow(/reserved/);
    expect(() => store.change('fixture', (book) => confirmGuildFill(book, 'fixture', second, offer.id, undefined, now))).toThrow(/another/);
    const afterExpiry = now + hours(1);
    expect(() => act(buyer, { ...offer, type: 'fill' }, afterExpiry)).toThrow(/expired/);
    expect(act(second, { type: 'fill', id: id(), orderId: ask.id, quantity: 1 }, afterExpiry).inventory['copper-ore']).toBe(1);
    expect(snapshot(owner, now + hours(25)).own?.reserved.GLASS).toBe(0);
  });

  it('allows one license and one inventory grant per owner and keeps fixture state separate', () => {
    const license = { type: 'license', id: id(), name: 'Copper Dune', pitch: 3 } as const;
    act(owner, license);
    act(owner, license);
    expect(() => register(owner)).toThrow(/already/);
    expect(() => act(buyer, { ...license, id: id(), name: 'Amber Dune' })).toThrow(/taken/);
    act(owner, { type: 'freight', id: id() });
    expect(act(owner, { type: 'freight', id: id() }).inventory['copper-ore']).toBe(12);
    expect(store.change('testnet', (book) => readGuild(book, 'testnet', owner, now)).own).toBeNull();
    expect(store.change('fixture', (book) => player(book, owner, 'fixture').coins.GLASS)).toBe(40 * unit);
  });

  it('preserves the original legacy checkout and feeds materials into filter stock', () => {
    store.change('fixture', (book) => {
      claimStall(book, owner);
      Object.assign(book.stall!, { clerk: true, item: 'salt-crate', price: 3 });
      offerSale(book, buyer, 'stall', owner, now);
    });
    const license = snapshot(owner);
    expect(license.own).toMatchObject({ id: 'legacy-stall', status: 'active' });
    expect(license.orders.find((entry) => entry.id === 'counter-stall')?.available).toBe(0);
    expect(() => register()).toThrow(/already/);
    act(buyer, { type: 'freight', id: id() });
    for (const [material, quantity] of [['copper-ore', 2], ['rough-hide', 1], ['glass-sand', 2]] as const) {
      act(buyer, { type: 'fill', id: id(), orderId: `glasswind-${material}`, quantity });
    }
    expect(snapshot(buyer).orders.find((order) => order.id === 'counter-glasswind')?.available).toBe(1);
  });

  it('keeps clerk inference as a draft with validated authored fallback', async () => {
    const unavailable = () => Promise.reject(new Error('offline'));
    const response = await draftGuildMandate(mandate, 'sell 2 glass sand at 4 WIND', unavailable);
    expect(response.dialogueSource).toBe('authored');
    expect(response.guildDraft.rules).toContainEqual({ side: 'ask', item: 'glass-sand', price: 4, quantity: 2, coin: 'WIND' });
    expect(mandate.rules).toHaveLength(2);
    expect((await draftGuildMandate(mandate, 'budget 101 GLASS', unavailable)).guildDraft).toBe(mandate);
  });

  it('moves a grandfathered owner without a fee and preserves an original open checkout', () => {
    const original = store.change('fixture', (book) => {
      claimStall(book, owner);
      Object.assign(book.stall!, { clerk: true, item: 'salt-crate', price: 3 });
      return offerSale(book, buyer, 'stall', owner, now);
    });
    const move = { type: 'migrate', id: id(), pitch: 4 } as const;
    expect(act(owner, move).own).toMatchObject({ id: 'legacy-stall', status: 'active', pitch: 4, licenseId: move.id });
    expect(act(owner, move).orders.find((order) => order.id === 'counter-stall')?.available).toBe(0);
    store.change('fixture', (book) => {
      fulfill(book, 'fixture', ownedSale(book, buyer, original.id));
      fulfill(book, 'fixture', ownedSale(book, buyer, original.id));
    });
    expect(snapshot(buyer).inventory['salt-crate']).toBe(1);
    expect(snapshot(owner).orders.some((order) => order.item === 'salt-crate' && order.shopId === 'legacy-stall')).toBe(false);
    expect(store.change('fixture', (book) => player(book, owner, 'fixture').coins.GLASS)).toBe(53 * unit);
  });

  it('carries a free legacy listing into the Guild warehouse and pays an eligible clerk delivery to the treasury', () => {
    store.change('fixture', (book) => {
      claimStall(book, owner);
      Object.assign(book.stall!, { clerk: true, item: 'salt-crate', price: 5 });
    });
    const moved = act(owner, { type: 'migrate', id: id(), pitch: 6 });
    act(owner, { type: 'hire-clerk', period: 1, id: id() });
    expect(moved.own?.stock['salt-crate']).toBe(1);
    expect(moved.orders.find((order) => order.shopId === 'legacy-stall')).toMatchObject({ available: 1, price: 5 });
    act(owner, { type: 'freight', id: id() });
    act(owner, { type: 'deposit', id: id(), item: 'copper-ore', quantity: 4 });
    act(owner, { type: 'mandate', id: id(), mandate: { ...mandate,
      rules: [{ side: 'ask', quantity: 4, item: 'copper-ore', coin: 'GLASS', price: 2 }] } });
    const filled = act(owner, { type: 'agent', id: id() });
    expect(filled.own).toMatchObject({ available: { GLASS: 8 }, stock: { 'copper-ore': 0 } });
    expect(filled.fills[0]).toMatchObject({ side: 'bid', shopId: 'glasswind', item: 'copper-ore', quantity: 4 });
  });
});
