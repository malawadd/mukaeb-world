import type { GuildFill, GuildItem, GuildOrder, GuildPeriod, GuildSnapshot, GuildVolume } from '../guildProtocol';
import type { MarketCoin } from '../protocol';

export type Pair = { item: GuildItem; coin: MarketCoin };
export type Period = 'latest' | GuildPeriod;
export type TradeFilter = 'all' | 'pair' | 'mine' | MarketCoin;
export const resolutions = { '15m': 30_000, '24h': 3_600_000, '7d': 86_400_000 };
const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' });
const shortDate = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
export function timeLabel(at: number, now: number) {
  return new Date(at).toDateString() === new Date(now).toDateString() ? clock.format(at) : shortDate.format(at);
}

export function primaryCoin(guild: GuildSnapshot, item: GuildItem): MarketCoin {
  const route = guild.world?.routes.find((route) => route.item === item);
  const fill = guild.fills.find((row) => row.item === item);
  const offer = guild.orders.find((row) => row.item === item && row.available > 0);
  return route?.coin ?? fill?.coin ?? offer?.coin ?? (item === 'salt-crate' ? 'WIND' : 'GLASS');
}

export function openBook(orders: GuildOrder[], { item, coin }: Pair, now: number) {
  const available = orders.filter((row) => row.item === item && row.coin === coin && row.available > 0
    && (!row.expiresAt || row.expiresAt > now));
  const summarize = (side: 'ask' | 'bid') => {
    const rows = available.filter((row) => row.side === side).sort((a, b) => side === 'bid' ? b.price - a.price : a.price - b.price);
    return { rows, quantity: rows.reduce((total, row) => total + row.available, 0), price: rows[0]?.price };
  };
  return { ask: summarize('ask'), bid: summarize('bid') };
}
export type Book = ReturnType<typeof openBook>;

export function recentSales(guild: GuildSnapshot, pair: Pair, filter: TradeFilter, now: number): GuildFill[] {
  const candidates = [...guild.fills, ...guild.volume.flatMap((lot) => lot.recent ?? []), ...(guild.ownFills ?? [])];
  const seen = new Set<string>();
  return candidates.filter((sale) => {
    if (sale.at > now || sale.at < now - 7 * resolutions['7d'] || seen.has(sale.id)) return false;
    seen.add(sale.id);
    if (filter === 'pair') return sale.coin === pair.coin && sale.item === pair.item;
    if (filter === 'mine') return Boolean(guild.own && [sale.buyerShopId, sale.sellerShopId, sale.shopId].includes(guild.own.id));
    return filter === 'all' || sale.coin === filter;
  }).sort((a, b) => b.at - a.at);
}

export function periodStatistics(lot: GuildVolume | undefined, period: Period) {
  if (period === 'latest') {
    const bars = (lot?.recent ?? []).slice(0, 20).reverse().map(({ at, price, quantity }) => ({
      at, open: price, close: price, high: price, low: price, units: quantity, trades: 1, value: quantity * price,
    }));
    return {
      bars, units: bars.reduce((sum, bar) => sum + bar.units, 0),
      value: bars.reduce((sum, bar) => sum + bar.value, 0),
    };
  }
  return { units: lot?.[`units${period}`] ?? 0, value: lot?.[`value${period}`] ?? 0, bars: lot?.candles?.[period] ?? [] };
}

export function changeSince(last: number | undefined, previous: number | undefined) {
  if (last === undefined || previous === undefined) return undefined;
  return last > previous ? `▲ ${last - previous}` : last < previous ? `▼ ${previous - last}` : '—';
}
