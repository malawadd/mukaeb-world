import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProviderFailure } from '../integrations/provider';
import { OperationStore } from '../integrations/store';
import { runMarketRestock } from './hedera';
import { HederaConsensusRejection } from './hedera-chain';
import { swapStep } from './hedera-signing';
import { MarketStore } from './store';
import { MarketWorker } from './worker';

vi.mock('./hedera', () => ({ runMarketRestock: vi.fn(), marketWorkerReadiness: () => true }));

const run = vi.mocked(runMarketRestock);
const owner = 'market-player';
const reference = '0.0.101-1700000000-000000001';

function market() {
  const store = new MarketStore(':memory:', 'worker-test');
  const journal = new OperationStore(':memory:');
  const worker = new MarketWorker(store, journal, true);
  return { worker, close() { journal.close(); store.close(); } };
}

afterEach(() => run.mockReset());

describe('Hedera worker reconciliation locks', () => {
  it('keeps indexed consensus failure evidence and allows a new restock', async () => {
    const setup = market();
    const original = randomUUID();
    const rejection = new HederaConsensusRejection(reference, 'CONTRACT_REVERT_EXECUTED');
    run.mockImplementationOnce(async (context) => {
      await context.step(swapStep, async () => ({ kind: 'read', reference }));
      throw rejection;
    }).mockResolvedValueOnce({ choice: 'hold', reason: 'Wait.', source: 'policy', units: 0, receipts: [] });
    try {
      await expect(setup.worker.restock('testnet', owner, original)).resolves.toMatchObject({
        id: original, status: 'failed', receipts: [{ reference, url: rejection.receipt.url }],
      });
      await expect(setup.worker.restock('testnet', owner, original)).resolves.toMatchObject({ status: 'failed' });
      expect(run).toHaveBeenCalledTimes(1);
      await expect(setup.worker.restock('testnet', owner, randomUUID())).resolves.toMatchObject({ status: 'held' });
      expect(run).toHaveBeenCalledTimes(2);
    } finally { setup.close(); }
  });

  it('continues reconciling a submitted trade with uncertain evidence', async () => {
    const setup = market();
    const original = randomUUID();
    run.mockImplementationOnce(async (context) => {
      await context.step(swapStep, async () => ({ kind: 'read', reference }));
      throw new ProviderFailure('Receipt evidence could not be reconciled.', 'failed');
    });
    try {
      await expect(setup.worker.restock('testnet', owner, original)).resolves.toMatchObject({ id: original, status: 'pending' });
      await expect(setup.worker.restock('testnet', owner, randomUUID())).resolves.toMatchObject({ id: original, status: 'pending' });
      expect(run).toHaveBeenCalledTimes(1);
    } finally { setup.close(); }
  });
});
