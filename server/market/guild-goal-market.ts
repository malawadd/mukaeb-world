import { clerkSupplyBlock, guildCatalog, guildFillCap, purchasePermissions, type GuildCommand, type GuildItemTerms, type GuildStrategyTerms } from '../../src/market/guildProtocol';
import type { MarketMode } from '../../src/market/protocol';
import { unit, type MarketBook } from './book';
import { guildAvailableCash, guildPurchaseScope, remainingGuildAuthority } from './guild-authority';
import { guildCoins, initialGuildMandate, type GuildJournal, type GuildShopState } from './guild-book';
import type { GoalIntent } from './guild-goal-intent';
import type { GuildGoalRecord } from './guild-goals';
import { freeStock, heldUnits, orderOpen, remainingRuleUnits, reservesBalance } from './guild-orders';
import { guildMarketPrice, guildPriceBoard } from './guild-sale';
import { shiftUnavailable } from './guild-payroll';
import { strategyTrade, strategyUnavailable } from './guild-strategy';

type Terms = GuildItemTerms & { quantity: number };
type Trade = Extract<GuildCommand, { type: 'list' | 'bid' | 'fill' }>;
export type GoalTrade = Extract<Trade, { type: 'list' | 'bid' }> & { manual?: true } | Extract<Trade, { type: 'fill' }>;
type TradeChoice = { action: GoalTrade; text: string } | { wait: string };

export function clerkOffers(market: ReturnType<typeof guildPriceBoard>, guild: GuildJournal, shop: GuildShopState,
  mode: MarketMode, { item, coin }: Pick<GuildItemTerms, 'item' | 'coin'>) {
  const offers = market.orders.filter((order) => order.shopId !== shop.id && order.side === 'ask'
    && order.item === item && order.coin === coin && order.available > 0).sort((a, b) => a.price - b.price);
  const blocked = (order: typeof offers[number]) => clerkSupplyBlock(order, guild.shops[order.shopId], mode === 'testnet');
  const best = offers.find((order) => !blocked(order));
  return { best, unavailableSeller: !best && offers.length ? blocked(offers[0]) : undefined };
}

export function goalAvailability(shop: GuildShopState, mode: MarketMode, terms: Terms | GuildStrategyTerms, now: number) {
  const shift = shiftUnavailable(shop, now);
  if (shift) return shift;
  if (mode === 'testnet' && (!shop.vault || !shop.signer)) return 'The stall needs a verified vault and clerk.';
  if (terms.kind === 'strategy') return strategyUnavailable(shop, terms, mode, now);
  if (shop.mandate.paused && (terms.kind === 'stock' || !initialGuildMandate(shop))) return 'The clerk’s authority is paused.';
  const { item, coin, limit } = terms;
  const buyRule = shop.mandate.rules.find((entry) => entry.side === 'bid' && entry.item === item && entry.coin === coin);
  const cap = Math.min(buyRule?.price ?? guildFillCap, guildPurchaseScope(shop, item, coin)?.maxUnitPrice ?? 0);
  if (terms.kind === 'stock' && (!shop.mandateApproved || shop.mandate.budget[coin] <= 0
    || limit > cap)) {
    return `Approve a ${coin} spending limit for ${guildCatalog[item].name.toLowerCase()} at up to ${limit} ${coin} per unit.`;
  }
  if (terms.kind === 'stock' && mode === 'testnet' && (!shop.vaultAuthority || shop.vaultAuthority.paused
    || shop.vaultAuthority.deadlines[coin] <= now)) return `Confirm active ${coin} authority with your wallet.`;
  const rule = shop.mandate.rules.find((entry) => entry.side === 'ask' && entry.item === item && entry.coin === coin);
  if (terms.kind === 'sell' && rule && limit < rule.price) return `The clerk’s selling rule has a ${rule.price} ${coin} minimum.`;
  return undefined;
}

export function goalTerms(book: MarketBook, guild: GuildJournal, shop: GuildShopState, mode: MarketMode,
  intent: GoalIntent, now: number): Terms | string {
  const { kind, item } = intent;
  const market = guildPriceBoard(book, guild, now);
  const quotes = guildCoins.map((coin) => ({ coin, scope: guildPurchaseScope(shop, item, coin),
    quote: guildMarketPrice(market, guild, shop.id, mode, item, coin) }));
  const choices = intent.coin ? quotes.filter(({ coin }) => coin === intent.coin)
    : quotes.filter(({ scope, quote }) => kind === 'stock' ? scope : quote);
  if (choices.length !== 1) return 'Name WIND or GLASS so I can keep the two markets separate.';
  const { coin, quote, scope } = choices[0];
  const rule = shop.mandate.rules.find((entry) => entry.side === 'ask' && entry.item === item && entry.coin === coin);
  const buyRule = shop.mandate.rules.find((entry) => entry.side === 'bid' && entry.item === item && entry.coin === coin);
  const limit = intent.limit ?? (kind === 'stock' ? scope && Math.min(scope.maxUnitPrice, buyRule?.price ?? guildFillCap)
    : quote && Math.max(quote.unitPrice, rule?.price ?? 1));
  if (!limit) return `Give me a price limit or wait for a market price for ${guildCatalog[item].name.toLowerCase()}.`;
  const quantity = intent.quantity ?? Math.min(guildFillCap, Math.max(0, freeStock(guild, shop, item, now)));
  if (quantity <= 0) return `There’s no unlisted ${guildCatalog[item].name.toLowerCase()} in the stall.`;
  return { kind, item, coin, limit, quantity };
}

export function starterGoalTerms(book: MarketBook, guild: GuildJournal, shop: GuildShopState, mode: MarketMode,
  message: string, now: number): Terms | string {
  const shift = shiftUnavailable(shop, now);
  if (shift) return shift;
  const permitted = purchasePermissions(shop.mandate).filter(({ coin }) => shop.mandate.budget[coin] > 0);
  if (!shop.mandateApproved || shop.mandate.paused || !permitted.length) return 'Approve a spending limit in Treasury first.';
  const currencies = new Set(message.toUpperCase().match(/\b(?:WIND|GLASS)\b/g));
  const choices = permitted.filter(({ coin }) => !currencies.size || currencies.has(coin));
  if (!choices.length) return 'Approve purchases in that currency in Treasury, or use an already approved currency.';
  const market = guildPriceBoard(book, guild, now);
  const ranked = choices.flatMap(({ item, coin, maxUnitPrice }) => {
    const rule = shop.mandate.rules.find((entry) => entry.side === 'bid' && entry.item === item && entry.coin === coin);
    const limit = Math.min(maxUnitPrice, rule?.price ?? guildFillCap);
    const quote = guildMarketPrice(market, guild, shop.id, mode, item, coin);
    const stock = shop.stock[item] ?? 0;
    if (!quote || quote.unitPrice > limit || goalAvailability(shop, mode, { kind: 'stock', item, coin, limit, quantity: 1 }, now)) return [];
    const buyingPower = Math.min(guildAvailableCash(guild, shop, coin, mode, now), remainingGuildAuthority(guild, shop, coin, mode, now));
    const units = Math.min(4, guildFillCap - stock, Math.floor(buyingPower / (quote.unitPrice * unit)),
      rule ? remainingRuleUnits(guild, shop.id, rule, mode, now) : guildFillCap);
    return units > 0 && !goalBuyOrders(guild, shop.id, item, coin, mode, now).length
      ? [{ item, coin, limit, stock, units }] : [];
  }).sort((a, b) => a.stock - b.stock || b.units - a.units);
  const choice = ranked[0];
  if (choice) return { kind: 'stock', item: choice.item, coin: choice.coin, limit: choice.limit, quantity: choice.stock + choice.units };
  const approved = [...new Set(choices.map(({ coin }) => coin))];
  const matchingPrices = choices.some(({ item, coin }) => guildMarketPrice(market, guild, shop.id, mode, item, coin));
  const unavailableSeller = choices.map((entry) => clerkOffers(market, guild, shop, mode, entry).unavailableSeller).find(Boolean);
  if (unavailableSeller) return unavailableSeller;
  if (matchingPrices) return `I see prices in ${approved.join(' or ')}, but no new bid fits the current limits, available funds, and open orders. Check Treasury and Buying.`;
  const alternatives = guildCoins.filter((other) => !approved.includes(other)
    && choices.some(({ item }) => guildMarketPrice(market, guild, shop.id, mode, item, other)));
  const pricedElsewhere = alternatives.length ? ` I see prices in ${alternatives.join(' and ')}. Fund and approve that currency to use those prices.` : '';
  return `There’s no ${approved.join(' or ')} price for the approved goods. You can set a fixed price in Buying.${pricedElsewhere}`;
}

export function goalBuyOrders(guild: GuildJournal, shopId: string, item: GuildItemTerms['item'], coin: GuildItemTerms['coin'],
  mode: MarketMode, now: number) {
  return Object.values(guild.orders).filter((order) => order.shopId === shopId && order.item === item && order.coin === coin
    && reservesBalance(order, mode, now));
}

export function goalProgress(guild: GuildJournal, shop: GuildShopState, record: GuildGoalRecord) {
  const goal = record.goal!;
  if (goal.kind === 'strategy') return (record.bids?.length ?? 0) + record.listings.length;
  if (goal.kind === 'stock') return Math.min(goal.quantity, shop.stock[goal.item] ?? 0);
  const orders = new Set(record.listings);
  const deliveries = new Set(record.deliveries);
  return Math.min(goal.quantity, Object.values(guild.fills).reduce((total, fill) =>
    total + (orders.has(fill.orderId) || fill.matchedAskId && orders.has(fill.matchedAskId) || deliveries.has(fill.id) ? fill.quantity : 0), 0));
}

export function chooseGoalTrade(book: MarketBook, guild: GuildJournal, shop: GuildShopState, record: GuildGoalRecord,
  mode: MarketMode, now: number, id: string): TradeChoice {
  const goal = record.goal!;
  if (goal.kind === 'strategy') return strategyTrade(book, guild, shop, record, goal, mode, now, id);
  const { item, coin, limit } = goal;
  const market = guildPriceBoard(book, guild, now);
  const quote = guildMarketPrice(market, guild, shop.id, mode, item, coin);
  const outstanding = goal.quantity - goalProgress(guild, shop, record);
  const name = guildCatalog[item].name.toLowerCase();
  if (goal.kind === 'stock') {
    const { best, unavailableSeller } = clerkOffers(market, guild, shop, mode, goal);
    const bids = goalBuyOrders(guild, shop.id, item, coin, mode, now);
    const open = bids.filter((order) => orderOpen(order, now));
    const fundedUnits = open.reduce((total, order) => total + order.remaining, 0);
    const topBid = Math.max(...open.map((order) => order.price));
    if (unavailableSeller) return { wait: unavailableSeller };
    if (fundedUnits && quote?.basis.kind === 'active-ask' && topBid < quote.unitPrice) {
      return { wait: `Our bid is ${topBid} ${coin}. The lowest ask is ${quote.unitPrice}. Cancel the lower bid in Orders to reprice it.` };
    }
    if (fundedUnits) return { wait: `Waiting for ${fundedUnits} ${name} already on your buy orders.` };
    if (bids.length) return { wait: 'Waiting for the previous buy order to confirm or release its reserve.' };
    if (!quote) return { wait: `Waiting for a ${coin} price for ${name}.` };
    const price = best?.price ?? quote.unitPrice;
    if (price > limit) return { wait: `The ${name} market is ${price} ${coin}, above your ${limit} ${coin} limit.` };
    const spendable = Math.min(guildAvailableCash(guild, shop, coin, mode, now), remainingGuildAuthority(guild, shop, coin, mode, now));
    const rule = shop.mandate.rules.find((rule) => rule.item === item && rule.coin === coin && rule.side === 'bid');
    const allowed = rule ? remainingRuleUnits(guild, shop.id, rule, mode, now) : guildFillCap;
    const quantity = Math.min(outstanding, allowed, Math.floor(spendable / (price * unit)), Math.floor(guildFillCap / price));
    if (quantity <= 0) return { wait: `Waiting for available ${coin} and approved spending authority.` };
    return { action: { type: 'bid', id, item, coin, price, quantity }, text: `Reserved ${price * quantity} ${coin} to buy ${quantity} ${name}.` };
  }
  const selling = Object.values(guild.reservations).filter((entry) => entry.phase === 'issued'
    && entry.matchedAskId && record.listings.includes(entry.matchedAskId)).reduce((sum, entry) => sum + entry.quantity, 0);
  const listed = record.listings.reduce((total, id) => {
    const order = guild.orders[id];
    return total + (order && orderOpen(order, now) ? order.remaining : heldUnits(guild, id, now));
  }, selling);
  if (listed >= outstanding) return { wait: `Waiting for shoppers to buy ${listed} listed ${name}.` };
  const stock = Math.min(freeStock(guild, shop, item, now), outstanding - listed);
  if (stock <= 0) return { wait: `Waiting for unlisted ${name} to be deposited.` };
  const rule = shop.mandate.rules.find((rule) => rule.side === 'ask' && rule.item === item && rule.coin === coin);
  const approved = rule ? remainingRuleUnits(guild, shop.id, rule, mode, now) : 0;
  const demand = approved > 0 && !shop.mandate.paused ? market.orders.filter((order) => {
    const other = guild.shops[order.shopId];
    return order.shopId !== shop.id && order.side === 'bid' && order.item === item && order.coin === coin && order.price >= limit
      && order.available > 0 && (mode === 'fixture' || Boolean(other?.vault && other.signer && !other.mandate.paused));
  }).sort((a, b) => b.price - a.price)[0] : null;
  if (demand) {
    const quantity = Math.min(stock, approved, demand.available, Math.floor(guildFillCap / demand.price));
    return { action: { type: 'fill', id, orderId: demand.id, quantity, fromShop: true },
      text: `Delivered ${quantity} ${name} into a funded bid at ${demand.price} ${coin} each.` };
  }
  if (!quote || quote.unitPrice < limit) return { wait: `Waiting for ${name} to reach ${limit} ${coin}.` };
  const price = quote.unitPrice;
  const quantity = Math.min(stock, rule ? approved : guildFillCap, Math.floor(guildFillCap / price));
  if (!quantity) return { wait: 'The approved selling quantity is already listed.' };
  return { action: { type: 'list', id, item, coin, price, quantity, manual: true },
    text: `Listed ${quantity} ${name} at ${price} ${coin} each.` };
}
