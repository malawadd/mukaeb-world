import { describe, expect, it } from 'vitest';
import type { MarketSnapshot } from '../../src/market/protocol';
import { newBook, snapshot } from './book';
import { marketDialogue } from './dialogue';

function market(overrides: Partial<MarketSnapshot> = {}) {
  return { ...snapshot(newBook(), 'fixture:buyer', 'fixture', null), ...overrides };
}

describe('merchant dialogue', () => {
  it.each([
    'Can you lower the price?',
    'Any chance of a better price?',
    'Could you do 3?',
    'What’s the best you can do?',
    'Would you sell it for 2?',
    'Any discounts today?',
  ])('responds to a negotiation request without changing the posted price for %s', (message) => {
    const state = market();
    expect(marketDialogue(state, 'windscar', message)).toEqual({
      intent: 'bargain', text: 'My price is firm at 4 Windscar Marks per salt crate.',
    });
    expect(state.stock['salt-crate']).toBe(3);
    expect(state.operations).toEqual([]);
  });

  it('distinguishes price, stock and bargaining even at the same counter', () => {
    const state = market({ stock: { 'storm-filter': 1, 'salt-crate': 3 } });
    expect(marketDialogue(state, 'glasswind', 'How much would it cost?')).toMatchObject({
      intent: 'price', text: expect.stringContaining('5 Glasswind Seals'),
    });
    expect(marketDialogue(state, 'glasswind', 'Do you have filters?')).toEqual({
      intent: 'stock', text: 'I have 1 storm filter on the shelf.',
    });
    expect(marketDialogue(state, 'glasswind', 'Can you go cheaper?').text).toContain('keep the price at 5 Glasswind Seals');
    expect(marketDialogue(market(), 'glasswind', 'Can you go cheaper?').text).toContain('The storm emptied my shelf');
    expect(marketDialogue(market(), 'glasswind', 'Where is the restock?').text).toContain('quartermaster');
    const alreadyRestocked = market({ operations: [{ id: 'restocked', kind: 'restock', status: 'confirmed', message: 'Restocked.' }] });
    expect(marketDialogue(alreadyRestocked, 'glasswind', 'Do you have filters?').text).toContain('last batch is spoken for');
  });

  it('reflects the live listing and only directs its owner to the price controls', () => {
    const stall = { owner: 'fixture:owner', clerk: true, item: 'storm-filter' as const, price: 8, mine: false };
    expect(marketDialogue(market({ stall }), 'stall', 'Would you take 4?').text).toBe(
      'The keeper set the storm filter at 8 Glasswind Seals. I can only sell at the listed price.',
    );
    expect(marketDialogue(market({ stall: { ...stall, mine: true, price: 1 } }), 'stall', 'Can the price be lower?').text)
      .toBe('You set the storm filter at 1 Glasswind Seal. Use Update asking price if you want to lower it.');
    expect(marketDialogue(market({ stall: { ...stall, item: null, price: null } }), 'stall', 'Any discount?').text)
      .toContain('nothing on the shelf');
  });

  it('uses the latest player context for a follow-up and honors an explicit new ask', () => {
    const history = [
      { speaker: 'player', text: 'Do you have any salt?' },
      { speaker: 'merchant', text: 'I have 3 salt crates on the shelf.' },
      { speaker: 'player', text: 'Would you take 3?' },
      { speaker: 'merchant', text: 'My price is firm at 4 Windscar Marks per salt crate.' },
    ] as const;
    expect(marketDialogue(market(), 'windscar', 'Why?', [...history])).toEqual({
      intent: 'bargain', text: 'Every caravan pays the same posted price for salt at my counter.',
    });
    expect(marketDialogue(market(), 'windscar', 'How much for that?', [...history])).toMatchObject({
      intent: 'price', text: expect.stringContaining('4 Windscar Marks'),
    });
    expect(marketDialogue(market(), 'windscar', 'Why?', [...history.slice(-2), {
      speaker: 'player', text: 'Are you free to chat about the lower basin?',
    }]).intent).toBe('other');
  });

  it('points to the correct station for payment or delivery', () => {
    expect(marketDialogue(market(), 'glasswind', 'Can I pay in Windscar Marks?')).toMatchObject({
      intent: 'payment', text: expect.stringContaining('Town Bank exchanges Windscar Marks for Seals'),
    });
    expect(marketDialogue(market(), 'windscar', 'Where do I deliver a filter?').text).toContain('Court Dock');
    expect(marketDialogue(market({ delivered: true }), 'glasswind', 'Where do I deliver my filter?').text).toContain('already fitted');
  });
});
