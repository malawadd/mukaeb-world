import { randomUUID } from 'node:crypto';
import { marketDefinition, type MarketCoin, type MarketHex, type MarketItem, type MarketMode, type MarketOffer,
  type MarketPool, type MarketQuote, type MarketSeller, type MarketSettlement, type MarketSnapshot } from '../../src/market/protocol';
import type { CreditTransaction } from './credit-chain';
import type { GuildJournal } from './guild-book';
import type { WindscarProcurement } from './windscar-freight';
import type { WorldState } from './world-routes';

type Player = { bag: Record<MarketItem, number>; coins: Record<MarketCoin, number>; delivered: boolean };
type Stall = { owner: string; clerk: boolean; item: MarketItem | null; price: number | null };
export type Sale = MarketOffer & { buyer: string; station: MarketSeller; phase: 'offered' | 'issued' | 'paid' | 'expired'; fulfilledAt?: number };
export type Exchange = MarketQuote & { buyer: string; spent: boolean };
export type Entry = {
  owner: string;
  settlement: MarketSettlement;
  usedHash?: MarketHex;
  credit?: { requestedAt: number; prepared?: CreditTransaction };
};
export type MarketBook = {
  players: Record<string, Player>;
  stock: Record<MarketItem, number>;
  stall: Stall | null;
  sales: Record<string, Sale>;
  quotes: Record<string, Exchange>;
  operations: Record<string, Entry>;
  usedHashes: Record<string, string>;
  balanceBlocks?: Record<string, string>;
  guild?: GuildJournal;
  windscarFreight?: WindscarProcurement;
  world?: WorldState;
  restock: { id: string; until: number } | null;
  workerAttempts: number[];
  pool: Record<MarketPool, { WIND: number; GLASS: number; netOutflow: number }>;
};

export class MarketError extends Error {}
export const unit = 1_000_000;
export const offerLife = 5 * 60_000;

export function newBook(): MarketBook {
  return {
    players: {}, stock: { 'storm-filter': marketDefinition.goods['storm-filter'].startingStock,
      'salt-crate': marketDefinition.goods['salt-crate'].startingStock },
    stall: null, sales: {}, quotes: {}, operations: {}, usedHashes: {}, restock: null, workerAttempts: [],
    pool: {
      standard: { WIND: 1_000 * unit, GLASS: 1_000 * unit, netOutflow: 0 },
      guarded: { WIND: 1_000 * unit, GLASS: 1_000 * unit, netOutflow: 0 },
    },
  };
}

export function playerView(book: MarketBook, identity: string, mode: MarketMode): Player {
  return book.players[identity] ?? {
    bag: { 'storm-filter': 0, 'salt-crate': 0 }, coins: { WIND: mode === 'fixture' ? 40 * unit : 0, GLASS: 0 }, delivered: false,
  };
}

export function player(book: MarketBook, identity: string, mode: MarketMode) {
  return book.players[identity] ??= playerView(book, identity, mode);
}

export function coins(amount: number) {
  return (amount / unit).toFixed(6).replace(/\.?0+$/, '');
}

export function recordBalanceBlock(book: MarketBook, account: string, block: bigint) {
  const floors = book.balanceBlocks ??= {};
  const wallet = account.toLowerCase();
  if (block > BigInt(floors[wallet] ?? '0')) floors[wallet] = block.toString();
}

export function reserved(book: MarketBook, station: MarketSeller, now = Date.now()) {
  return Object.values(book.sales).filter((sale) => sale.station === station &&
    (sale.phase === 'issued' || sale.phase === 'offered' && sale.expiresAt > now)).length;
}

export function snapshot(book: MarketBook, identity: string, mode: MarketMode, wallet: MarketHex | null): MarketSnapshot {
  const owner = playerView(book, identity, mode);
  const operations = Object.values(book.operations)
    .filter((entry) => entry.owner === identity || entry.settlement.kind === 'restock').reverse();
  const unfinished = operations.filter(({ settlement }) => settlement.status === 'ready' || settlement.status === 'pending').slice(0, 16);
  const finished = operations.filter(({ settlement }) => settlement.status !== 'ready' && settlement.status !== 'pending').slice(0, 16);
  return {
    mode, wallet, bag: owner.bag, delivered: owner.delivered,
    stock: { 'storm-filter': Math.max(0, book.stock['storm-filter'] - reserved(book, 'glasswind')),
      'salt-crate': Math.max(0, book.stock['salt-crate'] - reserved(book, 'windscar')) },
    balances: { WIND: coins(owner.coins.WIND), GLASS: coins(owner.coins.GLASS) },
    stall: book.stall && { ...book.stall, mine: book.stall.owner === identity },
    live: { bank: false, checkout: false, worker: false, pools: [] },
    operations: [...unfinished, ...finished].map((entry) => entry.settlement),
  };
}

export function claimStall(book: MarketBook, identity: string) {
  if (book.stall?.owner === identity) return;
  if (book.stall) throw new MarketError('Another Mukaeb is already running this stall.');
  book.stall = { owner: identity, clerk: false, item: null, price: null };
}

function ownedStall(book: MarketBook, identity: string) {
  if (book.stall?.owner !== identity) throw new MarketError('Only this stall’s owner can manage it.');
  return book.stall;
}

export function listItem(book: MarketBook, identity: string, mode: MarketMode, item: MarketItem, price: number) {
  const stall = ownedStall(book, identity);
  if (reserved(book, 'stall')) throw new MarketError('A shopper has reserved the current listing.');
  const bag = player(book, identity, mode).bag;
  if (stall.item !== item && bag[item] < 1) throw new MarketError('Carry this item before listing it.');
  if (stall.item) bag[stall.item]++;
  bag[item]--;
  Object.assign(stall, { item, price });
}

export function assignClerk(book: MarketBook, identity: string) {
  ownedStall(book, identity).clerk = true;
}

export function deliver(book: MarketBook, identity: string, mode: MarketMode) {
  const owner = player(book, identity, mode);
  if (owner.delivered) return 'The caravan already has its filter.';
  if (!owner.bag['storm-filter']) throw new MarketError('Bring a storm filter to the loading rack.');
  owner.bag['storm-filter']--;
  owner.bag['salt-crate']++;
  owner.delivered = true;
  return 'The filter is fitted. The caravan can leave, and the driver gives you a salt crate.';
}

function saleTerms(book: MarketBook, station: MarketSeller, merchant: string):
{ item: MarketItem; coin: MarketCoin; price: number; seller: string; quantity: number } {
  if (station === 'stall') {
    if (!book.stall?.item || !book.stall.price || !book.stall.clerk) throw new MarketError('The clerk is waiting for stock.');
    return { item: book.stall.item, coin: 'GLASS' as const, price: book.stall.price, seller: book.stall.owner, quantity: 1 };
  }
  const item = station === 'glasswind' ? 'storm-filter' : 'salt-crate';
  const { coin } = marketDefinition.goods[item];
  const price = book.world?.routes[item].price ?? marketDefinition.goods[item].price;
  return { item, coin, price, seller: merchant, quantity: book.stock[item] };
}

export function offerSale(book: MarketBook, buyer: string, station: MarketSeller, merchant: string, now = Date.now()) {
  const previous = Object.values(book.sales).find((sale) => sale.buyer === buyer && sale.station === station &&
    (sale.phase === 'issued' || sale.phase === 'offered' && sale.expiresAt > now));
  if (previous) return previous;
  const { quantity, ...listing } = saleTerms(book, station, merchant);
  if (listing.seller === buyer) throw new MarketError('This is your own stall.');
  if (quantity <= reserved(book, station, now)) throw new MarketError('The shelf is empty or its stock has been reserved.');
  const sale: Sale = { ...listing, id: randomUUID(), buyer, station, expiresAt: now + offerLife, phase: 'offered' };
  book.sales[sale.id] = sale;
  return sale;
}

export function ownedSale(book: MarketBook, buyer: string, id: string) {
  const sale = book.sales[id];
  if (sale?.buyer !== buyer) throw new MarketError('The purchase was not found for this wallet.');
  return sale;
}

export function fulfill(book: MarketBook, mode: MarketMode, sale: Sale) {
  if (sale.phase === 'paid') return;
  if (sale.phase === 'expired') throw new MarketError('The offer expired.');
  const owner = player(book, sale.buyer, mode);
  if (mode === 'fixture') {
    if (owner.coins[sale.coin] < sale.price * unit) throw new MarketError('You need more of the shop’s town currency.');
    owner.coins[sale.coin] -= sale.price * unit;
    if (sale.station === 'stall') player(book, sale.seller, mode).coins[sale.coin] += sale.price * unit;
    else if (book.world && book.guild) book.guild.shops[sale.station].funds[sale.coin] += sale.price * unit;
  }
  if (sale.station === 'stall' && book.stall) Object.assign(book.stall, { item: null, price: null });
  else book.stock[sale.item]--;
  owner.bag[sale.item]++;
  sale.fulfilledAt = Date.now();
  sale.phase = 'paid';
}

export function fixtureQuote(book: MarketBook, buyer: string, pool: MarketPool, from: MarketCoin, amount: number): Exchange {
  const to = from === 'WIND' ? 'GLASS' : 'WIND';
  const reserves = book.pool[pool];
  const net = amount * unit * 997 / 1000;
  const output = Math.floor(net * reserves[to] / (reserves[from] + net));
  if (pool === 'guarded' && to === 'GLASS' && reserves.netOutflow + output > 100 * unit) {
    throw new MarketError('The guarded counter is preserving its Glasswind reserves.');
  }
  return { id: randomUUID(), buyer, spent: false, pool, from, to, amount, expected: coins(output),
    minimum: coins(Math.floor(output * .995)), feeBps: 30, expiresAt: Date.now() + 120_000 };
}

export function fixtureExchange(book: MarketBook, quote: Exchange) {
  const owner = player(book, quote.buyer, 'fixture');
  if (owner.coins[quote.from] < quote.amount * unit) throw new MarketError('You do not have enough of this currency.');
  const refreshed = fixtureQuote(book, quote.buyer, quote.pool, quote.from, quote.amount);
  const output = Math.round(Number(refreshed.expected) * unit);
  if (output < Number(quote.minimum) * unit) throw new MarketError('The rate moved. Ask the teller for a new quote.');
  const reserves = book.pool[quote.pool];
  reserves[quote.from] += quote.amount * unit;
  reserves[quote.to] -= output;
  if (quote.pool === 'guarded') reserves.netOutflow += quote.to === 'GLASS' ? output : -quote.amount * unit;
  owner.coins[quote.from] -= quote.amount * unit;
  owner.coins[quote.to] += output;
}
