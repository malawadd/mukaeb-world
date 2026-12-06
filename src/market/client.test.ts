import { afterEach, describe, expect, it, vi } from 'vitest';
import { marketAction } from './client';

describe('market request routing', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('identifies a stale Lab route and directs the player to the current preview', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ error: 'Lab endpoint was not found.' }, { status: 404 })));
    await expect(marketAction('fixture', { type: 'snapshot' })).rejects.toThrow('npm run dev:lab');
  });

  it('shows the market rule refusal from the server', async () => {
    const error = 'Ask for a fresh offer. This one has expired.';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ error }, { status: 409 })));
    await expect(marketAction('fixture', { type: 'buy', offerId: 'expired' })).rejects.toThrow(error);
  });

  it('rejects a fixture snapshot in response to a testnet request', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ state: { mode: 'fixture' } })));
    await expect(marketAction('testnet', { type: 'snapshot' })).rejects.toThrow('unexpected response');
  });
});
