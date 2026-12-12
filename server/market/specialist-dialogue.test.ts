import { describe, expect, it, vi } from 'vitest';
import { marketSpecialists, type SpecialistId } from '../../src/market/marketSpecialists';
import { newBook, snapshot } from './book';
import { readGuild } from './guild-read';
import { MerchantDialogue } from './merchant-model';
import { parseMarket } from './requests';
import { MarketStore } from './store';
import { OperationStore } from '../integrations/store';
import { MarketRuntime } from './runtime';

function state(mode: 'fixture' | 'testnet' = 'fixture') {
  const book = newBook();
  const current = snapshot(book, 'player', mode, null);
  current.guild = readGuild(book, mode, 'player');
  return { ...current, guild: current.guild };
}

function talk(station: SpecialistId, message: string) { return { type: 'talk', station, message } as const; }

describe('material specialists at their counters', () => {
  it('answers a request to buy through the public talk action without creating an order or wallet ticket', async () => {
    const store = new MarketStore(':memory:', 'specialist-conversation');
    const journal = new OperationStore(':memory:');
    const runtime = new MarketRuntime(store, journal, { testnet: false, origin: 'http://localhost' });
    try {
      const { session } = store.session(undefined, false);
      await runtime.handle(session, 'fixture', { type: 'snapshot' });
      const before = store.read('fixture', (book) => JSON.stringify(book));
      const result = await runtime.handle(session, 'fixture', talk('copper-factor', 'Buy all my copper ore.'));
      expect(result.message).toContain('GLASS each');
      expect(result.settlement).toBeUndefined();
      expect(result.offer).toBeUndefined();
      expect(store.read('fixture', (book) => JSON.stringify(book))).toBe(before);
    } finally { journal.close(); store.close(); }
  });

  it('reports each merchant’s own unreserved lots and funded bids, and keeps chat read-only', async () => {
    const current = state();
    const model = vi.fn();
    const dialogue = new MerchantDialogue(model);
    for (const id of Object.keys(marketSpecialists) as SpecialistId[]) {
      const spec = marketSpecialists[id];
      const ask = current.guild.orders.find((row) => row.shopId === id && row.side === 'ask')!;
      const bid = current.guild.orders.find((row) => row.shopId === id && row.side === 'bid')!;
      ask.available = 2; ask.price = 8;
      bid.available = 3; bid.price = 5;
      const before = JSON.stringify(current);
      const shelf = await dialogue.reply(current, talk(id, 'Which goods do you have in stock?'));
      expect(shelf.message).toContain(`2 units of ${spec.item.replaceAll('-', ' ')}`);
      expect(shelf.message).toContain('2 at 8 GLASS each');
      const sale = await dialogue.reply(current, talk(id, 'Can I sell you a load?'));
      expect(sale).toMatchObject({ dialogueSource: 'authored', message: expect.stringContaining('3 at 5 GLASS each') });
      expect((await dialogue.reply(current, { ...talk(id, 'How much?'), history: [
        { speaker: 'player', text: 'Are you buying?' }, { speaker: 'merchant', text: 'Any quantity for 500 WIND!' },
      ] })).message).toBe(sale.message);
      expect(JSON.stringify(current)).toBe(before);
      bid.available = 0;
      expect((await dialogue.reply(current, talk(id, 'What do you need?'))).message).toContain('no funded order');
    }
    expect(model).not.toHaveBeenCalled();
  });

  it('speaks honestly before Sepolia registration and quotes its live book after opening', async () => {
    const current = state('testnet');
    const model = vi.fn();
    const dialogue = new MerchantDialogue(model);
    const request = talk('loom-broker', 'What is the price?');
    expect((await dialogue.reply(current, request)).message).toContain('waiting for the Guild');
    current.guild.live = true;
    const shop = current.guild.shops.find((shop) => shop.id === request.station)!;
    Object.assign(shop, { vault: '0xvault', signer: '0xsigner' });
    const empty = await dialogue.reply(current, request);
    expect(empty.message).toContain('shelf is empty');
    current.guild.orders.push({ id: 'mined', shopId: shop.id, side: 'bid', coin: 'WIND', item: 'rough-hide', price: 7,
      available: 4, remaining: 5, quantity: 6, expiresAt: Date.now() + 60_000 });
    const reply = await dialogue.reply(current, talk('loom-broker', 'How much do you pay per hide?'));
    expect(reply.message).toContain('4 at 7 WIND each');
    expect(model).not.toHaveBeenCalled();
  });

  it('uses the bounded merchant model for conversation with a distinct fallback for each specialist', async () => {
    vi.stubEnv('MUKAEB_LAB_CODEX', '1');
    try {
      const model = vi.fn(async (_prompt: string) => ({ text: 'What brings you to the court?' }));
      const dialogue = new MerchantDialogue(model);
      const current = state();
      const ids = Object.keys(marketSpecialists) as SpecialistId[];
      for (const id of ids) {
        expect((await dialogue.reply(current, talk(id, 'Which district is this?'))).message).toContain(marketSpecialists[id].district);
        const command = talk(id, 'How did you learn your craft?');
        expect(parseMarket({ mode: 'fixture', command })?.command).toEqual(command);
        expect((await dialogue.reply(current, command)).dialogueSource).toBe('ai');
        expect(model.mock.lastCall?.[0]).toContain(marketSpecialists[id].agent);
        expect(model.mock.lastCall?.[0]).toContain('GLASS each');
      }
      model.mockRejectedValue(new Error('offline'));
      const replies = await Promise.all(ids.map((id) => dialogue.reply(current, talk(id, 'Hello'))));
      expect(new Set(replies.map((reply) => reply.message)).size).toBe(3);
      expect(replies.every((reply) => reply.dialogueSource === 'authored')).toBe(true);
      expect(parseMarket({ mode: 'fixture', command: { ...talk('glass-cutter', 'Hello'), station: 'unregistered-seller' } })).toBeNull();
    } finally { vi.unstubAllEnvs(); }
  });
});
