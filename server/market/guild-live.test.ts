import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GuildMandate } from '../../src/market/guildProtocol';
import type { MarketHex } from '../../src/market/protocol';
import { approveGuildMandate } from './guild-agent';
import { guildJournal } from './guild-book';
import { confirmGuildFill, issueGuildFill, releaseGuildFill, reserveGuildFill } from './guild-fills';
import { confirmGuildBid, confirmGuildCancel, postGuildOrder, cancelGuildOrder } from './guild-orders';
import { readGuild } from './guild-read';
import { recordShift } from './guild-payroll';
import { activateRegistration, stageRegistration } from './guild-registration';
import { executeGuildAction, syncGuildVault } from './guild-runtime';
import { MarketStore } from './store';

const owner = '0x0000000000000000000000000000000000000001';
const buyer = '0x0000000000000000000000000000000000000002';
const third = '0x0000000000000000000000000000000000000003';
const vault = '0x0000000000000000000000000000000000000004';
const buyerVault = '0x0000000000000000000000000000000000000005';
const signer = '0x0000000000000000000000000000000000000006';
const hash = (character: string) => `0x${character.repeat(64)}` as MarketHex;
const proof = { reference: hash('a'), url: 'https://sepolia.etherscan.io/tx/proof' };
const now = Date.UTC(2026, 11, 6);
const later = now + 6 * 60_000;
const mandate: GuildMandate = { paused: false, budget: { WIND: 0, GLASS: 20 }, rules: [
  { side: 'bid', item: 'rough-hide', price: 2, quantity: 10, coin: 'GLASS' },
  { side: 'ask', item: 'copper-ore', price: 1, quantity: 8, coin: 'GLASS' },
  { side: 'ask', item: 'rough-hide', price: 1, quantity: 8, coin: 'GLASS' },
] };

describe('Guild live journal boundaries', () => {
  let store: MarketStore;

  function activate(who: string, recipient: MarketHex, pitch: number) {
    return store.change('testnet', (book) => {
      const id = randomUUID();
      const name = pitch === 1 ? 'Copper Dune' : 'Amber Shelf';
      stageRegistration(book, 'testnet', who, { id, name, pitch }, now);
      const shop = activateRegistration(book, 'testnet', who, id, { ens: `${id}.eth`, clerkEns: `clerk.${id}.eth`,
        vault: recipient, signer, receipts: [proof] });
      recordShift(shop, { type: 'hire-clerk', period: 1, id: randomUUID() }, now);
      return shop;
    });
  }

  beforeEach(() => {
    store = new MarketStore(':memory:', 'caravan-exchange');
    activate(owner, vault, 1);
    store.change('testnet', (book) => {
      executeGuildAction(book, 'testnet', owner, { id: randomUUID(), type: 'freight' }, now);
      executeGuildAction(book, 'testnet', owner, { id: randomUUID(), type: 'deposit', item: 'copper-ore', quantity: 8 }, now);
      approveGuildMandate(book, 'testnet', owner, { id: randomUUID(), type: 'mandate', mandate });
      syncGuildVault(book, owner, { WIND: 0n, GLASS: 20_000_000n }, 20n);
    });
  });
  afterEach(() => store.close());

  it('holds issued stock past local expiry, binds the wallet and pays the simulated receipt once', () => {
    const ask = { type: 'list', id: randomUUID(), item: 'copper-ore', quantity: 8, coin: 'GLASS', price: 2 } as const;
    const sale = { id: randomUUID(), orderId: ask.id, quantity: 4 };
    store.change('testnet', (book) => postGuildOrder(book, 'testnet', owner, ask, now));
    store.change('testnet', (book) => reserveGuildFill(book, 'testnet', buyer, sale, now));
    expect(() => store.change('testnet', (book) => issueGuildFill(book, buyer, sale.id, third, now))).toThrow(/recipient/);
    store.change('testnet', (book) => issueGuildFill(book, buyer, sale.id, vault, now));
    const held = store.change('testnet', (book) => readGuild(book, 'testnet', buyer, later));
    expect(held.orders.find((order) => order.id === ask.id)?.available).toBe(4);
    expect(() => store.change('testnet', (book) => confirmGuildFill(book, 'testnet', buyer, sale.id, undefined, later))).toThrow(/Verify/);
    expect(() => store.change('testnet', (book) => confirmGuildFill(book, 'testnet', third, sale.id, proof, later))).toThrow(/another/);
    store.change('testnet', (book) => confirmGuildFill(book, 'testnet', buyer, sale.id, proof, later));
    store.change('testnet', (book) => confirmGuildFill(book, 'testnet', buyer, sale.id, proof, later));
    const competing = { id: randomUUID(), orderId: ask.id, quantity: 4 };
    store.change('testnet', (book) => {
      reserveGuildFill(book, 'testnet', third, competing, later);
      issueGuildFill(book, third, competing.id, vault, later);
    });
    expect(() => store.change('testnet', (book) => confirmGuildFill(book, 'testnet', third, competing.id, proof, later))).toThrow(/already settled/);
    const status = store.change('testnet', (book) => readGuild(book, 'testnet', buyer, later));
    expect(status.inventory['copper-ore']).toBe(4);
    expect(status.fills).toHaveLength(1);
  });

  it('publishes only verified bids, enforces pause and routes a shop’s test payout to its own vault', () => {
    const bid = { type: 'bid', id: randomUUID(), item: 'rough-hide', quantity: 10, coin: 'GLASS', price: 2 } as const;
    store.change('testnet', (book) => postGuildOrder(book, 'testnet', owner, bid, now));
    expect(store.change('testnet', (book) => readGuild(book, 'testnet', buyer, now)).orders.find((row) => row.id === bid.id)).toBeUndefined();
    store.change('testnet', (book) => confirmGuildBid(book, owner, bid.id, 21n));
    activate(buyer, buyerVault, 2);
    store.change('testnet', (book) => {
      executeGuildAction(book, 'testnet', buyer, { id: randomUUID(), type: 'freight' }, now);
      executeGuildAction(book, 'testnet', buyer, { id: randomUUID(), type: 'deposit', item: 'rough-hide', quantity: 4 }, now);
      approveGuildMandate(book, 'testnet', buyer, { id: randomUUID(), type: 'mandate', mandate });
      approveGuildMandate(book, 'testnet', owner, { id: randomUUID(), type: 'mandate', mandate: { ...mandate, paused: true } });
    });
    const delivery = { id: randomUUID(), orderId: bid.id, quantity: 3, fromShop: true };
    expect(() => store.change('testnet', (book) => reserveGuildFill(book, 'testnet', buyer, delivery, now))).toThrow(/paused/);
    store.change('testnet', (book) => {
      approveGuildMandate(book, 'testnet', owner, { id: randomUUID(), type: 'mandate', mandate });
      reserveGuildFill(book, 'testnet', buyer, delivery, now);
      expect(issueGuildFill(book, buyer, delivery.id, buyerVault, now).payment?.recipient).toBe(buyerVault);
    });
    expect(store.change('testnet', (book) => readGuild(book, 'testnet', buyer, now)).own?.stock['rough-hide']).toBe(1);
    expect(() => store.change('testnet', (book) => releaseGuildFill(book, buyer, delivery.id, now))).toThrow(/still settle/);
    store.change('testnet', (book) => confirmGuildFill(book, 'testnet', buyer, delivery.id, proof, later));
    const cancel = { id: randomUUID(), type: 'cancel', orderId: bid.id } as const;
    store.change('testnet', (book) => cancelGuildOrder(book, 'testnet', owner, cancel));
    expect(store.change('testnet', (book) => readGuild(book, 'testnet', owner, later)).own?.reserved.GLASS).toBe(14);
    store.change('testnet', (book) => confirmGuildCancel(book, owner, bid.id, cancel.id));
    expect(store.change('testnet', (book) => readGuild(book, 'testnet', owner, later)).own?.reserved.GLASS).toBe(0);
    expect(store.change('testnet', (book) => guildJournal(book, 'testnet').shops[bid.id])).toBeUndefined();
  });
});
