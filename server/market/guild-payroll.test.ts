import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { clerkShiftMs, type GuildCommand } from '../../src/market/guildProtocol';
import { player, unit } from './book';
import { guildJournal, newShop } from './guild-book';
import { requireClerkShift } from './guild-payroll';
import { validGuildCommand } from './guild-requests';
import { executeGuildAction, readGuild } from './guild-runtime';
import { MarketStore } from './store';

const now = 1_800_000_000_000;
const owner = 'fixture:employer';
const hire = (period = 1) => ({ type: 'hire-clerk', period, id: randomUUID() }) as const;
const listing = { type: 'list', item: 'copper-ore', coin: 'GLASS', price: 3, quantity: 1 } as const;

function setup() {
  const store = new MarketStore(':memory:', 'payroll');
  store.change('fixture', (book) => {
    const guild = guildJournal(book, 'fixture', now);
    const shop = guild.shops.workshop = newShop({ id: 'workshop', owner, name: 'Workshop', slug: 'workshop',
      agent: 'Copper Clerk', pitch: 1, location: 'Pitch 1', status: 'active' });
    shop.stock['copper-ore'] = 6;
    shop.mandate = { paused: false, rules: [{ ...listing, side: 'ask', quantity: 4 }], budget: { WIND: 0, GLASS: 0 } };
  });
  const command = (action: GuildCommand, at = now, employer = owner) => store.change('fixture',
    (book) => executeGuildAction(book, 'fixture', employer, action, at));
  const purse = () => store.read('fixture', (book) => player(book, owner, 'fixture').coins.WIND / unit);
  const view = (at = now) => store.read('fixture', (book) => readGuild(book, 'fixture', owner, at).own!);
  return { store, command, purse, view };
}

describe('Guild clerk salary', () => {
  it('requires the paid shift for delegation, keeps manual sales available and handles pause without charging twice', () => {
    const { store, command, purse, view } = setup();
    try {
      const pay = hire();
      expect(() => command({ ...listing, id: randomUUID() })).toThrow(/paid shift/);
      command({ ...listing, manual: true, id: randomUUID() });
      expect(() => command(pay, now, 'fixture:stranger')).toThrow(/stall/);
      expect(purse()).toBe(40);
      command(pay);
      command(pay);
      expect(() => command(hire())).toThrow(/new shift/);
      expect(purse()).toBe(39);
      expect(view().payroll).toMatchObject({ totalPaid: 1, paused: false, last: { id: pay.id, wage: 1, startedAt: now, endsAt: now + clerkShiftMs } });
      const order = { ...listing, id: randomUUID() };
      command(order);
      command({ type: 'pause-shift', id: randomUUID(), period: 1 });
      expect(() => command({ ...listing, id: randomUUID() })).toThrow(/Resume the paid/);
      command(order);
      command({ type: 'resume-shift', id: randomUUID(), period: 1 });
      command({ ...listing, id: randomUUID() });
      expect(() => command({ ...listing, id: randomUUID() }, now + clerkShiftMs)).toThrow(/paid shift/);
      command(pay, now + 6 * clerkShiftMs);
      expect(purse()).toBe(39);
      command(hire(2), now + 6 * clerkShiftMs);
      expect(view().payroll).toMatchObject({ totalPaid: 2, last: { period: 2, startedAt: now + 6 * clerkShiftMs } });
      expect(purse()).toBe(38);
      expect(store.read('fixture', (book) => readGuild(book, 'fixture', 'fixture:stranger').shops.find(({ id }) => id === 'workshop'))).not.toHaveProperty('payroll');
    } finally { store.close(); }
  });

  it('rolls back insufficient wages and rejects client-supplied rates or malformed periods', () => {
    const { store, command, view } = setup();
    try {
      store.change('fixture', (book) => { player(book, owner, 'fixture').coins.WIND = 0; });
      const action = hire();
      expect(validGuildCommand(action)).toBe(true);
      expect(validGuildCommand({ ...action, wage: 0 })).toBe(false);
      expect(validGuildCommand({ ...action, period: 1.5 })).toBe(false);
      expect(() => command(action)).toThrow(/1 WIND/);
      expect(view().payroll).toBeUndefined();
      store.change('fixture', (book) => { player(book, owner, 'fixture').coins.WIND = unit; });
      command(action);
      expect(view().payroll?.last?.id).toBe(action.id);
      expect(() => store.read('fixture', (book) => requireClerkShift(book.guild!.shops.glasswind, now))).not.toThrow();
    } finally { store.close(); }
  });
});
