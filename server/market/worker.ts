import type { MarketMode, MarketSettlement } from '../../src/market/protocol';
import { OperationPending, ProviderFailure, type ProviderContext } from '../integrations/provider';
import type { OperationStore } from '../integrations/store';
import { MarketError } from './book';
import { marketWorkerReadiness, runMarketRestock } from './hedera';
import { HederaConsensusRejection } from './hedera-chain';
import { swapStep } from './hedera-signing';
import type { MarketStore } from './store';

const leaseMs = 60_000;
const periodMs = 60 * 60_000;

export class MarketWorker {
  constructor(readonly store: MarketStore, readonly journal: OperationStore, readonly testnet: boolean) {}

  async restock(mode: MarketMode, owner: string, requestId: string): Promise<MarketSettlement> {
    const acquired = this.store.change(mode, (book) => {
      const previous = book.operations[requestId]?.settlement;
      if (previous && previous.kind !== 'restock') throw new MarketError('That operation belongs to another action.');
      if (previous && previous.status !== 'pending') return { settled: previous };
      if (book.restock && book.restock.id !== requestId) return { settled: book.operations[book.restock.id].settlement };
      if (book.restock && book.restock.until > Date.now()) return { settled: previous! };
      const id = book.restock?.id ?? requestId;
      const stock = book.stock['storm-filter'];
      if (!book.restock && stock > 0) return { settled: {
        id, kind: 'restock', status: 'held', message: 'There are still filters on the shelf. The worker keeps the reserve.',
      } as const };
      if (mode === 'fixture') {
        const settlement: MarketSettlement = { id, kind: 'restock', status: 'confirmed',
          message: 'Two filters were unloaded at the rack.', decision: { choice: 'standard', source: 'policy',
            reason: 'The shelf is empty and the storm has brought two orders.' } };
        book.stock['storm-filter'] += 2;
        book.operations[id] = { owner, settlement };
        return { settled: settlement };
      }
      if (!this.testnet || !marketWorkerReadiness()) throw new MarketError('The Hedera worker is unavailable. Check the Lab model and funded worker settings.');
      if (!book.restock) {
        book.workerAttempts = book.workerAttempts.filter((time) => time > Date.now() - periodMs);
        if (book.workerAttempts.length >= 3) throw new MarketError('The town has reached its hourly testnet restock limit.');
        book.workerAttempts.push(Date.now());
      }
      book.restock = { id, until: Date.now() + leaseMs };
      book.operations[id] = { owner, settlement: { id, kind: 'restock', status: 'pending', message: 'The worker is checking the trade route.' } };
      return { id, stock };
    });
    if ('settled' in acquired && acquired.settled) return acquired.settled;
    const { id, stock } = acquired as { id: string; stock: number };
    const heartbeat = setInterval(() => this.store.change(mode, (book) => {
      if (book.restock?.id === id) book.restock.until = Date.now() + leaseMs;
    }), leaseMs / 4);
    try {
      const result = await runMarketRestock(this.context(id), { stock, demand: 2 });
      return this.store.change(mode, (book) => {
        const entry = book.operations[id];
        if (entry.settlement.status !== 'pending') return entry.settlement;
        book.stock['storm-filter'] += result.units;
        book.restock = null;
        entry.settlement = { id, kind: 'restock', status: result.units ? 'confirmed' : 'held',
          message: result.units ? `The freight cart unloaded ${result.units} filter(s).` : 'The worker kept the reserve.',
          decision: { source: result.source, choice: result.choice, reason: result.reason },
          trade: result.inputTinybars !== undefined && result.feeTinybars !== undefined && result.outputSauceBaseUnits
            ? { inputTinybars: result.inputTinybars, feeTinybars: result.feeTinybars, outputSauceBaseUnits: result.outputSauceBaseUnits } : undefined,
          receipts: result.receipts.filter((receipt) => receipt.url).map((receipt) => ({ url: receipt.url!, reference: receipt.reference })) };
        return entry.settlement;
      });
    } catch (error) {
      return this.store.change(mode, (book) => {
        const entry = book.operations[id];
        if (entry.settlement.status !== 'pending') return entry.settlement;
        const rejection = error instanceof HederaConsensusRejection ? error.receipt : null;
        const pending = !rejection && (error instanceof OperationPending || Boolean(this.journal.stepState(id, swapStep)));
        if (book.restock?.id === id) book.restock = pending ? { id, until: 0 } : null;
        entry.settlement = { ...entry.settlement, status: pending ? 'pending' : 'failed',
          message: error instanceof OperationPending || error instanceof ProviderFailure
            ? error.message : 'The Hedera worker could not finish this restock.',
          ...(rejection?.url ? { receipts: [{ reference: rejection.reference, url: rejection.url }] } : {}) };
        return entry.settlement;
      });
    } finally { clearInterval(heartbeat); }
  }

  private context(id: string): ProviderContext {
    return {
      previous: () => undefined,
      recommend: async () => ({}),
      step: (key, run) => this.journal.step(id, key, run),
      stepState: (key) => this.journal.stepState(id, key),
      reconcileStep: (key, receipt) => this.journal.reconcileStep(id, key, receipt),
    };
  }
}
