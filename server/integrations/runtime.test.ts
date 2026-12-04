import { randomUUID } from 'node:crypto';
import { mkdtemp, rmdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import type { OperationRequest } from '../../src/integrations/contracts';
import { createLabServer } from './http';
import { OperationPending, type Provider } from './provider';
import { LabRuntime } from './runtime';
import { OperationStore } from './store';

function lab(options: ConstructorParameters<typeof LabRuntime>[1] = { testnet: false }) {
  const store = new OperationStore(':memory:');
  const runtime = new LabRuntime(store, options);
  async function operation(request: Omit<OperationRequest, 'id'> & { id?: string }) {
    const started = runtime.begin({ id: randomUUID(), ...request } as OperationRequest);
    let result = started;
    for (let count = 0; result.status === 'running' && count < 200; count++) {
      await delay(5);
      result = store.get(started.id)!;
    }
    return result;
  }
  return { store, runtime, operation };
}

describe('three-layer Lab operation contract', () => {
  it('keeps fixture evidence separate and refuses an inadequate quote or incomplete delivery', async () => {
    const { store, operation } = lab();
    try {
      const quote = await operation({ mode: 'fixture', station: 'uniswap', action: 'quote', input: { offer: 1 } });
      const swap = await operation({ mode: 'fixture', station: 'uniswap', action: 'swap', input: { quoteId: quote.id } });
      expect(swap.status).toBe('denied');
      expect(swap.receipts).toEqual([]);
      const job = await operation({ mode: 'fixture', station: 'tachi', action: 'fund', input: { route: 'shortcut' } });
      expect(job.receipts[0]?.kind).toBe('simulation');
      const early = await operation({ mode: 'fixture', station: 'tachi', action: 'refund', input: { jobId: job.id } });
      expect(early.status).toBe('denied');
      const partial = await operation({ mode: 'fixture', station: 'tachi', action: 'deliver', input: { jobId: job.id, seals: ['well'] } });
      expect(partial.status).toBe('denied');
      const delivered = await operation({ mode: 'fixture', station: 'tachi', action: 'deliver', input: { jobId: job.id, seals: ['well', 'ridge'] } });
      expect(delivered.status).toBe('confirmed');
      const later = await operation({ mode: 'fixture', station: 'tachi', action: 'refund', input: { jobId: job.id } });
      expect(later.id).toBe(delivered.id);
    } finally { store.close(); }
  });

  it('keeps a submitted reference and resumes pending work without a second broadcast', async () => {
    let submissions = 0;
    let confirmations = 0;
    const adapter: Provider = {
      status: () => ({ testnet: true, network: 'Ethereum Sepolia' }),
      async run(request, context) {
        if (request.action === 'quote') return { status: 'ready', message: 'Quoted.' };
        const receipt = await context.step('swap', async () => {
          submissions++;
          return { kind: 'transaction', reference: 'testnet-reference' };
        });
        if (++confirmations === 1) throw new OperationPending('Waiting for confirmation.');
        return { status: 'confirmed', message: 'Settled.', receipts: [receipt] };
      },
    };
    const { store, operation } = lab({ testnet: true, providers: { uniswap: adapter } });
    try {
      const quote = await operation({ mode: 'testnet', station: 'uniswap', action: 'quote', input: { offer: 5 } });
      const input = { quoteId: quote.id };
      const pending = await operation({ mode: 'testnet', station: 'uniswap', action: 'swap', input });
      expect(pending.status).toBe('pending');
      expect(pending.receipts[0]?.reference).toBe('testnet-reference');
      const retry = await operation({ mode: 'testnet', station: 'uniswap', action: 'swap', input });
      expect(retry.id).toBe(pending.id);
      expect(retry.status).toBe('confirmed');
      expect(submissions).toBe(1);
    } finally { store.close(); }
  });

  it('uses authored dialogue if Codex is unavailable and does not mix fixture and testnet receipts', async () => {
    const { store, operation } = lab({ testnet: false, model: { respond: async () => { throw Error('Offline'); } } });
    try {
      const narrative = await operation({ mode: 'fixture', station: 'ens', action: 'narrate', input: { beat: 'greeting' } });
      expect(narrative.data?.source).toBe('authored');
      const quote = await operation({ mode: 'fixture', station: 'uniswap', action: 'quote', input: { offer: 5 } });
      const swap = await operation({ mode: 'testnet', station: 'uniswap', action: 'swap', input: { quoteId: quote.id } });
      expect(swap.status).toBe('denied');
      expect(swap.receipts).toEqual([]);
    } finally { store.close(); }
  });

  it('recognizes an interrupted persisted operation and never repeats an uncertain broadcast', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'mukaeb-journal-test-'));
    const path = join(directory, 'lab.sqlite');
    const id = randomUUID();
    const request = { id, station: 'tachi', mode: 'testnet', action: 'fund', input: { route: 'sheltered' } } as const;
    let store = new OperationStore(path);
    try {
      store.start(request, null);
      store.claimWorker(id, Date.now() - 30_000);
      await expect(store.step(id, 'broadcast', async () => { throw Error('Lost acknowledgement'); })).rejects.toBeInstanceOf(OperationPending);
      store.close();
      store = new OperationStore(path);
      expect(store.get(id)?.status).toBe('pending');
      await expect(store.step(id, 'broadcast', async () => {
        throw Error('No second broadcast should be attempted');
      })).rejects.toThrow(/network receipt must be reconciled/);
      const proof = { kind: 'transaction', reference: 'recovered-reference' } as const;
      store.reconcileStep(id, 'broadcast', proof);
      const recovered = await store.step(id, 'broadcast', async () => { throw Error('Unexpected new broadcast'); });
      expect(recovered).toEqual(proof);
    } finally {
      store.close();
      for (const suffix of ['', '-wal', '-shm']) await unlink(`${path}${suffix}`).catch(() => undefined);
      await rmdir(directory);
    }
  });

  it('keeps setup behind separate authorization and rejects browser requests from another origin', async () => {
    const { store, runtime } = lab();
    const server = createLabServer(runtime, { key: 'proxy-key', setupKey: 'local-setup-key', origin: 'http://127.0.0.1:5220' });
    try {
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const address = server.address();
      if (!address || typeof address === 'string') throw Error('Lab test could not bind');
      const url = `http://127.0.0.1:${address.port}/api/integrations`;
      expect((await fetch(`${url}/status`)).status).toBe(403);
      const foreignOrigin = { Origin: 'https://untrusted.example', 'x-mukaeb-lab': 'proxy-key' };
      expect((await fetch(`${url}/status`, { headers: foreignOrigin })).status).toBe(403);
      const init = { method: 'POST', headers: { 'content-type': 'application/json', 'x-mukaeb-lab': 'proxy-key' },
        body: JSON.stringify({ id: randomUUID(), mode: 'testnet', station: 'ens', action: 'provision', input: {} }) };
      expect((await fetch(`${url}/setup`, init)).status).toBe(403);
      expect((await fetch(`${url}/operations`, init)).status).toBe(400);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      store.close();
    }
  });
});
