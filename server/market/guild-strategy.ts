import { clerkSupplyBlock, guildCatalog, guildFillCap, purchasePermissions, type GuildItem, type GuildPurchaseScope,
  type GuildStrategy, type GuildStrategyTerms } from '../../src/market/guildProtocol';
import type { MarketCoin, MarketMode } from '../../src/market/protocol';
import { unit, type MarketBook } from './book';
import { guildAvailableCash, guildPurchaseScope, remainingGuildAuthority } from './guild-authority';
import { day, guildCoins, type GuildJournal, type GuildShopState } from './guild-book';
import type { GoalTrade } from './guild-goal-market';
import type { GuildGoalRecord } from './guild-goals';
import { freeStock, heldUnits, orderOpen, remainingRuleUnits, reservesBalance } from './guild-orders';
import { guildPriceBoard } from './guild-sale';
import { worldDemand } from './world-history';

type Choice = { action: GoalTrade; text: string } | { wait: string };
type Market = ReturnType<typeof guildPriceBoard>;

export function strategyIntent(message: string): GuildStrategy | undefined {
  const text = message.trim().toLowerCase().replace(/[?!.,]+$/g, '').replace(/^(?:please |just )+/g, '');
  if (/^(?:restock|replenish|stock up on) (?:everything|it all|all(?: goods| items)?|the (?:shop|stall))$/.test(text)) return 'restock';
  if (/^(?:buy|stock) (?:useful (?:goods|items|stuff)|what(?:'s|’s|s| is) useful|what (?:people|buyers) (?:want|need))$/.test(text)) return 'useful';
  if (/^(?:(?:maximi[sz]e|increase) (?:my |our )?profits?|make (?:as much profit as possible|a profit)|trade for profit)$/.test(text)) return 'profit';
}

export function reviewStrategy(shop: GuildShopState, strategy: GuildStrategy): GuildStrategyTerms | string {
  const budget = { ...shop.mandate.budget };
  const scope = purchasePermissions(shop.mandate).filter(({ coin }) => budget[coin] > 0).map((entry) => {
    const rule = shop.mandate.rules.find((rule) => rule.side === 'bid' && rule.item === entry.item && rule.coin === entry.coin);
    return { ...entry, maxUnitPrice: Math.min(entry.maxUnitPrice, rule?.price ?? guildFillCap) };
  });
  if (!shop.mandateApproved || !scope.length) return 'Choose goods and approve a spending limit in Treasury first.';
  return { kind: 'strategy', strategy, scope, budget };
}

function authorized(shop: GuildShopState, entry: GuildPurchaseScope, mode: MarketMode, now: number) {
  const permission = guildPurchaseScope(shop, entry.item, entry.coin);
  if (!permission || !shop.mandateApproved || !shop.mandate.budget[entry.coin]) return false;
  const live = shop.vaultAuthority;
  return mode === 'fixture' || Boolean(live && !live.paused && live.deadlines[entry.coin] > now);
}

export function strategyUnavailable(shop: GuildShopState, terms: GuildStrategyTerms, mode: MarketMode, now: number) {
  if (shop.packed) return 'Reopen the stall before starting a goal.';
  if (shop.mandate.paused) return 'Resume the clerk’s trading mandate first.';
  if (!terms.scope.some((entry) => authorized(shop, entry, mode, now))) return 'Renew trading limits for the reviewed goods in Treasury.';
}

function purchasingPower(guild: GuildJournal, shop: GuildShopState, record: GuildGoalRecord, goal: GuildStrategyTerms,
  mode: MarketMode, now: number) {
  // A later allowance increase or a daily budget reset cannot increase this reviewed goal's total.
  const budget = { ...goal.budget };
  for (const orderId of record.bids ?? []) {
    const order = guild.orders[orderId];
    if (!order) continue;
    const units = reservesBalance(order, mode, now) ? order.quantity : order.quantity - order.remaining;
    budget[order.coin] -= units * order.price;
  }
  for (const coin of guildCoins) {
    budget[coin] = Math.floor(Math.min(budget[coin], guildAvailableCash(guild, shop, coin, mode, now) / unit,
      remainingGuildAuthority(guild, shop, coin, mode, now) / unit));
  }
  return budget;
}

function acquisitions(guild: GuildJournal, record: GuildGoalRecord, item: GuildItem, coin: MarketCoin) {
  const purchases = new Set(record.bids);
  return Object.values(guild.fills).filter((fill) => purchases.has(fill.orderId) && fill.item === item && fill.coin === coin);
}

export function profitSuppliers(guild: GuildJournal, record: GuildGoalRecord, item: GuildItem, coin: MarketCoin): string[] {
  const sellers = acquisitions(guild, record, item, coin).flatMap((fill) => guild.reservations[fill.id]?.actorShopId ?? []);
  return [...new Set(sellers)];
}

function resale(guild: GuildJournal, shop: GuildShopState, record: GuildGoalRecord, item: GuildItem, coin: MarketCoin,
  mode: MarketMode, now: number, id: string, bids: Market['orders']): Choice | undefined {
  const acquired = acquisitions(guild, record, item, coin);
  if (!acquired.length) return;
  const suppliers = profitSuppliers(guild, record, item, coin);
  const bestBid = bids.find((bid) => !suppliers.includes(bid.shopId))?.price ?? 0;
  const cost = Math.max(...acquired.map((fill) => fill.price));
  const inventory = acquired.reduce((sum, fill) => sum + fill.quantity, 0);
  const soldOrListed = record.listings.reduce((total, orderId) => {
    const order = guild.orders[orderId];
    if (order?.item !== item || order.coin !== coin) return total;
    return total + (orderOpen(order, now) ? order.quantity : order.quantity - order.remaining + heldUnits(guild, orderId, now));
  }, 0);
  const available = Math.min(freeStock(guild, shop, item, now), inventory - soldOrListed);
  if (available <= 0) return;
  const rule = shop.mandate.rules.find((rule) => rule.side === 'ask' && rule.item === item && rule.coin === coin);
  const price = Math.max(bestBid, cost + 1, rule?.price ?? 1);
  const allowed = rule ? remainingRuleUnits(guild, shop.id, rule, mode, now) : guildFillCap;
  const quantity = Math.min(available, allowed, Math.floor(guildFillCap / price));
  if (!quantity) return { wait: 'Your selling rule is already committed. Check open listings.' };
  // Starting this strategy explicitly approves resale of these purchases only, including shops without a standing ask rule.
  return { action: { type: 'list', id, item, coin, price, quantity, manual: true },
    text: `Listed ${quantity} ${guildCatalog[item].name.toLowerCase()} at ${price} ${coin} each. Cost up to ${cost} each.` };
}

function quotes(market: Market, guild: GuildJournal, shop: GuildShopState, item: GuildItem, coin: MarketCoin, mode: MarketMode) {
  let supplyBlock: string | undefined;
  const orders = market.orders.filter((order) => {
    if (order.shopId === shop.id || order.item !== item || order.coin !== coin || !order.available) return false;
    const other = guild.shops[order.shopId];
    const blocked = clerkSupplyBlock(order, other, mode === 'testnet');
    if (order.side === 'ask' && blocked) { supplyBlock = blocked; return false; }
    return other?.status === 'active' && !other.packed && (mode === 'fixture' || Boolean(other.vault && other.signer))
      && (order.side === 'ask' || !other.mandate.paused);
  });
  const ask = orders.filter((entry) => entry.side === 'ask').sort((a, b) => a.price - b.price)[0];
  const bids = orders.filter((entry) => entry.side === 'bid').sort((a, b) => b.price - a.price);
  const world = mode === 'fixture' ? guild.worldHistory : undefined;
  const sales = market.fills.filter((entry) => entry.shopId !== shop.id && entry.item === item && entry.coin === coin
    && (!world || entry.source !== 'world' || Object.hasOwn(guild.fills, entry.id))
    && entry.at > market.now - day && entry.at <= market.now && (mode === 'fixture' || /^0x[\da-f]{64}$/i.test(entry.receipt?.reference ?? '')));
  const demand = bids.reduce((sum, entry) => sum + entry.available, 0);
  const volume = sales.reduce((sum, entry) => sum + entry.quantity, world ? worldDemand(world, item, coin, market.now) : 0);
  return { ask, bids, demand, volume, supplyBlock };
}

export function strategyTrade(book: MarketBook, guild: GuildJournal, shop: GuildShopState, record: GuildGoalRecord,
  goal: GuildStrategyTerms, mode: MarketMode, now: number, id: string): Choice {
  const market = guildPriceBoard(book, guild, now);
  const funds = purchasingPower(guild, shop, record, goal, mode, now);
  const candidates: { score: number; choice: Choice }[] = [];
  const blockers = new Set<string>();
  const shelfNotes = new Set<string>();
  const profit = goal.strategy === 'profit';
  for (const entry of goal.scope) {
    if (!authorized(shop, entry, mode, now)) continue;
    const { item, coin } = entry;
    const name = guildCatalog[item].name.toLowerCase();
    const { ask, bids, demand, volume, supplyBlock } = quotes(market, guild, shop, item, coin, mode);
    if (profit) {
      const sale = resale(guild, shop, record, item, coin, mode, now, id, bids);
      if (sale && 'action' in sale) return sale;
      if (sale) { blockers.add(sale.wait); continue; }
      if (record.attempts + 1 >= record.goal!.quantity) { blockers.add('Saving the last order for resale.'); continue; }
    }
    const outstanding = Object.values(guild.orders).find((order) => order.shopId === shop.id && order.item === item
      && reservesBalance(order, mode, now));
    if (outstanding) {
      blockers.add(`A funded bid is already open for ${name}. Check Orders.`);
      continue;
    }
    const stock = shop.stock[item] ?? 0;
    const target = goal.strategy === 'restock' ? 2 : 4;
    if (!profit && stock >= target) { shelfNotes.add(`The ${name} shelf is full.`); continue; }
    if (!ask) {
      if (supplyBlock) blockers.add(supplyBlock);
      else shelfNotes.add(`No ${name} for sale in ${coin}.`);
      continue;
    }
    const { price } = ask;
    const rule = shop.mandate.rules.find((rule) => rule.side === 'bid' && rule.item === item && rule.coin === coin);
    const limit = Math.min(entry.maxUnitPrice, guildPurchaseScope(shop, item, coin)!.maxUnitPrice, rule?.price ?? guildFillCap);
    if (price > limit) { blockers.add(`${guildCatalog[item].name} costs ${price} ${coin}, above your ${limit} cap.`); continue; }
    const suppliers = profit ? profitSuppliers(guild, record, item, coin) : [];
    const buyer = bids.find((order) => order.shopId !== ask.shopId && !suppliers.includes(order.shopId));
    const floor = shop.mandate.rules.find((rule) => rule.side === 'ask' && rule.item === item && rule.coin === coin);
    if (profit && (!buyer || buyer.price <= price || buyer.price < (floor?.price ?? 1))) {
      blockers.add('No funded buyer covers the asking price plus a profit. I’ll keep watching.');
      continue;
    }
    const saleRoom = profit && floor ? remainingRuleUnits(guild, shop.id, floor, mode, now) : guildFillCap;
    const wanted = profit ? Math.min(buyer!.available, saleRoom, Math.floor(guildFillCap / buyer!.price)) : target - stock;
    const allowed = rule ? remainingRuleUnits(guild, shop.id, rule, mode, now) : guildFillCap;
    const quantity = Math.min(ask.available, wanted, allowed, Math.floor(funds[coin] / price), Math.floor(guildFillCap / price));
    if (quantity <= 0) {
      blockers.add(funds[coin] < price ? `Only ${funds[coin]} ${coin} left to spend. Check the vault and allowance.`
        : `The approved quantity for ${name} is already committed.`);
      continue;
    }
    const score = profit ? (buyer!.price - price) * quantity / Math.max(1, goal.budget[coin])
      : goal.strategy === 'restock' ? -stock : (demand * 2 + volume + 1) / ((stock + 1) * price);
    const text = `Bid for ${quantity} ${name} at ${price} ${coin} each.`;
    candidates.push({ score, choice: { action: { type: 'bid', id, item, coin, price, quantity }, text } });
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.choice ?? { wait: [...blockers, ...shelfNotes].slice(0, 2).join(' ') || 'Check trading limits in Treasury.' };
}
