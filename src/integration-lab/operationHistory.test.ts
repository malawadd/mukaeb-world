import { describe, expect, it } from 'vitest';
import type { Operation } from '../integrations/contracts';
import { mergeOperation, operationActive } from './useLabOperations';

function swap(id: string, status: Operation['status']): Operation {
  return {
    id, status, station: 'uniswap', mode: 'fixture', action: 'swap',
    input: { quoteId: 'quote' }, message: 'Trade', receipts: [],
  };
}

describe('Lab operation history', () => {
  it('replaces the optimistic ID when a durable action already has a canonical ID', () => {
    const optimistic = swap('optimistic', 'running');
    const found = swap('canonical', 'confirmed');
    const history = mergeOperation([optimistic], found, optimistic.id);
    expect(history).toEqual([found]);
    expect(history.some(operationActive)).toBe(false);
  });

  it('keeps one canonical row at the latest relevant position', () => {
    const old = swap('canonical', 'pending');
    const optimistic = swap('optimistic', 'running');
    const unrelated = swap('unrelated', 'confirmed');
    const found = swap(old.id, 'confirmed');
    expect(mergeOperation([old, unrelated, optimistic], found, optimistic.id)).toEqual([unrelated, found]);
    expect(mergeOperation([old, unrelated], found)).toEqual([found, unrelated]);
  });
});
