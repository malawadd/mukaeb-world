import { marketDefinition, type MarketHex, type MarketMode, type MarketSnapshot } from '../../src/market/protocol';
import { OperationPending, ProviderFailure } from '../integrations/provider';
import { MarketError, player, recordBalanceBlock, unit, type Entry, type MarketBook } from './book';
import { confirmCredit, creditReadiness, prepareCredit, type CreditTransaction } from './credit-chain';
import type { MarketStore } from './store';

const minute = 60_000;
const day = 24 * 60 * minute;
const dailyLimit = 20;
const handout = `${marketDefinition.credit.amount} Windscar Marks`;
const reservedMessage = 'The credit keeper is getting your handout ready.';
const stalledMessage = 'An earlier Sepolia handout is confirming. Try the keeper again in a moment.';
type CreditEntry = Entry & { credit: NonNullable<Entry['credit']> };
type CreditStatus = NonNullable<MarketSnapshot['credit']>;
const chain = { quote: creditReadiness, prepare: prepareCredit, confirm: confirmCredit };

function credits(book: MarketBook) {
  return Object.values(book.operations).filter((entry): entry is CreditEntry => entry.credit !== undefined);
}

function testnetBudget(book: MarketBook, owner: string | null, now: number) {
  const recent = credits(book).filter(({ credit, settlement }) =>
    credit.requestedAt > now - day && (settlement.status !== 'failed' || credit.prepared));
  const walletTime = recent.filter((entry) => entry.owner === owner).reduce((latest, { credit }) =>
    Math.max(latest, credit.requestedAt + minute), 0);
  const townTime = recent.length >= dailyLimit
    ? Math.min(...recent.map(({ credit }) => credit.requestedAt)) + day : 0;
  const nextClaimAt = Math.max(walletTime, townTime);
  const reason = townTime > now
    ? 'The credit stall has reached its daily testnet handout limit.'
    : 'The keeper can hand out test credit to this wallet once per minute.';
  return nextClaimAt > now ? { nextClaimAt, reason } : {};
}

function activeCredit(book: MarketBook, now: number) {
  const entry = credits(book).find(({ settlement }) => settlement.status === 'pending');
  if (!entry || entry.credit.prepared || entry.credit.requestedAt + 2 * minute > now) return entry;
  entry.settlement = { ...entry.settlement, status: 'failed', message: 'The handout was interrupted before signing. Ask again.' };
}

export class MarketCredit {
  #funding: { expiresAt: number; result: ReturnType<typeof creditReadiness> } | undefined;

  constructor(readonly store: MarketStore, readonly network = chain, readonly time = Date.now) {}

  async status(mode: MarketMode, owner: string | null): Promise<CreditStatus> {
    if (mode === 'fixture') return { available: true };
    const now = this.time();
    const inspect = (book: MarketBook) => {
      const pending = activeCredit(book, now);
      if (pending && pending.owner === owner) return { pendingId: pending.settlement.id };
      return testnetBudget(book, owner, now);
    };
    const info = this.store.read(mode, (book) => {
      const pending = credits(book).find(({ settlement }) => settlement.status === 'pending');
      if (pending && !pending.credit.prepared && pending.credit.requestedAt + 2 * minute <= now) {
        return this.store.change(mode, inspect);
      }
      return inspect(book);
    });
    if ('pendingId' in info) return { ...info, available: true };
    if (!this.#funding || this.#funding.expiresAt <= now) {
      this.#funding = { expiresAt: now + 12_000, result: this.network.quote() };
    }
    const funding = await this.#funding.result;
    return funding.available ? { ...funding, ...info } : funding;
  }

  async claim(mode: MarketMode, owner: string, requestId: string) {
    let reserved = this.reserve(mode, owner, requestId);
    if (reserved.owner !== owner) {
      if (!reserved.credit?.prepared) throw new MarketError(stalledMessage);
      const previous = await this.pay(reserved, false);
      if (previous.status === 'pending') throw new MarketError(stalledMessage);
      reserved = this.reserve(mode, owner, requestId);
      if (reserved.owner !== owner) throw new MarketError(stalledMessage);
    }
    return reserved.settlement.status === 'pending' ? this.pay(reserved, true) : reserved.settlement;
  }

  private reserve(mode: MarketMode, owner: string, id: string) {
    const now = this.time();
    return this.store.change(mode, (book) => {
      const pending = mode === 'testnet' ? activeCredit(book, now) : undefined;
      const existing = book.operations[id];
      if (existing) {
        if (existing.settlement.kind !== 'credit' || existing.owner !== owner) {
          throw new MarketError('That request belongs to another market action.');
        }
        return existing;
      }
      if (pending) return pending;
      if (mode === 'testnet') {
        const budget = testnetBudget(book, owner, now);
        if (budget.reason) throw new MarketError(budget.reason);
      }
      const entry: CreditEntry = { owner, credit: { requestedAt: now },
        settlement: { id, kind: 'credit', status: 'pending', message: reservedMessage } };
      if (mode === 'fixture') {
        const purse = player(book, owner, mode).coins;
        purse[marketDefinition.credit.coin] += marketDefinition.credit.amount * unit;
        entry.settlement = { ...entry.settlement, status: 'confirmed', message: `${handout} added to your purse.` };
      }
      book.operations[id] = entry;
      return entry;
    });
  }

  private update(id: string, apply: (entry: CreditEntry, book: MarketBook) => void) {
    return this.store.change('testnet', (book) => {
      const entry = book.operations[id];
      if (!entry?.credit) throw new MarketError('The credit request could not be recovered.');
      if (entry.settlement.status === 'pending') apply(entry as CreditEntry, book);
      return entry as CreditEntry;
    });
  }

  private async pay(entry: Entry, canPrepare: boolean) {
    const { id } = entry.settlement;
    try {
      let prepared: CreditTransaction | undefined = entry.credit?.prepared;
      if (!prepared && canPrepare) {
        const signed = await this.network.prepare(entry.owner as MarketHex);
        const saved = this.update(id, (active) => { active.credit.prepared ??= signed; });
        if (saved.settlement.status !== 'pending') return saved.settlement;
        prepared = saved.credit.prepared;
      }
      if (!prepared) return entry.settlement;
      const { blockNumber, ...receipt } = await this.network.confirm(prepared);
      return this.update(id, (active, book) => {
        recordBalanceBlock(book, active.owner, blockNumber);
        active.settlement = { id, kind: 'credit', status: 'confirmed',
          message: `${handout} delivered to your Sepolia wallet.`, hash: prepared.hash, receipts: [receipt] };
      }).settlement;
    } catch (error) {
      return this.update(id, (active) => {
        const hash = active.credit.prepared?.hash;
        const terminal = !hash || (error instanceof ProviderFailure && ['denied', 'failed'].includes(error.status));
        active.settlement = { id, kind: 'credit', status: terminal ? 'failed' : 'pending', hash,
          message: error instanceof OperationPending || error instanceof ProviderFailure ? error.message
            : terminal ? 'The keeper could not prepare the handout. Check the Sepolia configuration or try again.' : stalledMessage };
      }).settlement;
    }
  }
}
