import { guildCatalog } from '../../src/market/guildProtocol';
import { guildPitchLimit, validGuildAppearance } from '../../src/market/guildPitches';

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const order = /^[a-z0-9][a-z0-9-]{0,79}$/i;
const id = (value: unknown, pattern = uuid) => typeof value === 'string' && pattern.test(value);
const count = (value: unknown, min: number, max: number) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const coin = (value: unknown) => value === 'WIND' || value === 'GLASS';
const item = (value: unknown) => typeof value === 'string' && Object.hasOwn(guildCatalog, value);
const text = (value: unknown, limit: number) => typeof value === 'string' && value.trim().length > 0 && value.length <= limit;
const keys = (value: Record<string, unknown>, ...fields: string[]) =>
  Object.keys(value).length === fields.length && fields.every((name) => Object.hasOwn(value, name));
const obj = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function validPurchaseScope(value: unknown) {
  if (!Array.isArray(value) || value.length > 10) return false;
  const identities = new Set<string>();
  return value.every((entry: unknown) => {
    if (!obj(entry) || !keys(entry, 'item', 'coin', 'maxUnitPrice') || !item(entry.item) || !coin(entry.coin)
      || !count(entry.maxUnitPrice, 1, 100)) return false;
    const key = `${entry.item}:${entry.coin}`;
    if (identities.has(key)) return false;
    identities.add(key);
    return true;
  });
}

export function validGuildMandate(value: unknown) {
  if (!obj(value) || !(keys(value, 'rules', 'budget', 'paused') ||
    keys(value, 'rules', 'budget', 'paused', 'purchaseScope') && validPurchaseScope(value.purchaseScope)) || typeof value.paused !== 'boolean'
    || !obj(value.budget) || !keys(value.budget, 'WIND', 'GLASS') || !count(value.budget.WIND, 0, 100)
    || !count(value.budget.GLASS, 0, 100) || !Array.isArray(value.rules) || value.rules.length > 10) return false;
  const identities = new Set<string>();
  return value.rules.every((rule: unknown) => {
    if (!obj(rule) || !keys(rule, 'item', 'side', 'coin', 'price', 'quantity') || !item(rule.item) || !coin(rule.coin)
      || (rule.side !== 'ask' && rule.side !== 'bid') || !count(rule.price, 1, 100) || !count(rule.quantity, 1, 100)) return false;
    const key = `${rule.item}:${rule.side}:${rule.coin}`;
    if (identities.has(key)) return false;
    identities.add(key);
    return true;
  });
}

export function validGuildCommand(action: unknown) {
  if (!obj(action)) return false;
  if (action.type === 'draft') return keys(action, 'type', 'message') && text(action.message, 320);
  if (action.type === 'preview-order') return keys(action, 'type', 'side', 'item', 'coin', 'quantity') &&
    (action.side === 'ask' || action.side === 'bid') && item(action.item) && coin(action.coin) && count(action.quantity, 1, 100);
  if (!id(action.id)) return false;
  switch (action.type) {
    case 'hire-clerk':
    case 'pause-shift':
    case 'resume-shift': return keys(action, 'type', 'id', 'period') && count(action.period, 1, Number.MAX_SAFE_INTEGER);
    case 'propose-goal':
    case 'propose-sale': return keys(action, 'type', 'id', 'message') && text(action.message, 320);
    case 'start-goal':
    case 'post-sale-plan': return keys(action, 'type', 'id');
    case 'pause-goal':
    case 'resume-goal': return keys(action, 'type', 'id', 'goalId') && id(action.goalId);
    case 'appearance': return keys(action, 'type', 'id', 'decor', 'outfit') && validGuildAppearance(action.decor, action.outfit);
    case 'license': return keys(action, 'type', 'id', 'name', 'pitch') && text(action.name, 40) && count(action.pitch, 1, guildPitchLimit);
    case 'migrate': return keys(action, 'type', 'id', 'pitch') && count(action.pitch, 1, guildPitchLimit);
    case 'registration':
    case 'pack-stall':
    case 'reopen-stall':
    case 'refund':
    case 'freight':
    case 'freight-quote':
    case 'agent': return keys(action, 'type', 'id');
    case 'deposit': return keys(action, 'type', 'id', 'item', 'quantity') && item(action.item) && count(action.quantity, 1, 100);
    case 'fund':
    case 'withdraw': return keys(action, 'type', 'id', 'coin', 'amount') && coin(action.coin) && count(action.amount, 1, 100);
    case 'mandate': return keys(action, 'type', 'id', 'mandate') && validGuildMandate(action.mandate);
    case 'list':
    case 'bid': return (keys(action, 'type', 'id', 'item', 'coin', 'price', 'quantity') ||
      keys(action, 'type', 'id', 'item', 'coin', 'price', 'quantity', 'manual') && action.manual === true) && item(action.item)
      && coin(action.coin) && count(action.price, 1, 100) && count(action.quantity, 1, 100);
    case 'fill': return keys(action, 'type', 'id', 'orderId', 'quantity',
      ...('fromShop' in action ? ['fromShop'] : []), ...('expectedPrice' in action ? ['expectedPrice'] : []))
      && (!('fromShop' in action) || typeof action.fromShop === 'boolean')
      && (!('expectedPrice' in action) || count(action.expectedPrice, 1, 100))
      && id(action.orderId, order) && count(action.quantity, 1, 100);
    case 'cancel': return keys(action, 'type', 'id', 'orderId') && id(action.orderId, order);
    default: return false;
  }
}
