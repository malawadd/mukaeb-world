import { guildCatalog, guildFillCap, type GuildCommand, type GuildItem, type GuildMandate, type GuildRule } from '../../src/market/guildProtocol';
import type { MarketCoin, MarketMode } from '../../src/market/protocol';
import { askIsolatedCodex } from '../integrations/model';
import { MarketError, unit, type MarketBook } from './book';
import { guildAvailableCash, guildPurchaseScope, remainingGuildAuthority } from './guild-authority';
import { guildJournal, ownedShop, requestOnce, type GuildJournal, type GuildShopState } from './guild-book';
import { confirmGuildFill, reserveGuildFill } from './guild-fills';
import { freeStock, heldUnits, orderOpen, postGuildOrder, remainingRuleUnits } from './guild-orders';
import { validGuildMandate } from './guild-requests';
import { requireClerkShift } from './guild-payroll';

type MandateAction = Extract<GuildCommand, { type: 'mandate' }>;
const coins = ['WIND', 'GLASS'] as const;
const integer = (minimum: number, maximum: number) => ({ type: 'integer', minimum, maximum });
const schema = { type: 'object', required: ['rules', 'budget', 'paused'], additionalProperties: false, properties: {
  paused: { type: 'boolean' },
  rules: { type: 'array', maxItems: 10, items: {
    type: 'object', additionalProperties: false, required: ['side', 'item', 'coin', 'price', 'quantity'], properties: {
      item: { type: 'string', enum: Object.keys(guildCatalog) }, side: { type: 'string', enum: ['ask', 'bid'] },
      coin: { type: 'string', enum: coins }, price: integer(1, 100), quantity: integer(1, 100),
    },
  } },
  budget: { type: 'object', additionalProperties: false, required: coins,
    properties: { WIND: integer(0, 100), GLASS: integer(0, 100) } },
} };

export async function draftGuildMandate(current: GuildMandate, message: string,
  respond = askIsolatedCodex): Promise<{ guildDraft: GuildMandate; message: string; dialogueSource: 'ai' | 'authored' }> {
  const prompt = [
    'Draft a dealer policy in the Mukaeb World game. Return only JSON matching the schema. Use no tools.',
    'Use the current policy and change only terms explicitly stated by the player. Never invent a spending budget.',
    'For a buy order, price is the maximum price per unit. For a sell order, price is the minimum. Keep currencies separate.',
    'The policy is a draft. The player reviews and approves before it can perform any action.',
    JSON.stringify({ current, playerText: message.trim().slice(0, 320) }),
  ].join('\n');
  try {
    const draft = process.env.MUKAEB_LAB_CODEX === '0' ? null : await respond(prompt, schema, 20_000);
    if (validGuildMandate(draft)) return { guildDraft: { ...draft as GuildMandate,
      ...(current.purchaseScope ? { purchaseScope: current.purchaseScope } : {}) },
      message: 'Review these rules and spending limits before handing them to the clerk.', dialogueSource: 'ai' };
  } catch { /* The clerk can still read a straightforward order. */ }
  const draft = simpleInstruction(current, message.trim().slice(0, 320));
  return { guildDraft: draft, dialogueSource: 'authored', message: draft === current
    ? 'I can follow a specific instruction like “sell 2 copper ore at 3 GLASS”. You can also edit the mandate directly.'
    : 'I wrote down those terms. Review them before handing me the ledger.' };
}

function simpleInstruction(current: GuildMandate, message: string): GuildMandate {
  if (/^(pause|resume)(?: the clerk)?[.!]?$/i.test(message)) return { ...current, paused: /^pause/i.test(message) };
  const budget = /^(?:set )?budget(?: to)? (\d{1,3}) (wind|glass)[.!]?$/i.exec(message);
  if (budget) {
    const draft = { ...current, budget: { ...current.budget, [budget[2].toUpperCase()]: Number(budget[1]) } };
    return validGuildMandate(draft) ? draft : current;
  }
  const match = /^(buy|sell) (\d{1,3}) ([a-z -]+?) (?:for|at) (\d{1,3}) (wind|glass)(?: each)?[.!]?$/i.exec(message);
  if (!match) return current;
  const item = match[3].toLowerCase().replace(/ +/g, '-');
  if (!Object.hasOwn(guildCatalog, item)) return current;
  const rule: GuildRule = { item: item as GuildItem, side: match[1].toLowerCase() === 'buy' ? 'bid' : 'ask',
    quantity: Number(match[2]), price: Number(match[4]), coin: match[5].toUpperCase() as MarketCoin };
  const rules = current.rules.filter((entry) => entry.item !== rule.item || entry.side !== rule.side || entry.coin !== rule.coin);
  const draft = { ...current, rules: [...rules, rule] };
  return validGuildMandate(draft) ? draft : current;
}

export function approveGuildMandate(book: MarketBook, mode: MarketMode, owner: string, action: MandateAction) {
  if (!validGuildMandate(action.mandate)) throw new MarketError('Review the clerk’s rules and spending limits.');
  const guild = guildJournal(book, mode);
  const shop = ownedShop(guild, owner);
  if (requestOnce(guild, owner, action.id, action)) {
    shop.mandate = action.mandate;
    shop.mandateApproved = true;
  }
  return shop;
}

function nextQuantity(guild: GuildJournal, shop: GuildShopState, rule: GuildRule, mode: MarketMode, now: number) {
  const remaining = remainingRuleUnits(guild, shop.id, rule, mode, now);
  if (rule.side === 'ask') return Math.min(remaining, freeStock(guild, shop, rule.item, now));
  const spendable = Math.min(guildAvailableCash(guild, shop, rule.coin, mode, now), remainingGuildAuthority(guild, shop, rule.coin, mode, now));
  return Math.min(remaining, Math.floor(spendable / (rule.price * unit)));
}

type AgentOffer = { action: 'post'; terms: GuildRule } | { action: 'deliver'; orderId: string; terms: GuildRule };

export function guildAgentCandidates(guild: GuildJournal, owner: string, mode: MarketMode, now: number): AgentOffer[] {
  const shop = ownedShop(guild, owner);
  requireClerkShift(shop, now);
  if (shop.mandate.paused) throw new MarketError('The clerk is paused. Review its mandate at your stall.');
  const offers: AgentOffer[] = [];
  for (const setting of shop.mandate.rules) {
    const scope = setting.side === 'bid' ? guildPurchaseScope(shop, setting.item, setting.coin) : undefined;
    if (setting.side === 'bid' && !scope) continue;
    const rule = scope ? { ...setting, price: Math.min(setting.price, scope.maxUnitPrice) } : setting;
    const quantity = nextQuantity(guild, shop, rule, mode, now);
    if (quantity <= 0) continue;
    if (rule.side === 'ask') {
      const bids = Object.values(guild.orders).filter((order) => {
        const counterparty = guild.shops[order.shopId];
        return order.shopId !== shop.id && order.side === 'bid' && order.item === rule.item && order.coin === rule.coin
          && order.price >= rule.price && orderOpen(order, now) && (mode === 'fixture' || Boolean(counterparty?.vault
            && counterparty.signer && !counterparty.mandate.paused));
      }).sort((a, b) => b.price - a.price);
      for (const bid of bids.slice(0, 2)) {
        const units = Math.min(quantity, bid.remaining - heldUnits(guild, bid.id, now), Math.floor(guildFillCap / bid.price));
        if (units > 0) offers.push({ action: 'deliver', orderId: bid.id, terms: { ...rule, price: bid.price, quantity: units } });
      }
    }
    offers.push({ action: 'post', terms: { ...rule, quantity } });
  }
  return offers.slice(0, 24);
}

export async function chooseGuildAgentOrder(offers: AgentOffer[], respond = askIsolatedCodex) {
  if (!offers.length || process.env.MUKAEB_LAB_CODEX === '0') return null;
  const prompt = [
    'You are the clerk of a market stall in a game. Respond with JSON only. Use no tools.',
    'The owner approved these candidate trade orders. Choose one by its zero-based index or choose -1 to wait.',
    'Prefer selling stocked goods into a funded delivery bid, then listing stocked goods, before committing treasury funds.',
    JSON.stringify(offers),
  ].join('\n');
  try {
    const result = await respond(prompt, { type: 'object', required: ['index'], additionalProperties: false,
      properties: { index: integer(-1, offers.length - 1) } }, 20_000) as { index?: unknown };
    return typeof result?.index === 'number' && Number.isInteger(result.index) ? offers[result.index] ?? null : null;
  } catch { return null; }
}

export function runGuildAgent(book: MarketBook, mode: MarketMode, owner: string, id: string, now = Date.now()) {
  if (mode !== 'fixture') throw new MarketError('Confirm live order permissions and treasury reservations at the stall.');
  const guild = guildJournal(book, mode, now);
  const shop = ownedShop(guild, owner);
  if (shop.mandate.paused) throw new MarketError('The clerk is paused. Review its mandate at your stall.');
  if (!requestOnce(guild, owner, id, { type: 'agent' })) return { posted: 0, filled: false };
  const delivery = guildAgentCandidates(guild, owner, mode, now).find((offer) => offer.action === 'deliver');
  if (delivery) {
    const fill = reserveGuildFill(book, mode, owner,
      { id: `${id}-deliver`, orderId: delivery.orderId, quantity: delivery.terms.quantity, fromShop: true }, now);
    confirmGuildFill(book, mode, owner, fill.reservation.id, undefined, now);
    return { posted: 0, filled: true };
  }
  let posted = 0;
  for (const [index, rule] of shop.mandate.rules.entries()) {
    const quantity = nextQuantity(guild, shop, rule, mode, now);
    if (quantity <= 0) continue;
    postGuildOrder(book, mode, owner, { ...rule, type: rule.side === 'ask' ? 'list' : 'bid', id: `${id}-${index}`, quantity }, now);
    posted++;
  }
  return { posted, filled: false };
}
