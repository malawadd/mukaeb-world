import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OperationStore } from '../integrations/store';
import { guildOpenWards, guildWardCount, guildWardName, guildWardOf, guildWardPitches } from '../../src/market/guildPitches';
import { player, unit } from './book';
import { day, guildJournal } from './guild-book';
import { readGuild } from './guild-read';
import { refundRegistration, stageRegistration } from './guild-registration';
import { validGuildCommand } from './guild-requests';
import { executeGuildAction } from './guild-runtime';
import { GuildService } from './guild-service';
import { MarketStore } from './store';

const license = (pitch: number) => ({ type: 'license' as const, id: randomUUID(), name: `Ward trader ${pitch}`, pitch });
const appearance = () => ({ type: 'appearance' as const, id: randomUUID(), decor: 'pottery' as const, outfit: 'porter' as const });

describe('Guild ward addresses', () => {
  it('refreshes projected views after local and cross-connection writes, isolating each caller’s snapshot', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mukaeb-ward-readers-'));
    const path = join(dir, 'market.sqlite');
    const reader = new MarketStore(path, 'wards');
    const writer = new MarketStore(path, 'wards');
    const journal = new OperationStore(':memory:');
    try {
      const guild = new GuildService(reader, journal, { testnet: false, origin: 'http://localhost' });
      expect(guild.snapshot('owner', 'fixture').own).toBeNull();
      writer.change('fixture', (book) => {
        player(book, 'owner', 'fixture').coins.GLASS = 10 * unit;
        executeGuildAction(book, 'fixture', 'owner', license(7));
      });
      const before = guild.snapshot('owner', 'fixture');
      before.own!.stock['copper-ore'] = 81;
      expect(guild.snapshot('owner', 'fixture').own!.stock['copper-ore']).toBeUndefined();
      reader.change('fixture', (book) => executeGuildAction(book, 'fixture', 'owner', appearance()));
      reader.change('fixture', (book) => executeGuildAction(book, 'fixture', 'owner', { type: 'hire-clerk', id: randomUUID(), period: 1 }));
      const publicView = guild.snapshot('visitor', 'fixture').shops.find(({ pitch }) => pitch === 7)!;
      expect(publicView).toMatchObject({
        mine: false, appearance: { outfit: 'porter', decor: 'pottery' },
      });
      for (const field of ['payroll', 'owner', 'stock', 'funds', 'mandate', 'registrationId', 'vaultAuthority', 'clerkGoalId']) {
        expect(Object.hasOwn(publicView, field)).toBe(false);
      }
      expect(guild.snapshot('owner', 'fixture').own?.payroll?.last?.period).toBe(1);
    } finally {
      reader.close();
      writer.close();
      await journal.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('licenses 360 individual merchants and clerks and restores their original addresses after reopening SQLite', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mukaeb-wards-'));
    const file = join(dir, 'market.sqlite');
    let store = new MarketStore(file, 'wards');
    try {
      for (let pitch = 1; pitch <= 360; pitch++) {
        const owner = `fixture:trader-${pitch}`;
        store.change('fixture', (book) => {
          player(book, owner, 'fixture').coins.GLASS = 10 * unit;
          executeGuildAction(book, 'fixture', owner, license(pitch));
        });
      }
      const owner = 'fixture:trader-257';
      const dress = appearance();
      const first = store.change('fixture', (book) => {
        executeGuildAction(book, 'fixture', owner, dress);
        executeGuildAction(book, 'fixture', owner, { type: 'freight', id: randomUUID() });
        executeGuildAction(book, 'fixture', owner, { type: 'deposit', id: randomUUID(), item: 'copper-ore', quantity: 3 });
        return readGuild(book, 'fixture', owner);
      });
      store.close();
      store = new MarketStore(file, 'wards');
      const restored = store.read('fixture', (book) => readGuild(book, 'fixture', owner));
      const traders = restored.shops.filter((shop) => shop.pitch !== null);
      expect(new Set(traders.map((shop) => shop.pitch)).size).toBe(360);
      expect(new Set(traders.map((shop) => shop.agent)).size).toBe(360);
      expect(restored.own).toEqual(first.own);
      expect(restored.own).toMatchObject({ pitch: 257, appearance: { outfit: 'porter', decor: 'pottery' }, stock: { 'copper-ore': 3 } });
      expect(guildWardPitches(guildWardOf(257))).toContain(257);
      expect(guildWardCount(restored.shops)).toBe(61);
      expect(guildWardName(5)).toBe('Glassworks 2');
      expect(() => store.change('fixture', (book) => executeGuildAction(book, 'fixture', 'fixture:visitor', dress))).toThrow(/stall/i);
      expect(() => store.change('fixture', (book) => executeGuildAction(book, 'fixture', 'fixture:trader-258', dress))).toThrow(/assigned/i);
      expect(() => store.change('fixture', (book) => executeGuildAction(book, 'fixture', 'fixture:visitor', license(257)))).toThrow(/taken/i);
      expect(validGuildCommand({ ...dress, shopId: restored.own?.id })).toBe(false);
      expect(validGuildCommand({ ...dress, outfit: 'unknown' })).toBe(false);
      expect(validGuildCommand(dress)).toBe(true);

      for (const pitch of guildWardPitches(43)) {
        store.change('fixture', (book) => executeGuildAction(book, 'fixture', `fixture:trader-${pitch}`,
          { type: 'pack-stall', id: randomUUID() }));
      }
      const packed = store.read('fixture', (book) => readGuild(book, 'fixture', owner));
      expect(guildOpenWards(packed.shops)).not.toContain(43);
      expect(guildOpenWards(packed.shops)).toContain(44);
      expect(packed.own).toMatchObject({ packed: true, pitch: 257, stock: { 'copper-ore': 3 } });
      const listing = { type: 'list', id: randomUUID(), item: 'copper-ore', coin: 'GLASS', price: 1, quantity: 1, manual: true } as const;
      expect(() => store.change('fixture', (book) => executeGuildAction(book, 'fixture', owner, listing))).toThrow(/packed/);
      store.change('fixture', (book) => executeGuildAction(book, 'fixture', owner, { type: 'reopen-stall', id: randomUUID() }));
      store.change('fixture', (book) => executeGuildAction(book, 'fixture', owner, listing));
      expect(() => store.change('fixture', (book) => executeGuildAction(book, 'fixture', owner,
        { type: 'pack-stall', id: randomUUID() }))).toThrow(/Close open orders/);
      const reopened = store.read('fixture', (book) => readGuild(book, 'fixture', owner));
      expect(guildOpenWards(reopened.shops)).toContain(43);
      expect(reopened.own).toMatchObject({ id: first.own!.id, pitch: 257, appearance: first.own!.appearance, stock: first.own!.stock });
    } finally {
      store.close();
      rmSync(dir, { recursive: true, force: true });
    }
  }, 30_000);

  it('opens wards for pending licenses and releases only unused capacity as refunds settle', () => {
    const store = new MarketStore(':memory:', 'refund-wards');
    try {
      store.change('testnet', (book) => {
        const now = Date.now();
        const register = (pitch: number) => stageRegistration(book, 'testnet', `owner-${pitch}`, license(pitch), now);
        const count = () => guildWardCount(Object.values(guildJournal(book, 'testnet').shops));
        const claims = Array.from({ length: 19 }, (_, index) => register(index + 1));
        expect(count()).toBe(5);
        const distant = register(30);
        for (const { owner, id } of claims) refundRegistration(book, owner, id, now + day);
        expect(count()).toBe(5);
        expect(readGuild(book, 'testnet', 'owner-30').own).toMatchObject({ id: distant.id, pitch: 30 });
        refundRegistration(book, distant.owner, distant.id, now + day);
        expect(count()).toBe(4);
        expect(() => register(30)).toThrow(/open Guild ward/);
        expect(() => register(65_533)).toThrow(/open Guild ward/);
      });
    } finally { store.close(); }
  });
});
