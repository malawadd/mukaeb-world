import { randomUUID } from 'node:crypto';
import { formatUnits } from 'viem';
import type { MarketHex, MarketMode, MarketPool, MarketSettlement, MarketCoin } from '../../src/market/protocol';
import { OperationPending, ProviderFailure } from '../integrations/provider';
import { bankTransactions, checkoutOffer, checkoutStatus, quoteBank, verifyBank, verifyCheckout } from './bank';
import type { BankQuote, CheckoutInput, WalletTransaction } from './bank-types';
import { fixtureExchange, fixtureQuote, fulfill, MarketError, ownedSale, recordBalanceBlock,
  unit, type Exchange, type MarketBook, type Sale } from './book';
import type { MarketStore } from './store';

const coinKey = { WIND: 'wind', GLASS: 'glass' } as const;
const format = (raw: string) => formatUnits(BigInt(raw), 6);

function offerInput(sale: Sale): CheckoutInput {
  return { orderId: sale.id, buyer: sale.buyer as MarketHex, seller: sale.seller as MarketHex,
    currency: coinKey[sale.coin], amount: String(sale.price * unit), expiresAt: sale.expiresAt };
}

function offerReady(expiresAt: number) {
  if (expiresAt <= Date.now()) throw new MarketError('Ask for a fresh offer. This one has expired.');
}

function ownedOperation(book: MarketBook, owner: string, id: string) {
  const entry = book.operations[id];
  if (!entry || entry.owner !== owner) throw new MarketError('This transaction does not belong to this player.');
  return entry;
}

function putOperation(book: MarketBook, owner: string, id: string, kind: 'exchange' | 'checkout',
  transactions?: WalletTransaction[], expiresAt?: number) {
  return (book.operations[id] ??= { owner, settlement: { id, kind, status: transactions ? 'ready' : 'confirmed',
    message: transactions ? 'Review and sign in your wallet.' : 'The market ledger confirmed the exchange.',
    ...(transactions ? { transactions, expiresAt } : {}) } }).settlement;
}

export class MarketSettlements {
  constructor(readonly store: MarketStore) {}

  async quote(mode: MarketMode, owner: string, pool: MarketPool, from: MarketCoin, amount: number) {
    if (mode === 'fixture') return this.store.change(mode, (book) => {
      const quote = fixtureQuote(book, owner, pool, from, amount);
      book.quotes[quote.id] = quote;
      return safeQuote(quote);
    });
    const quote = await quoteBank(pool, coinKey[from], String(amount * unit), owner as MarketHex);
    const id = randomUUID();
    const data: Exchange = { id, buyer: owner, spent: false, pool, from, to: from === 'WIND' ? 'GLASS' : 'WIND', amount,
      expected: format(quote.amountOut), minimum: format(quote.minOut), feeBps: quote.feeBps, expiresAt: quote.expiresAt };
    this.store.savePayload(id, quote);
    return this.store.change(mode, (book) => { book.quotes[id] = data; return safeQuote(data); });
  }

  async exchange(mode: MarketMode, owner: string, id: string) {
    const initial = this.store.change(mode, (book) => {
      const quote = book.quotes[id];
      if (quote?.buyer !== owner) throw new MarketError('Ask the teller for your own quote.');
      if (book.operations[id]) return book.operations[id].settlement;
      offerReady(quote.expiresAt);
      if (mode === 'testnet') return null;
      fixtureExchange(book, quote);
      quote.spent = true;
      return putOperation(book, owner, id, 'exchange');
    });
    if (initial) return initial;
    const quote = this.store.payload<BankQuote>(id);
    if (!quote) throw new MarketError('The bank quote is unavailable.');
    const transactions = await bankTransactions(quote, owner as MarketHex);
    return this.store.change(mode, (book) => putOperation(book, owner, id, 'exchange', transactions, quote.expiresAt));
  }

  async buy(mode: MarketMode, owner: string, id: string) {
    const initial = this.store.change(mode, (book) => {
      const sale = ownedSale(book, owner, id);
      if (book.operations[id]) return { settlement: book.operations[id].settlement };
      offerReady(sale.expiresAt);
      if (mode === 'testnet') return { sale };
      fulfill(book, mode, sale);
      return { settlement: putOperation(book, owner, id, 'checkout') };
    });
    if (initial.settlement) return initial.settlement;
    const { transactions } = await checkoutOffer(offerInput(initial.sale!));
    return this.store.change(mode, (book) => {
      const sale = ownedSale(book, owner, id);
      offerReady(sale.expiresAt);
      if (sale.phase === 'offered') sale.phase = 'issued';
      return putOperation(book, owner, id, 'checkout', transactions, sale.expiresAt);
    });
  }

  async receipt(owner: string, id: string, rawHash: MarketHex) {
    const hash = rawHash.toLowerCase() as MarketHex;
    const state = this.store.change('testnet', (book) => {
      const entry = ownedOperation(book, owner, id);
      if (entry.settlement.kind === 'restock') throw new MarketError('The worker reconciles its own transaction.');
      if (entry.settlement.kind === 'credit') throw new MarketError('Return to the credit stall to check this transaction.');
      if (entry.settlement.status === 'confirmed') return { settlement: entry.settlement };
      const other = book.usedHashes[hash];
      if (other && other !== id) throw new MarketError('That receipt already settled a different order.');
      if (entry.settlement.kind === 'exchange' && entry.settlement.hash && entry.settlement.hash !== hash
        && entry.settlement.status !== 'failed') {
        throw new MarketError('Reconcile the original submitted transaction before attaching another.');
      }
      entry.settlement = { ...entry.settlement, hash, status: 'pending', message: 'Waiting for Sepolia settlement.' };
      return { kind: entry.settlement.kind, sale: book.sales[id] };
    });
    if (state.settlement) return state.settlement;
    try {
      const quote = this.store.payload<BankQuote>(id);
      const evidence = state.kind === 'checkout' ? await verifyCheckout(offerInput(state.sale), hash)
        : quote ? await verifyBank(quote, hash) : null;
      if (!evidence) throw new MarketError('The original bank quote could not be found.');
      return this.store.change('testnet', (book) => {
        const entry = ownedOperation(book, owner, id);
        if (entry.settlement.status === 'confirmed') return entry.settlement;
        if (book.usedHashes[hash] && book.usedHashes[hash] !== id) throw new MarketError('That receipt has already been used.');
        book.usedHashes[hash] = id;
        recordBalanceBlock(book, owner, evidence.blockNumber);
        if (state.kind === 'checkout') {
          const sale = ownedSale(book, owner, id);
          recordBalanceBlock(book, sale.seller, evidence.blockNumber);
          fulfill(book, 'testnet', sale);
        } else book.quotes[id].spent = true;
        entry.usedHash = hash;
        const output = 'output' in evidence && typeof evidence.output === 'string' ? format(evidence.output) : null;
        entry.settlement = { id, kind: entry.settlement.kind, hash, status: 'confirmed',
          message: output ? `The bank delivered ${output} ${book.quotes[id].to} to your wallet.` : 'The merchant handed over the goods.',
          receipts: [{ reference: hash, url: evidence.url }] };
        return entry.settlement;
      });
    } catch (error) {
      return this.store.change('testnet', (book) => {
        const entry = ownedOperation(book, owner, id);
        if (entry.settlement.status === 'confirmed' || entry.settlement.hash !== hash) return entry.settlement;
        const definite = error instanceof ProviderFailure && (error.status === 'denied' || error.status === 'failed');
        const message = error instanceof OperationPending || error instanceof ProviderFailure || error instanceof MarketError
          ? error.message : 'Sepolia is temporarily unavailable. Reconcile the saved hash.';
        entry.settlement = { ...entry.settlement, status: definite ? 'failed' : 'pending', message };
        return entry.settlement;
      });
    }
  }

  async releaseExpired() {
    const overdue = this.store.change('testnet', (book) => Object.values(book.sales)
      .filter((sale) => sale.phase === 'issued' && sale.expiresAt <= Date.now()).slice(0, 4));
    await Promise.all(overdue.map(async (sale) => {
      const status = await checkoutStatus(offerInput(sale)).catch(() => null);
      if (status?.paid && status.hash) {
        await this.receipt(sale.buyer, sale.id, status.hash).catch(() => undefined);
        return;
      }
      if (!status?.pastDeadline || status.paid) return;
      this.store.change('testnet', (book) => {
        if (book.sales[sale.id].phase !== 'issued') return;
        book.sales[sale.id].phase = 'expired';
        const entry = book.operations[sale.id];
        if (entry) entry.settlement = { ...entry.settlement, transactions: undefined, status: 'failed', message: 'The unpaid offer expired.' };
      });
    }));
  }
}

function safeQuote({ buyer: _buyer, spent: _spent, ...quote }: Exchange) { return quote; }
