import { guildCatalog, guildFillCap, type GuildClerkGoal, type GuildItem } from '../../src/market/guildProtocol';
import type { MarketCoin } from '../../src/market/protocol';
import { askIsolatedCodex } from '../integrations/model';
import type { GuildShopState } from './guild-book';

export type GoalIntent = {
  kind: GuildClerkGoal['kind']; item: GuildItem; coin: MarketCoin | null;
  quantity: number | null; limit: number | null;
};

const numeric = { type: ['integer', 'null'], minimum: 1, maximum: guildFillCap };
const schema = { type: 'object', additionalProperties: false, required: ['kind', 'item', 'coin', 'quantity', 'limit'], properties: {
  kind: { type: 'string', enum: ['stock', 'sell'] },
  item: { type: 'string', enum: Object.keys(guildCatalog) },
  coin: { type: ['string', 'null'], enum: ['WIND', 'GLASS', null] }, quantity: numeric, limit: numeric,
} };

function whole(value: unknown) {
  return Number.isSafeInteger(value) && Number(value) >= 1 && Number(value) <= guildFillCap;
}

function validIntent(value: unknown): value is GoalIntent {
  if (value === null || typeof value !== 'object') return false;
  const { kind, item, coin, quantity, limit } = value as Partial<GoalIntent>;
  return (kind === 'stock' || kind === 'sell') && typeof item === 'string' && Object.hasOwn(guildCatalog, item)
    && (coin === null || coin === 'WIND' || coin === 'GLASS')
    && (quantity === null || whole(quantity)) && (limit === null || whole(limit));
}

const selling = /\b(?:sell|list|offload)\b/;
const stocking = /\b(?:buy|purchase|restock|replenish)\b|\bkeep\b.+\b(?:stocked|in stock)\b|^(?:please )?stock\b/;
const normalize = (message: string) => message.toLowerCase().trim().replace(/-/g, ' ');

function namedItems(message: string) {
  return (Object.keys(guildCatalog) as GuildItem[]).filter((item) => {
    const name = guildCatalog[item].name.toLowerCase();
    return new RegExp(`\\b${name}s?\\b`).test(message);
  });
}

export function broadGuildStockRequest(message: string) {
  const normalized = normalize(message);
  return stocking.test(normalized) && !selling.test(normalized) && !/\d/.test(normalized) && namedItems(normalized).length === 0
    && !/\b(?:and|or)\b/.test(normalized.replace(/\b(?:wait and see|and see what|what's on offer)\b/g, ''));
}

function authoredIntent(message: string) {
  const normalized = normalize(message);
  const sell = selling.test(normalized);
  const stock = stocking.test(normalized);
  const items = namedItems(normalized);
  if (sell === stock || items.length !== 1) return null;
  const [item] = items;
  const name = guildCatalog[item].name.toLowerCase();
  const quantity = new RegExp(`\\b(\\d{1,3})\\s+${name}s?\\b`).exec(normalized)?.[1];
  if (!quantity && (!sell || !/\b(?:all|everything|entire)\b/.test(normalized))) return null;
  const currencies = [...new Set(normalized.match(/\b(?:wind|glass)\b/g) ?? [])].filter((coin) => {
    return coin !== 'glass' || /\bglass\b(?! sand)/.test(normalized);
  });
  if (currencies.length > 1) return null;
  const price = /\b(\d{1,3})\s+(?:wind|glass)\b(?! sand)/.exec(normalized)?.[1];
  const intent = { kind: sell ? 'sell' : 'stock', item, coin: currencies[0]?.toUpperCase() ?? null,
    quantity: quantity ? Number(quantity) : null, limit: price ? Number(price) : null };
  return validIntent(intent) ? intent : null;
}

export async function interpretGuildGoal(message: string, shop: GuildShopState, respond = askIsolatedCodex) {
  const text = message.trim().slice(0, 320);
  const normalized = normalize(text);
  if (namedItems(normalized).length > 1 || selling.test(normalized) && stocking.test(normalized)) {
    return { intent: null, source: 'authored' as const };
  }
  const authored = authoredIntent(text);
  if (authored || broadGuildStockRequest(text) || process.env.MUKAEB_LAB_CODEX === '0') return { intent: authored, source: 'authored' as const };
  const prompt = [
    'Extract one goal for a shop clerk in the Mukaeb World game. Use no tools. Return JSON matching the schema.',
    'stock means a target total to hold; sell means a total to sell. Only extract terms the owner actually requests.',
    'Limit means maximum coin per unit to buy or minimum to sell. Leave omitted fields null. A null sell quantity means all held stock and only if requested.',
    'Refuse combined, unrelated, or ambiguous goals. This output is only shown for review.',
    JSON.stringify({ request: text, stocked: shop.stock, approved: shop.mandate.rules }),
  ].join('\n');
  const result = await respond(prompt, schema, 15_000).catch(() => null);
  return validIntent(result) && (result.quantity !== null || result.kind === 'sell' && /\b(all|everything|entire)\b/i.test(text))
    ? { intent: result, source: 'ai' as const } : { intent: null, source: 'authored' as const };
}
