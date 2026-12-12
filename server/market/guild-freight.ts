import { randomBytes } from 'node:crypto';
import type { Hex } from 'viem';
import type { GuildServiceReceipt } from '../../src/market/guildProtocol';
import { MarketError, type MarketBook } from './book';
import { day, guildJournal, ownedShop, requestOnce, type GuildJournal, type GuildShopState } from './guild-book';
import { freightBudget, freightRead, guildFreightConfig, settleFreightPayment, signFreightAuthorization,
  validFreightSignature } from './guild-freight-chain';
import { decodeFreightHeader, encodeFreightHeader, freightCatalog, freightEstimate, freightListing, freightNonce, freightPrice,
  freightTimeout, freightTotal, makeFreightPayment, parseFreightPayment, paymentRequired, quoteResponse, validateFreightListing,
  type FreightAuthorization } from './guild-freight-protocol';
import type { MarketStore } from './store';
import { requireClerkShift } from './guild-payroll';

type FreightTicket = {
  id: string; owner: string; shopId: string; authorization: FreightAuthorization; fromBlock: string;
  phase: 'pending' | 'expired' | 'paid'; quote?: GuildServiceReceipt;
};

const ticketKey = (store: MarketStore, id: string) => `${store.marketId}:guild:freight:ticket:${id}`;
const shopKey = (store: MarketStore, id: string) => `${store.marketId}:guild:freight:shop:${id}`;
const nonceKey = (store: MarketStore, nonce: Hex) => `${store.marketId}:guild:freight:nonce:${nonce}`;
const aliasKey = (store: MarketStore, id: string) => `${store.marketId}:guild:freight:alias:${id}`;

export function practiceFreightQuote(book: MarketBook, owner: string, id: string, now = Date.now()) {
  const guild = guildJournal(book, 'fixture', now);
  const shop = ownedShop(guild, owner);
  const quotes = guild.freightQuotes ??= {};
  const previous = quotes[shop.id];
  const fresh = requestOnce(guild, owner, id, 'freight-quote');
  if (previous && (!fresh || previous.at + day > now)) return previous;
  requireClerkShift(shop, now);
  if (shop.mandate.paused) throw new MarketError('Resume your clerk before requesting a freight quote.');
  const quote = { id, at: now, total: freightTotal, estimate: freightEstimate };
  quotes[shop.id] = quote;
  return quote;
}

function existingTicket(store: MarketStore, guild: GuildJournal, shop: GuildShopState, id: string) {
  const actualId = store.payload<string>(aliasKey(store, id)) ?? id;
  const exact = store.payload<FreightTicket>(ticketKey(store, actualId));
  if (exact && (exact.owner !== shop.owner || exact.shopId !== shop.id)) throw new MarketError('That freight ticket belongs to another shop.');
  if (exact?.phase === 'expired') throw new MarketError('This freight authorization expired unused. Request a new quote.');
  if (exact) return exact;
  const currentId = store.payload<string>(shopKey(store, shop.id));
  const current = currentId && store.payload<FreightTicket>(ticketKey(store, currentId));
  if (current && (current.phase === 'pending' || current.quote && current.quote.at + day > Date.now())) {
    requestOnce(guild, shop.owner, id, 'freight-quote');
    store.savePayload(aliasKey(store, id), current.id);
    return current;
  }
  requireClerkShift(shop, Date.now());
  if (shop.mandate.paused) throw new MarketError('Resume your clerk before requesting a freight quote.');
  return null;
}

function stageFreight(store: MarketStore, owner: string, id: string, authorization: FreightAuthorization, fromBlock: bigint) {
  // The first write records the full authorization before any signature reaches the facilitator.
  return store.change('testnet', (book) => {
    const guild = guildJournal(book, 'testnet');
    const shop = ownedShop(guild, owner);
    const existing = existingTicket(store, guild, shop, id);
    if (existing) return existing;
    requestOnce(guild, owner, id, 'freight-quote');
    const ticket: FreightTicket = { id, owner, shopId: shop.id, authorization, fromBlock: fromBlock.toString(), phase: 'pending' };
    store.savePayload(ticketKey(store, id), ticket);
    store.savePayload(shopKey(store, shop.id), id);
    store.savePayload(nonceKey(store, authorization.nonce), id);
    return ticket;
  });
}

function finishFreight(store: MarketStore, ticket: FreightTicket, hash: Hex | null) {
  return store.change('testnet', (book) => {
    const current = store.payload<FreightTicket>(ticketKey(store, ticket.id));
    if (!current) throw new MarketError('The Guild lost this freight ticket.');
    if (current.phase === 'paid') return current.quote!;
    if (!hash) {
      store.savePayload(ticketKey(store, ticket.id), { ...current, phase: 'expired' } satisfies FreightTicket);
      return null;
    }
    const guild = guildJournal(book, 'testnet');
    const quote = { id: current.id, at: Date.now(), total: freightTotal, estimate: freightEstimate,
      receipt: { reference: hash, url: `https://sepolia.basescan.org/tx/${hash}` } };
    (guild.freightQuotes ??= {})[ticket.shopId] = quote;
    store.savePayload(ticketKey(store, ticket.id), { ...current, phase: 'paid', quote } satisfies FreightTicket);
    return quote;
  });
}

export async function serveGuildFreightQuote(store: MarketStore, origin: string, header: string | null) {
  const config = guildFreightConfig();
  if (!config) return Response.json({ error: 'The Guild freight budget is unavailable.' }, { status: 503 });
  if (!header) return paymentRequired(origin, config.payTo);
  const payload = decodeFreightHeader(header);
  const id = store.payload<string>(nonceKey(store, freightNonce(payload)));
  const ticket = id && store.payload<FreightTicket>(ticketKey(store, id));
  if (!ticket || ticket.phase === 'expired') throw new MarketError('Request an active freight authorization at the Guild.');
  const listing = freightListing(origin, config.payTo);
  const payment = parseFreightPayment(payload, listing, ticket.authorization);
  await validFreightSignature(payment.payload);
  if (ticket.quote?.receipt) return quoteResponse(ticket.quote.receipt.reference as Hex, ticket.authorization.from);
  const client = await freightRead();
  const outcome = await settleFreightPayment(client, payment, BigInt(ticket.fromBlock));
  const quote = finishFreight(store, ticket, outcome.hash);
  if (!quote?.receipt) throw new MarketError('The freight authorization expired unused. Request a new quote.');
  return quoteResponse(quote.receipt.reference as Hex, ticket.authorization.from);
}

export async function buyGuildFreightQuote(store: MarketStore, owner: string, id: string, origin: string) {
  let ticket = store.change('testnet', (book) => {
    const guild = guildJournal(book, 'testnet');
    return existingTicket(store, guild, ownedShop(guild, owner), id);
  });
  if (ticket?.quote) return ticket.quote;
  const config = guildFreightConfig();
  if (!config) throw new MarketError('Configure the Guild’s dedicated Base Sepolia freight budget.');
  const { items } = freightCatalog(origin, config.payTo);
  const published = items.find((item) => item.resource === freightListing(origin, config.payTo).resource.url);
  if (!published) throw new MarketError('The Guild freight desk is missing from the catalogue.');
  const initial = await serveGuildFreightQuote(store, origin, null);
  if (initial.status !== 402) throw new MarketError('The freight desk did not request an x402 payment.');
  const required = validateFreightListing(decodeFreightHeader(initial.headers.get('payment-required')), origin, config.payTo);
  validateFreightListing({ x402Version: published.x402Version, resource: { url: published.resource }, accepts: published.accepts },
    origin, config.payTo);
  if (!ticket) {
    const client = await freightRead();
    await freightBudget(client, config.payer.address);
    const block = await client.getBlock();
    ticket = stageFreight(store, owner, id, { from: config.payer.address, to: config.payTo, value: freightPrice,
      validAfter: (block.timestamp - 60n).toString(), validBefore: (block.timestamp + BigInt(freightTimeout) - 60n).toString(),
      nonce: `0x${randomBytes(32).toString('hex')}` }, block.number);
  }
  if (ticket.quote) return ticket.quote;
  const signature = await signFreightAuthorization(config, ticket.authorization);
  const payment = makeFreightPayment(required, ticket.authorization, signature);
  await serveGuildFreightQuote(store, origin, encodeFreightHeader(payment));
  const confirmed = store.payload<FreightTicket>(ticketKey(store, ticket.id))?.quote;
  if (!confirmed) throw new MarketError('The original freight request is still settling.');
  return confirmed;
}
