import type { QuestBook } from './questTypes';

export function mothglassProduction(book: QuestBook, tick: number) {
  if (!book.flags.mothglassResolved) return undefined;
  const dyers = !!book.flags.mothglassDyed;
  const age = Math.max(0, tick - (book.mothglassResolvedAt ?? 0));
  const route = (age % 560) / 560;
  const status = route < .14 ? 'Gathering seeds' : route < .48 ? 'Carrying the tray' : route < .71 ? 'At work' : 'Returning';
  const completed = Math.min(3, Math.floor((age + 291) / 560));
  return { dyers, route, status, completed, work: dyers ? 'Dye Moonleaf cloth' : 'Pot Copperbell starts',
    output: dyers ? 'cloth strips drying' : 'seedlings potted' };
}
