import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { GuildCommand, GuildMandate } from '../../src/market/guildProtocol';
import { approveGuildMandate } from './guild-agent';
import { guildPurchaseScope } from './guild-authority';
import { newBook, unit } from './book';
import { day, guildJournal, newShop } from './guild-book';
import { cancelGuildOrder, postGuildOrder } from './guild-orders';
import { readGuild } from './guild-read';
import { recordShift } from './guild-payroll';
import { validGuildCommand, validGuildMandate } from './guild-requests';
import { syncGuildVault } from './guild-runtime';
import { previewGuildOrder } from './guild-sale';

const now = 3_000_000;
const owner = 'demo-owner';
const scope = { item: 'copper-ore', coin: 'WIND', maxUnitPrice: 3 } as const;
const mandate: GuildMandate = { rules: [], budget: { WIND: 7, GLASS: 0 }, paused: false, purchaseScope: [scope] };
const terms = { type: 'bid', manual: true, item: 'copper-ore', coin: 'WIND', price: 3, quantity: 2 } as const;

function setup(mode: 'fixture' | 'testnet' = 'fixture') {
  const book = newBook();
  const journal = guildJournal(book, mode, now);
  const shop = newShop({ id: 'demo-shop', owner, name: 'Demo Market', slug: 'demo-market', agent: 'Clerk', pitch: 1,
    location: 'Pitch 1', status: 'active', vault: '0x0000000000000000000000000000000000000001',
    signer: '0x0000000000000000000000000000000000000002' });
  shop.funds.WIND = 12 * unit;
  shop.stock['rough-hide'] = 3;
  journal.shops[shop.id] = shop;
  return { book, journal, shop };
}

function approve(book: ReturnType<typeof newBook>, mode: 'fixture' | 'testnet' = 'fixture', value = mandate) {
  approveGuildMandate(book, mode, owner, { type: 'mandate', id: randomUUID(), mandate: value });
}

describe('Guild manual orders and spending authority', () => {
  it('lets a paused owner sell owned stock at a fixed price without a standing rule', () => {
    const { book } = setup();
    const listing = { type: 'list', manual: true, item: 'rough-hide', coin: 'WIND', price: 3, quantity: 2 } as const;
    const id = randomUUID();
    expect(postGuildOrder(book, 'fixture', owner, { ...listing, id }, now)).toMatchObject({ price: 3, remaining: 2 });
    expect(postGuildOrder(book, 'fixture', owner, { ...listing, id }, now)).toMatchObject({ remaining: 2 });
    expect(() => postGuildOrder(book, 'fixture', owner, { ...listing, id: randomUUID() }, now)).toThrow('unlisted stock');
  });

  it('separates funded cash, reserved cash and remaining approved spend and releases an unused bid', () => {
    const { book } = setup();
    expect(() => postGuildOrder(book, 'fixture', owner, { ...terms, id: randomUUID() }, now)).toThrow('Approve clerk spending');
    approve(book);
    const id = randomUUID();
    postGuildOrder(book, 'fixture', owner, { ...terms, id }, now);
    expect(readGuild(book, 'fixture', owner, now).own).toMatchObject({ funded: { WIND: 12 }, available: { WIND: 6 },
      reserved: { WIND: 6 }, authority: { approved: { WIND: 7 }, remaining: { WIND: 1 }, items: [scope], available: true } });
    expect(() => postGuildOrder(book, 'fixture', owner, { ...terms, id: randomUUID(), quantity: 1 }, now)).toThrow(/budget/i);
    cancelGuildOrder(book, 'fixture', owner, { type: 'cancel', id: randomUUID(), orderId: id });
    expect(readGuild(book, 'fixture', owner, now).own).toMatchObject({ available: { WIND: 12 }, reserved: { WIND: 0 },
      authority: { remaining: { WIND: 7 } } });
  });

  it('requires exact scoped coin and price and preserves historical bid permissions', () => {
    const { book, shop } = setup();
    approve(book, 'fixture', { paused: false, budget: mandate.budget,
      rules: [{ side: 'bid', item: 'copper-ore', coin: 'WIND', price: 2, quantity: 2 }] });
    expect(guildPurchaseScope(shop, 'copper-ore', 'WIND')).toMatchObject({ maxUnitPrice: 2 });
    expect(() => postGuildOrder(book, 'fixture', owner, { ...terms, id: randomUUID() }, now)).toThrow('approved 2 WIND');
    expect(() => postGuildOrder(book, 'fixture', owner, { ...terms, id: randomUUID(), coin: 'GLASS', price: 2 }, now)).toThrow('in GLASS');
    approve(book);
    recordShift(shop, { type: 'hire-clerk', period: 1, id: randomUUID() }, now);
    expect(postGuildOrder(book, 'fixture', owner, { ...terms, manual: undefined, id: randomUUID() }, now)).toMatchObject({ quantity: 2 });
  });

  it('uses confirmed vault cash and authority and denies expired or reduced authority', () => {
    const { book } = setup('testnet');
    approve(book, 'testnet');
    const verified = { block: '42', paused: false, cash: { WIND: 9 * unit, GLASS: 0 },
      remaining: { WIND: 5 * unit, GLASS: 0 }, deadlines: { WIND: now + day, GLASS: 0 } };
    syncGuildVault(book, owner, { WIND: 12n * BigInt(unit), GLASS: 0n }, 42n, verified);
    expect(readGuild(book, 'testnet', owner, now).own).toMatchObject({ funded: { WIND: 12 }, available: { WIND: 9 },
      reserved: { WIND: 3 }, authority: { remaining: { WIND: 5 }, expiresAt: now + day, available: true } });
    expect(() => postGuildOrder(book, 'testnet', owner, { ...terms, id: randomUUID() }, now)).toThrow(/budget/i);
    expect(readGuild(book, 'testnet', owner, now + day).own?.authority).toMatchObject({ available: false, remaining: { WIND: 0 } });
    syncGuildVault(book, owner, { WIND: 1n, GLASS: 0n }, 41n, { ...verified, block: '41' });
    expect(readGuild(book, 'testnet', owner, now).own?.funded.WIND).toBe(12);
  });

  it('previews an observed price in the selected currency without reserving resources', () => {
    const { book, journal } = setup();
    const request: Extract<GuildCommand, { type: 'preview-order' }> = { type: 'preview-order', side: 'ask', item: 'copper-ore', coin: 'GLASS', quantity: 4 };
    const before = Object.keys(journal.orders);
    expect(previewGuildOrder(book, 'fixture', owner, request, now)).toMatchObject({ price: 3, total: 12,
      basis: { kind: 'active-ask' }, coin: 'GLASS' });
    expect(previewGuildOrder(book, 'fixture', owner, { ...request, coin: 'WIND' }, now)).toMatchObject({ price: null, total: null });
    expect(Object.keys(journal.orders)).toEqual(before);
  });

  it('validates manual order inputs and rejects duplicates or invalid caps in a scope', () => {
    expect(validGuildMandate(mandate)).toBe(true);
    expect(validGuildMandate({ ...mandate, purchaseScope: [scope, scope] })).toBe(false);
    expect(validGuildMandate({ ...mandate, purchaseScope: [{ ...scope, maxUnitPrice: 101 }] })).toBe(false);
    expect(validGuildCommand({ ...terms, id: randomUUID() })).toBe(true);
    expect(validGuildCommand({ ...terms, id: randomUUID(), manual: false })).toBe(false);
  });
});
