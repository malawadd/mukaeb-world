import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newBook, offerSale, unit, type MarketBook } from './book';
import { guildJournal, newShop } from './guild-book';
import { reserveGuildFill } from './guild-fills';
import { postGuildOrder, reservedFunds } from './guild-orders';
import { readGuild } from './guild-read';
import { parseMarket } from './requests';
import { MarketStore } from './store';
import { advanceWorld, expedite, runWorld, worldSnapshot } from './world-economy';
import { goods, inputs, interval, lanes } from './world-routes';
import { updateWindscarFreight } from './windscar-freight';
import { freightReply } from './world-dialogue';

const start = 1_800_000_000_000;
const mode = 'fixture';
const store = () => new MarketStore(':memory:', 'world-test');
const tick = (book: MarketBook, index: number) => advanceWorld(book, start + index * interval);
const read = (book: MarketBook, index: number) => worldSnapshot(book, start + index * interval)!;

afterEach(() => vi.useRealTimers());

describe('Windscar regional economy', () => {
  it('runs without visitors and accounts for every delivered material, filter and coin', () => {
    const book = newBook();
    const guild = guildJournal(book, mode, start);
    const initial = Object.fromEntries(inputs.map(item => [item, guild.shops[lanes[item].shopId].stock[item]!]));
    const salt = book.stock['salt-crate'];
    const coinTotal = (coin: 'WIND' | 'GLASS') => Object.values(guild.shops)
      .reduce((sum, shop) => sum + shop.funds[coin], book.world!.treasury[coin]);
    tick(book, 0);
    const balances = [coinTotal('WIND'), coinTotal('GLASS')];
    const roads = new Set<string>();
    for (let i = 1; i <= 360; i++) {
      tick(book, i);
      roads.add(read(book, i).weather);
      const routes = book.world!.routes;
      for (const item of inputs) {
        const shop = guild.shops[lanes[item].shopId];
        expect(initial[item] + routes[item].delivered).toBe((shop.stock[item] ?? 0)
          + (guild.shops.glasswind.stock[item] ?? 0) + routes[item].consumed);
      }
      const filters = routes['storm-filter'];
      expect(routes['rough-hide'].consumed).toBe(book.stock['storm-filter'] + (filters.shipment?.quantity ?? 0) + filters.consumed);
      expect(routes['copper-ore'].consumed).toBe(routes['rough-hide'].consumed * 2);
      expect(routes['glass-sand'].consumed).toBe(routes['copper-ore'].consumed);
      expect(salt + routes['salt-crate'].delivered).toBe(book.stock['salt-crate'] + routes['salt-crate'].consumed);
      for (const shop of Object.values(guild.shops)) {
        const held = reservedFunds(guild, shop.id, mode, start + i * interval);
        expect(shop.funds.GLASS).toBeGreaterThanOrEqual(held.GLASS);
        expect(shop.funds.WIND).toBeGreaterThanOrEqual(held.WIND);
      }
    }
    expect(roads.size).toBe(3);
    expect([coinTotal('WIND'), coinTotal('GLASS')]).toEqual(balances);
    expect(book.players).toEqual({});
    expect(Object.keys(guild.fills)).toHaveLength(0);
    for (const item of goods) {
      expect(book.world!.routes[item].delivered).toBeGreaterThan(0);
      expect(book.world!.routes[item].consumed).toBeGreaterThan(0);
    }
    expect(book.world!.events.length).toBeLessThanOrEqual(48);
  });

  it('advances once with concurrent timers, survives a restart and keeps Testnet isolated', () => {
    vi.useFakeTimers();
    const db = store();
    let now = start;
    const clock = () => now;
    const first = runWorld(db, clock);
    const second = runWorld(db, clock);
    now += interval;
    vi.advanceTimersByTime(interval);
    first(); second();
    expect(db.read(mode, book => book.world?.sequence)).toBe(2);
    expect(db.read('testnet', book => book)).toEqual(newBook());
    const before = db.read(mode, book => book);
    runWorld(db, clock)();
    expect(db.read(mode, book => book)).toEqual(before);
    now += 86_400_000;
    runWorld(db, clock)();
    expect(db.read(mode, book => book.world?.sequence)).toBe(8);
    db.close();
  });

  it('accepts priority passage once at the right district and only credits a received shipment once', () => {
    const book = newBook();
    tick(book, 0);
    tick(book, 2);
    const cargo = book.world!.routes['salt-crate'].shipment!;
    const now = start + 2 * interval;
    const cmd = { type: 'expedite-shipment', item: 'salt-crate', shipmentId: cargo.id, district: 'flats' } as const;
    expect(parseMarket({ mode, command: cmd })).toBeTruthy();
    expect(parseMarket({ mode, command: { ...cmd, price: 0 } })).toBeNull();
    expect(() => expedite(book, { ...cmd, district: 'spring' }, now)).toThrow(/does not stop/);
    expect(() => expedite(book, { ...cmd, shipmentId: randomUUID() }, now)).toThrow(/moved on/);
    const original = cargo.arrivesAt;
    expedite(book, cmd, now);
    expedite(book, { ...cmd, district: 'east' }, now);
    expect(cargo.arrivesAt).toBe(now + (original - now) / 2);
    tick(book, 4);
    tick(book, 4);
    expect(book.world!.routes['salt-crate'].delivered).toBe(cargo.quantity);
    expect(() => expedite(book, cmd, start + 4 * interval)).toThrow(/moved on/);
    expect(book.guild!.worldHistory!.recent.filter(f => f.id === cargo.id)).toHaveLength(1);
  });

  it('pays a fair player listing, leaving the expensive shop untouched', () => {
    const book = newBook();
    const guild = guildJournal(book, mode, start);
    for (const [name, price] of [['Amber', 3], ['Linen', 10]] as const) {
      const shop = guild.shops[name] = newShop({ id: name, slug: name, name, agent: 'Mira', pitch: price, owner: name,
        status: 'active', location: 'Court' });
      shop.stock['salt-crate'] = 2;
      postGuildOrder(book, mode, name, { type: 'list', manual: true, id: randomUUID(), item: 'salt-crate',
        coin: 'WIND', price, quantity: 2 }, start);
    }
    tick(book, 0); tick(book, 1); tick(book, 1);
    expect(guild.shops.Amber.funds.WIND).toBe(3 * unit);
    expect(guild.shops.Amber.stock['salt-crate']).toBe(1);
    expect(guild.shops.Linen.stock['salt-crate']).toBe(2);
    const view = readGuild(book, mode, 'Amber', start + interval);
    expect(view.ownFills).toMatchObject([
      { sellerName: 'Amber', buyerName: 'West Spring kitchens', quantity: 1, price: 3 },
    ]);
    expect(view.volume.find(v => v.item === 'salt-crate' && v.coin === 'WIND')).toMatchObject({
      units15m: 1, units24h: 1, units7d: 1, lastPrice: 3,
    });
  });

  it('explains actual cargo, demand and shelf prices without making up an ETA on Testnet', () => {
    const book = newBook();
    tick(book, 0);
    tick(book, 2);
    const world = read(book, 2);
    const ask = (text: string) => freightReply(world, 'windscar', text);
    const salt = world.routes.find(r => r.item === 'salt-crate')!;
    expect(ask('When does the next shipment arrive?')).toContain('30 seconds');
    expect(ask('Where do you get the salt from?')).toContain('Glasswind salt pans');
    expect(ask('Who buys this?')).toBe(salt.use);
    expect(ask('Why did your price go up?')).toContain(salt.reason);
    expect(ask('Where does the copper come from?')).toContain('Northwatch');
    expect(ask('Can I buy salt?')).toBeUndefined();
    expect(freightReply(undefined, 'windscar', 'When is the next shipment?')).toBeUndefined();
  });

  it('protects buyer holds and exact checkout prices while prices and stock move', () => {
    const book = newBook();
    const guild = guildJournal(book, mode, start);
    const ask = guild.orders['opening-lot-copper-factor'];
    const hold = { id: randomUUID(), orderId: ask.id, quantity: ask.remaining, expectedPrice: ask.price };
    reserveGuildFill(book, mode, 'one', hold, start);
    const offer = offerSale(book, 'two', 'windscar', 'provisioner', start);
    for (let i = 0; i < 12; i++) tick(book, i);
    expect(ask.remaining).toBeGreaterThanOrEqual(hold.quantity);
    expect(ask.price).toBe(hold.expectedPrice);
    expect(offerSale(book, 'two', 'windscar', 'provisioner', start + 120_000)).toEqual(offer);
    const sale = offerSale(book, 'three', 'windscar', 'provisioner', start + 120_000);
    expect(sale.price).toBe(book.world!.routes['salt-crate'].price);
    expect(() => reserveGuildFill(book, mode, 'buyer', { ...hold, id: randomUUID(), quantity: 1,
      expectedPrice: 100 }, start + 121_000)).toThrow(/price changed/);
  });

  it('posts a player’s real salt delivery to the board once', () => {
    const book = newBook();
    tick(book, 0);
    const player = 'fixture:courier';
    const id = updateWindscarFreight(book, player, { type: 'accept' }).shipment!.id;
    for (const type of ['pack', 'weigh', 'receive', 'receive'] as const) updateWindscarFreight(book, player, { type, id });
    const view = readGuild(book, mode, player, start);
    expect(view.fills.filter(f => f.id === id)).toMatchObject([{ buyerName: 'Windscar Provisioner', price: 3 }]);
    expect(book.world!.routes['salt-crate'].delivered).toBe(1);
    expect(book.players[player].coins.WIND).toBe(43 * unit);
  });
});
