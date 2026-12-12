import { getAddress, type Hex } from 'viem';
import type { MarketReceipt, MarketSettlement, MarketTransaction } from '../../src/market/protocol';
import type { GuildCommand } from '../../src/market/guildProtocol';
import type { ProviderContext } from '../integrations/provider';
import { OperationPending, ProviderFailure } from '../integrations/provider';
import type { OperationStore } from '../integrations/store';
import { sepoliaReadContext } from '../integrations/signing/sepolia';
import { receiptFrom } from './bank-chain';
import { MarketError, recordBalanceBlock, type MarketBook } from './book';
import { guildTreasuryReceiptFrom } from './guild-treasury-proof';
import type { MarketStore } from './store';

type WalletAction = Extract<GuildCommand, { type: 'license' | 'fund' | 'withdraw' | 'mandate' | 'fill' | 'hire-clerk' }>
  | { type: 'refund'; id: string; licenseId: string };
type WalletTicket = { owner: string; action: WalletAction; transactions: MarketTransaction[]; expiresAt?: number };
const ticketKey = (store: MarketStore, id: string) => `${store.marketId}:guild:wallet:${id}`;

export function walletTicket(store: MarketStore, owner: string, id: string) {
  const ticket = store.payload<WalletTicket>(ticketKey(store, id));
  if (!ticket || ticket.owner !== owner) throw new MarketError('That Guild ticket belongs to a different wallet.');
  return ticket;
}

export function saveWalletTicket(store: MarketStore, owner: string, action: WalletAction, transactions: MarketTransaction[], expiresAt?: number,
  onCreate?: (book: MarketBook) => void) {
  if (!transactions.length) throw new MarketError('This action already exists on Sepolia. Reconcile the original Guild ticket.');
  return store.change('testnet', (book) => {
    const prior = book.operations[action.id];
    const key = ticketKey(store, action.id);
    const existing = store.payload<WalletTicket>(key);
    if (prior && (prior.owner !== owner || prior.settlement.kind !== 'guild' || action.type === 'hire-clerk' && !existing) ||
      existing && (existing.owner !== owner || JSON.stringify(existing.action) !== JSON.stringify(action))) {
      throw new MarketError('Reopen the original Guild ticket or start a new action.');
    }
    if (prior) return prior.settlement;
    onCreate?.(book);
    store.savePayload(key, { owner, action, transactions, expiresAt } satisfies WalletTicket);
    const settlement: MarketSettlement = { id: action.id, kind: 'guild',
      status: 'ready', message: 'Awaiting your Sepolia wallet.', transactions, expiresAt };
    book.operations[action.id] = { owner, settlement };
    return settlement;
  });
}

export function writeGuildSettlement(store: MarketStore, owner: string, id: string,
  result: Omit<MarketSettlement, 'id' | 'kind'>, commit?: (book: MarketBook) => void): MarketSettlement {
  return store.change('testnet', (book) => {
    const prior = book.operations[id];
    if (prior && (prior.owner !== owner || prior.settlement.kind !== 'guild')) throw new MarketError('That action ID is already in use.');
    if (prior?.settlement.status === 'confirmed') return prior.settlement;
    commit?.(book);
    const settlement: MarketSettlement = { id, kind: 'guild', ...result };
    book.operations[id] = { owner, settlement, usedHash: result.status === 'confirmed' ? result.hash : undefined };
    return settlement;
  });
}

export async function guildWalletReceipt(store: MarketStore, owner: string, id: string, hash: Hex) {
  const ticket = walletTicket(store, owner, id);
  const expected = ticket.transactions.at(-1);
  if (!expected) throw new MarketError('This Guild ticket requires reconciliation at the registrar.');
  const { publicClient } = await sepoliaReadContext();
  const address = getAddress(owner);
  if (ticket.action.type === 'fund' || ticket.action.type === 'withdraw' || ticket.action.type === 'mandate' || ticket.action.type === 'hire-clerk') {
    return { ticket, result: await guildTreasuryReceiptFrom(publicClient, hash, address, expected, ticket.action.type) };
  }
  let result: Awaited<ReturnType<typeof receiptFrom>>;
  try {
    result = await receiptFrom(publicClient, hash, address, expected.to);
  } catch (error) {
    if (!(error instanceof OperationPending)) throw error;
    const pending = await publicClient.getTransaction({ hash }).catch(() => null);
    if (pending && (pending.from.toLowerCase() !== owner.toLowerCase() ||
      pending.to?.toLowerCase() !== expected.to.toLowerCase() || pending.input !== expected.data || pending.value !== 0n)) {
      throw new ProviderFailure('The pending transaction does not match your exact Guild ticket.', 'denied');
    }
    return { ticket, result: null };
  }
  if (result.transaction.input !== expected.data) throw new ProviderFailure('That receipt is for a different Guild action.', 'denied');
  return { ticket, result };
}

export function markGuildProof(book: MarketBook, owner: string, id: string, hash: Hex, block: bigint) {
  if (book.usedHashes[hash] && book.usedHashes[hash] !== id) throw new MarketError('This receipt has already settled another action.');
  book.usedHashes[hash] = id;
  recordBalanceBlock(book, owner, block);
}

export function guildReceipt(hash: Hex): MarketReceipt {
  return { reference: hash, url: `https://sepolia.etherscan.io/tx/${hash}` };
}

export async function guildBackground<T>(journal: OperationStore, id: string, run: (context: ProviderContext) => Promise<T>) {
  const operation = `guild:${id}`;
  journal.start({ id: operation, station: 'ens', mode: 'testnet', action: 'provision', input: {} }, null);
  if (!journal.claimWorker(operation)) throw new OperationPending('The Guild is confirming the original transaction.');
  const keep = setInterval(() => journal.holdWorker(operation), 5_000);
  try {
    const result = await run({
      previous: (other) => journal.get(other),
      recommend: async () => ({}),
      step: (key, callback) => journal.step(operation, key, callback),
      stepState: (key) => journal.stepState(operation, key),
      reconcileStep: (key, proof) => journal.reconcileStep(operation, key, proof),
    });
    journal.finish(operation, { status: 'confirmed', message: 'Guild action confirmed.' });
    return result;
  } catch (error) {
    journal.finish(operation, { status: 'pending', message: 'Reconcile the saved Guild action.' });
    throw error;
  } finally { clearInterval(keep); }
}
