import { isDeepStrictEqual } from 'node:util';
import { stationIds, type LabStatus, type OperationRequest, type OperationResult, type ProviderStatus, type StationId } from '../../src/integrations/contracts';
import { fixtureOperation, greetings } from './fixtures';
import type { DialogueModel } from './model';
import { OperationPending, ProviderFailure, type Provider, type ProviderContext } from './provider';
import { actionClaim, relatedOperation, writesNetwork } from './requests';
import type { OperationStore } from './store';

const matches = { settle: 'assess', swap: 'quote', deliver: 'fund', refund: 'fund', open: 'reject' } as const;
const networks: Record<StationId, string> = {
  ens: 'Ethereum Sepolia', hedera: 'Hedera testnet', uniswap: 'Ethereum Sepolia', tachi: 'Bitcoin Signet', bloxchain: 'Ethereum Sepolia',
};

export class LabRuntime {
  readonly #active = new Set<string>();
  #writes = Promise.resolve();
  #modelBusy = false;

  constructor(readonly store: OperationStore, readonly options: {
    testnet: boolean;
    model?: DialogueModel;
    providers?: Partial<Record<StationId, Provider>>;
  }) {}

  status(): LabStatus {
    return { enabled: true, providers: Object.fromEntries(stationIds.map((station) => [station, this.#status(station)])) as LabStatus['providers'] };
  }

  #status(station: StationId): ProviderStatus {
    if (!this.options.testnet) return { testnet: false, network: networks[station], reason: 'Start the Lab with --testnet to enable network actions.' };
    return this.options.providers?.[station]?.status()
      ?? { testnet: false, network: networks[station], reason: 'The provider did not start.' };
  }

  async #respond(station: StationId, facts: { beat: string; budget?: number; cost?: number }) {
    if (this.#modelBusy || !this.options.model) return {};
    this.#modelBusy = true;
    try { return await this.options.model.respond(station, facts); }
    catch { return {}; }
    finally { this.#modelBusy = false; }
  }

  begin(request: OperationRequest) {
    const byId = this.store.get(request.id);
    if (byId && (!isDeepStrictEqual(byId.input, request.input)
      || byId.station !== request.station || byId.mode !== request.mode || byId.action !== request.action)) {
      throw new ProviderFailure('This operation ID already belongs to a different action.', 'denied');
    }
    const existing = byId ?? this.store.start(request, actionClaim(request)).operation;
    if (!existing) throw new Error('Operation could not be created');
    if (existing.status !== 'running' && existing.status !== 'pending') return existing;
    const { id, input, mode, station, action } = existing;
    const stored = { id, input, mode, station, action } as OperationRequest;
    if (!this.#active.has(id) && this.store.claimWorker(id)) {
      this.#active.add(id);
      const refresh = setInterval(() => this.store.holdWorker(id), 5_000);
      const run = () => this.#perform(stored).finally(() => { clearInterval(refresh); this.#active.delete(id); });
      if (writesNetwork(stored)) this.#writes = this.#writes.then(run, run);
      else void run();
    }
    return this.store.get(id) ?? existing;
  }

  async #perform(request: OperationRequest) {
    const context: ProviderContext = {
      previous: (id) => {
        const operation = this.store.get(id);
        return operation?.station === request.station && operation.mode === request.mode ? operation : undefined;
      },
      step: (key, run) => this.store.step(request.id, key, run),
      stepState: (key) => this.store.stepState(request.id, key),
      reconcileStep: (key, receipt) => this.store.reconcileStep(request.id, key, receipt),
      recommend: (facts) => this.#respond(request.station, { beat: 'assessment', ...facts }),
    };
    let result: OperationResult;
    try {
      const related = relatedOperation(request);
      if (related) {
        const action = request.action as keyof typeof matches;
        const prior = context.previous(related);
        const expected = action === 'open' ? 'denied' : action === 'deliver' || action === 'refund' ? 'confirmed' : 'ready';
        if (prior?.action !== matches[action] || prior.status !== expected) {
          throw new ProviderFailure('Complete the previous station step in the same mode.', 'denied');
        }
      }
      if (request.action === 'narrate') {
        const answer = await this.#respond(request.station, { beat: request.input.beat });
        const text = answer.text ?? greetings[request.station];
        result = { status: 'ready', message: text, data: { text, source: answer.text ? 'Codex CLI' : 'authored' } };
      } else if (request.mode === 'fixture') {
        result = fixtureOperation(request, context);
      } else {
        const provider = this.options.providers?.[request.station];
        const status = this.#status(request.station);
        if (!this.options.testnet || !provider || (!status.testnet && request.action !== 'provision')) {
          throw new ProviderFailure(status.reason ?? 'The testnet provider is unavailable.');
        }
        if (writesNetwork(request) && !this.store.reserveWrite(request.id, request.station)) {
          throw new ProviderFailure('The hourly testnet action limit for this station has been reached.');
        }
        result = await provider.run(request, context);
      }
    } catch (error) {
      if (error instanceof OperationPending) result = { status: 'pending', message: error.message };
      else if (error instanceof ProviderFailure) result = { status: error.status, message: error.message };
      else result = { status: 'failed', message: 'The provider could not finish this action. Check its configuration and receipts.' };
    }
    this.store.finish(request.id, result);
  }
}
