import { guildCatalog, type GuildItem } from '../../src/market/guildProtocol';
import type { MarketCoin } from '../../src/market/protocol';

const items = {
  'copper-ore': /\bcopper(?: ore)?\b/,
  'rough-hide': /\b(?:rough )?hides?\b/,
  'glass-sand': /\b(?:glass )?sand\b/,
  'salt-crate': /\bsalt(?: crates?)?\b/,
  'storm-filter': /\b(?:storm )?filters?\b/,
} satisfies Record<GuildItem, RegExp>;

const numbers: Readonly<Record<string, number>> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};

export type GuildSaleIntent = { items: GuildItem[]; quantity?: number; coin?: MarketCoin };

export function readGuildSaleIntent(raw: string): GuildSaleIntent | { reason: string } {
  const message = raw.slice(0, 320).normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").replace(/[-\s]+/g, ' ').trim();
  if (!/\b(?:sell|list|put .+ up for sale)\b/.test(message)
    || /\b(?:buy|withdraw|pause|except|excluding|minimum|maximum|unless|at least|at most)\b/.test(message)
    || /\b(?:don't|dont|do not|never|not|no)\b/.test(message)) {
    return { reason: 'Tell me which shop stock to sell, such as “sell two rough hides at market price”.' };
  }
  if (/\b(?:at|for|per) (?:\d|one\b|two\b|three\b|four\b|five\b|six\b|seven\b|eight\b|nine\b|ten\b)/.test(message)) {
    return { reason: 'This review uses market prices. Use a fixed-price mandate to set your own price.' };
  }
  const wind = /\b(?:wind|windscar marks?)\b/.test(message);
  const glass = /\b(?:glass(?! sand\b)|glasswind seals?)\b/.test(message);
  if (wind && glass) return { reason: 'Choose WIND or GLASS for this market price review.' };
  const coin = wind ? 'WIND' : glass ? 'GLASS' : undefined;
  const catalog = Object.keys(guildCatalog) as GuildItem[];
  const named = catalog.filter((item) => items[item].test(message));
  const wholeStock = /\b(?:all|everything|entire|whole|stock|inventory|goods|wares|materials|store|shop|stall)\b/.test(message);
  if (!named.length && !wholeStock) return { reason: 'Name a good or ask me to sell all shop stock.' };
  const counts = message.match(/\b(?:\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\b/g) ?? [];
  if (/[+\-]\s*\d/.test(raw) || counts.length > 1 || counts.length === 1 && named.length !== 1) {
    return { reason: 'Give one whole quantity for a named good, or ask for all available units.' };
  }
  const quantity = counts[0] === undefined ? undefined : (numbers[counts[0]] ?? Number(counts[0]));
  if (quantity !== undefined && (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100)) {
    return { reason: 'Choose a whole quantity from 1 to 100 units.' };
  }
  return { items: named.length ? named : catalog, quantity, coin };
}
