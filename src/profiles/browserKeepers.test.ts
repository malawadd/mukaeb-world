import { expect, it } from 'vitest';
import { bosses, keeperPath, keeperRoute } from '../dungeons/catalog';
import { parseKeepers, updateKeepers } from './browserKeepers';

it('does not equip unknown or locked drops, even with an invalid record', () => {
  const fresh = parseKeepers(null);
  expect(updateKeepers(fresh, { type: 'equip', id: 'sun' })).toEqual(fresh);
  expect(parseKeepers({ defeated: ['gone', 'sun', 'sun'], equipped: 'magnet', explored: ['gloves', 'sun', 'sun'] }))
    .toEqual({ defeated: ['sun'], equipped: 'bare', explored: ['sun'] });
});

it('records full expeditions separately and grants a drop only once', () => {
  let book = parseKeepers({});
  for (const { id } of bosses) {
    book = updateKeepers(book, { type: 'win', id, dungeon: false });
    expect(book.equipped).toBe(id);
    book = updateKeepers(book, { type: 'equip', id: 'bare' });
    book = updateKeepers(book, { type: 'win', id, dungeon: true });
    expect(book.equipped).toBe('bare');
  }
  expect(book.defeated).toHaveLength(7);
  expect(book.explored).toEqual(book.defeated);
});

it('resolves each keeper’s personal story, dungeon and direct arena independently', () => {
  for (const boss of bosses) for (const mode of ['guide', 'arena', 'dungeon'] as const) {
    expect(keeperRoute(keeperPath(boss, mode))).toMatchObject({ boss, mode });
  }
  expect(keeperRoute('#/dungeons/unknown/arena')).toBeNull();
});
