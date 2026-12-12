import { guildCatalog, guildFillCap, type GuildCommand, type GuildItem, type GuildOrderPreview, type GuildSaleLine, type GuildSalePlan } from '../../src/market/guildProtocol';
import type { MarketCoin, MarketMode } from '../../src/market/protocol';
import { MarketError, offerLife, type MarketBook } from './book';
import { day, guildCoins, guildJournal, initialGuildMandate, ownedShop, requestOnce, type GuildJournal, type GuildShopState } from './guild-book';
import { freeStock, postReviewedGuildAsk, remainingRuleUnits, termAmount } from './guild-orders';
import { confirmedGuildFills, publicGuildOrders } from './guild-read';
import { readGuildSaleIntent, type GuildSaleIntent } from './guild-sale-intent';
import { requireClerkShift, shiftUnavailable } from './guild-payroll';

type Proposal = Extract<GuildCommand, { type: 'propose-sale' }>;
type SaleReply = { guildSalePlan?: GuildSalePlan; message: string; dialogueSource: 'authored' };
type Price = Pick<GuildSaleLine, 'unitPrice' | 'basis'>;
type Board = { orders: ReturnType<typeof publicGuildOrders>; fills: ReturnType<typeof confirmedGuildFills>; now: number };

export function guildPriceBoard(book: MarketBook, guild: GuildJournal, now: number): Board {
  return { orders: publicGuildOrders(book, guild, now), fills: confirmedGuildFills(book, guild), now };
}

function priceObserved(price: number) { return Number.isSafeInteger(price) && price > 0 && price <= guildFillCap; }

export function guildMarketPrice(market: Board, guild: GuildJournal, shopId: string, mode: MarketMode, item: GuildItem, coin: MarketCoin): Price | null {
  const comparables = market.orders.filter((order) => {
    const counterparty = guild.shops[order.shopId];
    return order.shopId !== shopId && order.item === item && order.coin === coin && order.available > 0
      && priceObserved(order.price) && counterparty?.status === 'active' && (mode === 'fixture' || Boolean(counterparty.vault
        && counterparty.signer && (order.side === 'ask' || !counterparty.mandate.paused)));
  });
  const asks = comparables.filter((order) => order.side === 'ask');
  if (asks.length) return { unitPrice: asks.reduce((minimum, ask) => Math.min(minimum, ask.price), guildFillCap),
    basis: { kind: 'active-ask', observations: asks.length } };
  const sale = market.fills.find((fill) => fill.shopId !== shopId && fill.side === 'ask' && fill.item === item && fill.coin === coin
    && fill.quantity > 0 && fill.at <= market.now && fill.at > market.now - day && priceObserved(fill.price)
    && (mode === 'fixture' || /^0x[\da-f]{64}$/i.test(fill.receipt?.reference ?? '')));
  if (sale) return { unitPrice: sale.price, basis: { kind: 'recent-sale', observations: 1 } };
  const bids = comparables.filter((order) => order.side === 'bid');
  return bids.length ? { unitPrice: bids.reduce((maximum, bid) => Math.max(maximum, bid.price), 0),
    basis: { kind: 'funded-bid', observations: bids.length } } : null;
}

export function previewGuildOrder(book: MarketBook, mode: MarketMode, owner: string,
  { side, item, coin, quantity }: Extract<GuildCommand, { type: 'preview-order' }>, now = Date.now()): GuildOrderPreview {
  const guild = guildJournal(book, mode, now);
  const shop = ownedShop(guild, owner);
  const quote = guildMarketPrice(guildPriceBoard(book, guild, now), guild, shop.id, mode, item, coin);
  return quote ? { side, item, coin, quantity, price: quote.unitPrice, total: quote.unitPrice * quantity, basis: quote.basis }
    : { side, item, coin, quantity, price: null, total: null, reason: `No comparable price in ${coin}. Enter a fixed unit price.` };
}

function buildSaleLine(guild: GuildJournal, shop: GuildShopState, market: Board, mode: MarketMode,
  item: GuildItem, intent: GuildSaleIntent): { line?: GuildSaleLine; note?: string } {
  const name = guildCatalog[item].name;
  const stock = freeStock(guild, shop, item, market.now);
  if (stock <= 0) return intent.items.length === 1 ? { note: `${name} has no unlisted stock in your stall.` } : {};
  const oneOff = initialGuildMandate(shop);
  const rules = oneOff ? guildCoins.filter((coin) => !intent.coin || intent.coin === coin)
    .map((coin) => ({ item, side: 'ask' as const, coin, price: 1, quantity: guildFillCap }))
    : shop.mandate.rules.filter((rule) => rule.side === 'ask' && rule.item === item && (!intent.coin || intent.coin === rule.coin));
  if (!rules.length) return { note: `${name} has no approved ${intent.coin ? `${intent.coin} ` : ''}selling rule.` };
  const quotes = rules.flatMap((rule) => {
    const price = guildMarketPrice(market, guild, shop.id, mode, item, rule.coin);
    return price ? [{ rule, price }] : [];
  });
  const [quote] = quotes;
  if (!quote) return { note: `${name} has no current ask, recent sale, or funded bid in ${rules.map(({ coin }) => coin).join(' or ')}.` };
  if (quotes.length > 1) return { note: `Choose WIND or GLASS for ${name.toLowerCase()}. Both currencies have prices.` };
  const { rule, price } = quote;
  if (price.unitPrice < rule.price) return { note: `${name} is priced below your ${rule.price} ${rule.coin} minimum.` };
  const wanted = intent.quantity ?? stock;
  const approved = oneOff ? guildFillCap : remainingRuleUnits(guild, shop.id, rule, mode, market.now);
  const quantity = Math.min(wanted, stock, approved, Math.floor(guildFillCap / price.unitPrice));
  if (quantity <= 0) return { note: `${name} is already listed up to your approved quantity.` };
  return { line: { item, quantity, coin: rule.coin, ...price },
    ...(quantity < wanted ? { note: `${name} is limited to ${quantity} of ${wanted} units by stock, mandate, or the ${guildFillCap}-coin fill limit.` } : {}) };
}

function saleReply(message: string, guildSalePlan?: GuildSalePlan): SaleReply {
  return { message, guildSalePlan, dialogueSource: 'authored' };
}

export function proposeGuildSale(book: MarketBook, mode: MarketMode, owner: string, action: Proposal, now = Date.now()): SaleReply {
  const guild = guildJournal(book, mode, now);
  const shop = ownedShop(guild, owner);
  const plans = guild.salePlans ??= {};
  if (!requestOnce(guild, owner, action.id, { type: action.type, message: action.message.trim() })) {
    const previous = plans[action.id];
    if (!previous || previous.owner !== owner || previous.shopId !== shop.id) throw new MarketError('This review belongs to another stall.');
    return saleReply(previous.message, previous.plan);
  }
  function save(message: string, plan?: GuildSalePlan) {
    plans[action.id] = { owner, shopId: shop.id, message, plan };
    return saleReply(message, plan);
  }
  const shift = shiftUnavailable(shop, now);
  if (shift) return save(shift);
  if (shop.mandate.paused && !initialGuildMandate(shop)) return save('Your clerk is paused. Resume it before preparing a market-price sale.');
  if (mode === 'testnet' && (!shop.vault || !shop.signer)) return save('The stall needs its verified vault and clerk before preparing sales.');
  const intent = readGuildSaleIntent(action.message);
  if ('reason' in intent) return save(intent.reason);
  const market = guildPriceBoard(book, guild, now);
  const outcomes = intent.items.map((item) => buildSaleLine(guild, shop, market, mode, item, intent));
  const lines = outcomes.flatMap((outcome) => outcome.line ? [outcome.line] : []);
  const notes = outcomes.flatMap((outcome) => outcome.note ? [outcome.note] : []);
  if (!lines.length) return save(notes.join(' ') || 'Deposit goods into your stall before asking me to sell them.');
  const explanation = notes.join(' ') || 'Review the quoted items and amounts before putting them on the board.';
  return save('Your market-price listings are ready to review.', { id: action.id, explanation,
    expiresAt: now + offerLife, status: 'review', lines });
}

export function postGuildSalePlan(book: MarketBook, mode: MarketMode, owner: string, id: string, now = Date.now()): SaleReply {
  const guild = guildJournal(book, mode, now);
  const entry = guild.salePlans?.[id];
  if (!entry?.plan || entry.owner !== owner) throw new MarketError('Open a market-price review for your own stall first.');
  const { plan } = entry;
  if (plan.status === 'posted') return saleReply(entry.message, plan);
  const shop = ownedShop(guild, owner);
  if (entry.shopId !== shop.id) throw new MarketError('This review is for another stall.');
  requireClerkShift(shop, now);
  if (plan.expiresAt <= now) throw new MarketError('The market-price review expired. Ask the clerk to refresh it.');
  if (shop.mandate.paused && !initialGuildMandate(shop)) throw new MarketError('Your clerk is paused. Resume it before posting these listings.');
  const market = guildPriceBoard(book, guild, now);
  for (const line of plan.lines) {
    const current = guildMarketPrice(market, guild, shop.id, mode, line.item, line.coin);
    if (!current || current.unitPrice !== line.unitPrice || current.basis.kind !== line.basis.kind) {
      throw new MarketError(`The market price for ${guildCatalog[line.item].name.toLowerCase()} changed. Ask the clerk for a fresh review.`);
    }
    termAmount(line.unitPrice, line.quantity);
  }
  const orders = plan.lines.map((line) => postReviewedGuildAsk(book, mode, owner, { type: 'list', id: `${id}-${line.item}`,
    item: line.item, coin: line.coin, price: line.unitPrice, quantity: line.quantity }, now).id);
  entry.message = orders.length === 1 ? 'One listing is on the Guild board.' : `${orders.length} listings are on the Guild board.`;
  entry.plan = { ...plan, orders, status: 'posted' };
  return saleReply(entry.message, entry.plan);
}
