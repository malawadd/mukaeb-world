import { guildCatalog, type GuildClerkGoal } from '../../src/market/guildProtocol';
import type { MarketCoin, MarketMode } from '../../src/market/protocol';
import { unit, type MarketBook } from './book';
import { guildAvailableCash, remainingGuildAuthority } from './guild-authority';
import { guildCoins, initialGuildMandate, type GuildJournal, type GuildShopState } from './guild-book';
import { chooseGoalTrade, clerkOffers, goalAvailability, goalBuyOrders, goalProgress, starterGoalTerms } from './guild-goal-market';
import type { GuildGoalRecord } from './guild-goals';
import { orderOpen } from './guild-orders';
import { shiftUnavailable } from './guild-payroll';
import { guildMarketPrice, guildPriceBoard } from './guild-sale';

type Question = 'status' | 'buy';

export function guildClerkQuestion(message: string): Question | null {
  const words = message.toLowerCase().trim().replace(/['’]/g, '').replace(/^(?:hey\s+)?clerk[,:\s]+/, '');
  if (/^(?:what|which|how much)\b.+\b(?:(?:can|could) (?:i|we|you) (?:buy|afford)|available to buy)\b/.test(words)
    || /^(?:can|could) (?:i|we) (?:buy|afford)\b/.test(words)) return 'buy';
  if (/^(?:why|how come|what(?: is|s) (?:stopping|preventing|keeping|holding))\b.+\b(?:buy\w*|trad\w*|sell\w*|sold|wait\w*|bid\w*|stock\w*|shopp\w*|anything|nothing)\b/.test(words)
    || /^(?:what(?: is|s)|check|show|tell me)\s+(?:(?:the|your|my|our)\s+)?(?:(?:trading|clerk|order|goal|shop)\s+)?(?:status|progress)\b/.test(words)
    || /^(?:what (?:are|have|were|did) you|whats (?:the status|happening|taking)|how(?:s| is) (?:the goal|trading|the clerk)|(?:check|show|tell me) (?:the |your )?(?:status|progress)|(?:trading )?status\b)/.test(words)
    || /^(?:are|have|did) you (?:buy\w*|bought|trad\w*|sell\w*|sold|bid\w*)\b/.test(words)) return 'status';
  return null;
}

function amount(raw: number, coin: MarketCoin) {
  return `${(raw / unit).toLocaleString('en-US', { maximumFractionDigits: 6 })} ${coin}`;
}

function funds(guild: GuildJournal, shop: GuildShopState, mode: MarketMode, now: number) {
  const current = guildCoins.filter((coin) => shop.funds[coin] > 0 || shop.mandate.budget[coin] > 0).map((coin) => {
    const cash = guildAvailableCash(guild, shop, coin, mode, now);
    const allowance = remainingGuildAuthority(guild, shop, coin, mode, now);
    return `${amount(cash, coin)} available and ${amount(allowance, coin)} left on the spending limit`;
  });
  return current.length ? `The stall has ${current.join(', plus ')}.` : 'The stall treasury is empty.';
}

function buyingOptions(book: MarketBook, guild: GuildJournal, shop: GuildShopState, mode: MarketMode, now: number) {
  const balances = funds(guild, shop, mode, now);
  if (shop.mandate.paused && !initialGuildMandate(shop)) return `My buying authority is paused. ${balances} Resume it in Treasury.`;
  if (mode === 'testnet' && shop.mandateApproved && !shop.vaultAuthority) return 'I’m waiting for Treasury to verify my Sepolia spending authority.';
  const suggestion = starterGoalTerms(book, guild, shop, mode, '', now);
  if (typeof suggestion === 'string') return `${balances} ${suggestion}`;
  const { item, coin, quantity, limit } = suggestion;
  const price = guildMarketPrice(guildPriceBoard(book, guild, now), guild, shop.id, mode, item, coin)?.unitPrice;
  if (price === undefined) return `${balances} I’ll check for an eligible board price before preparing a bid.`;
  const units = quantity - (shop.stock[item] ?? 0);
  return `${balances} The Guild board prices ${guildCatalog[item].name.toLowerCase()} at ${price} ${coin} each, within the ${limit} ${coin} cap. `
    + `I can propose a bid for ${units}. Choose Suggest restock to review it, then Start goal.`;
}

function pendingStatus(book: MarketBook, goal: GuildClerkGoal, pending: NonNullable<GuildGoalRecord['pending']>) {
  const settlement = book.operations[pending.action.id]?.settlement;
  const subject = pending.action.type === 'bid' ? 'buy bid' : 'delivery payment';
  const progress = settlement?.status === 'confirmed' ? `The ${subject} confirmed. I’m updating the Guild journal.`
    : settlement?.status === 'failed' ? `The original ${subject} failed. Check the goal’s recent activity.`
      : settlement?.hash || settlement?.receipts?.length ? `I’m checking the original ${subject} on Sepolia.`
        : `The ${subject} is queued. I’m checking it before it can appear on the Guild board.`;
  return goal.status === 'paused' ? `The goal is paused. ${progress}` : progress;
}

function activeBuyStatus(book: MarketBook, guild: GuildJournal, shop: GuildShopState, mode: MarketMode, goal: Exclude<GuildClerkGoal, { kind: 'strategy' }>,
  progress: number, now: number) {
  const { item, coin, limit, quantity } = goal;
  const name = guildCatalog[item].name.toLowerCase();
  const stock = `${progress} of ${quantity} ${name} stocked.`;
  const orders = goalBuyOrders(guild, shop.id, item, coin, mode, now);
  const open = orders.filter((order) => orderOpen(order, now));
  const market = guildPriceBoard(book, guild, now);
  const { best, unavailableSeller } = clerkOffers(market, guild, shop, mode, goal);
  if (open.length) {
    const settling = Object.values(guild.reservations).find((entry) => entry.matchedAskId && entry.phase === 'issued'
      && open.some((order) => order.id === entry.orderId));
    if (settling) return `${stock} A seller matched ${settling.quantity}. I’m checking the Sepolia payment.`;
    if (unavailableSeller) return `${stock} ${unavailableSeller} The bid is open to other shops.`;
    const topBid = Math.max(...open.map((order) => order.price));
    if (best && topBid < best.price) return `${stock} Our bid is ${topBid} ${coin}. The lowest ask is ${best.price}. Cancel the bid in Orders to reprice it.`;
    const units = open.reduce((total, order) => total + order.remaining, 0);
    const held = open.reduce((total, order) => total + order.price * order.remaining * unit, 0);
    return `${stock} I’m waiting for sellers to deliver ${units} from our funded bids. Those orders hold ${amount(held, coin)}. Open Orders to see them.`;
  }
  if (orders.some((order) => order.pending && order.expiresAt > now)) return `${stock} A previous buy bid is still confirming.`;
  if (orders.length) return `${stock} I’m waiting for the vault to release a previous bid’s reserve.`;
  const unavailable = goalAvailability(shop, mode, goal, now);
  if (unavailable) return `${stock} ${unavailable}`;
  if (unavailableSeller) return `${stock} ${unavailableSeller}`;
  const price = guildMarketPrice(market, guild, shop.id, mode, item, coin)?.unitPrice;
  if (price === undefined) return `${stock} I’m waiting for a ${coin} price. You can place a fixed-price bid in Buy while the goal waits.`;
  if (price > limit) return `${stock} The observed price is ${price} ${coin}, above your ${limit} ${coin} ceiling. I’ll wait for a lower price.`;
  const cash = guildAvailableCash(guild, shop, coin, mode, now);
  const allowance = remainingGuildAuthority(guild, shop, coin, mode, now);
  if (cash < price * unit) return `${stock} One costs ${price} ${coin} and the stall has ${amount(cash, coin)} available. Fund the stall in Treasury.`;
  if (allowance < price * unit) return `${stock} One costs ${price} ${coin} and only ${amount(allowance, coin)} remains on my spending limit. Check that limit and open bids.`;
  return `${stock} The board is at ${price} ${coin} each within your ${limit} ${coin} limit. I’ll check whether I can post a bid on the next market pass.`;
}

function idleStatus(book: MarketBook, guild: GuildJournal, shop: GuildShopState, mode: MarketMode, now: number) {
  const pending = Object.values(guild.clerkGoals ?? {}).filter(({ owner, shopId, goal, draftUntil }) =>
    owner === shop.owner && shopId === shop.id && goal?.status === 'draft' && draftUntil > now).at(-1);
  if (pending?.goal) return `My latest draft is still waiting for approval. ${pending.goal.summary} Review the draft and choose Start goal. If you reopened the stall, ask me for a fresh draft.`;
  const bids = Object.values(guild.orders).filter((order) => order.shopId === shop.id && order.side === 'bid' && orderOpen(order, now));
  if (bids.length) {
    const units = bids.reduce((total, order) => total + order.remaining, 0);
    return `I don’t have a started goal. Your open funded bids are waiting for ${units} units from sellers. Open Orders to see them.`;
  }
  return `I don’t have a started goal. ${buyingOptions(book, guild, shop, mode, now)}`;
}

export function answerGuildClerk(book: MarketBook, mode: MarketMode, owner: string, question: Question, now: number) {
  const guild = book.guild;
  const shop = guild && Object.values(guild.shops).find((entry) => entry.owner === owner && entry.status === 'active');
  if (!guild || !shop) return 'Register a stall at the Guild before giving its clerk a goal.';
  const shift = shiftUnavailable(shop, now);
  if (shift) return shift;
  if (question === 'buy') return buyingOptions(book, guild, shop, mode, now);
  const record = shop.clerkGoalId ? guild.clerkGoals?.[shop.clerkGoalId] : undefined;
  const goal = record?.goal;
  if (!goal || !record) return idleStatus(book, guild, shop, mode, now);
  if (record.pending) return pendingStatus(book, goal, record.pending);
  if (goal.status === 'expired' || goal.expiresAt <= now) return 'The goal expired. Review and start a new one to trade again.';
  if (goal.status === 'paused') return 'The goal is paused. Use Resume goal when you want me to trade again.';
  if (goal.status === 'draft') return 'Review the terms and choose Start goal before I begin.';
  const progress = goalProgress(guild, shop, record);
  if (goal.kind === 'strategy') {
    const blocked = goalAvailability(shop, mode, goal, now);
    if (blocked) return blocked;
    const choice = chooseGoalTrade(book, guild, shop, record, mode, now, 'status-check');
    return `${progress} of ${goal.quantity} orders placed. ${'wait' in choice ? choice.wait : 'Next order · ' + choice.text} ${funds(guild, shop, mode, now)}`;
  }
  if (goal.status === 'complete') return `I reached the ${goal.quantity}-unit goal for ${guildCatalog[goal.item].name.toLowerCase()}. Start a new goal to trade again.`;
  if (progress >= goal.quantity) return `The target of ${goal.quantity} ${guildCatalog[goal.item].name.toLowerCase()} is met. No new orders are needed.`;
  if (goal.kind === 'stock') return activeBuyStatus(book, guild, shop, mode, goal, progress, now);
  const wait = goalAvailability(shop, mode, goal, now);
  if (wait) return `My current goal is a sale. ${wait}`;
  const choice = chooseGoalTrade(book, guild, shop, record, mode, now, 'status-check');
  return `My current goal is to sell, with ${progress} of ${goal.quantity} units sold. ${'wait' in choice ? choice.wait
    : 'There’s an eligible sale to check on my next market pass.'}`;
}
