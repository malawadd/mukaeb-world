import { createHash } from 'node:crypto';
import { guildCatalog, type GuildCandle, type GuildFill, type GuildItem, type GuildPeriod,
  type GuildVolume } from '../../src/market/guildProtocol';
import type { MarketCoin } from '../../src/market/protocol';
import { day, guildCoins, sevenDays, type GuildJournal } from './guild-book';
import type { MarketBook } from './book';
import { visitWorldWindow, type WorldHistory } from './world-history';

function traderName(identity?: string) {
  if (!identity) return 'Visiting trader';
  if (/^0x[a-f0-9]{40}$/i.test(identity)) return `${identity.slice(0, 6)}…${identity.slice(-4)}`;
  return `Caravanner ${createHash('sha256').update(identity).digest('hex').slice(0, 5).toUpperCase()}`;
}

export function labelGuildFill(fill: GuildFill, guild: GuildJournal, book: MarketBook): GuildFill {
  const reservation = guild.reservations[fill.id];
  const buyerShopId = fill.buyerShopId ?? (fill.side === 'bid' ? fill.shopId : reservation?.actorShopId);
  const sellerShopId = fill.sellerShopId ?? (fill.side === 'ask' ? fill.shopId : reservation?.actorShopId);
  const carrier = fill.orderId === 'windscar-freight' ? book.operations[fill.id]?.owner : undefined;
  const visitor = () => traderName(reservation?.actor ?? book.sales[fill.id]?.buyer ?? carrier);
  function name(id?: string) { return id ? guild.shops[id]?.name ?? 'Guild stall' : visitor(); }
  return { ...fill, buyerShopId, sellerShopId, source: fill.source ?? 'market',
    buyerName: fill.buyerName ?? name(buyerShopId), sellerName: fill.sellerName ?? name(sellerShopId) };
}

const periods = [
  { id: '15m', span: 15 * 60_000, count: 30 },
  { id: '24h', span: day, count: 24 },
  { id: '7d', span: sevenDays, count: 7 },
] as const;

function bucketed(row: GuildVolume, now: number, period: GuildPeriod, span: number, count: number) {
  const step = span / count;
  const from = now - span;
  const bars = Array<GuildCandle | null>(count).fill(null);
  const first = Array<number>(count).fill(Infinity);
  const last = Array<number>(count).fill(-Infinity);
  function add(trade: GuildCandle, through: number) {
    if (trade.at < from || through > now) return;
    const index = Math.min(count - 1, Math.floor((trade.at - from) / step));
    const bar = bars[index] ??= {
      at: from + index * step, open: trade.open, high: trade.high, low: trade.low,
      close: trade.close, units: 0, value: 0, trades: 0,
    };
    if (trade.at < first[index]) { bar.open = trade.open; first[index] = trade.at; }
    if (through >= last[index]) { bar.close = trade.close; last[index] = through; }
    bar.high = Math.max(bar.high, trade.high);
    bar.low = Math.min(bar.low, trade.low);
    bar.trades += trade.trades;
    bar.units += trade.units;
    bar.value += trade.value;
    row[`units${period}`] += trade.units;
    row[`value${period}`] += trade.value;
  }
  return { bars, add };
}

function volumes(item: GuildItem, coin: MarketCoin, now: number, history?: WorldHistory) {
  const row: GuildVolume = { item, coin, units15m: 0, units24h: 0, units7d: 0, value15m: 0, value24h: 0, value7d: 0,
    recent: [], candles: { '15m': [], '24h': [], '7d': [] } };
  const windows = periods.map(({ id, count, span }) => {
    const window = bucketed(row, now, id, span, count);
    row.candles![id] = window.bars;
    if (history) visitWorldWindow(history, item, coin, now, span, span / count, window.add);
    return window;
  });
  return { row, windows };
}

export function tradingVolume(fills: GuildFill[], now: number, label?: (fill: GuildFill) => GuildFill,
  world?: WorldHistory) {
  const rows = new Map<string, ReturnType<typeof volumes>>();
  for (const item of Object.keys(guildCatalog) as GuildItem[]) for (const coin of guildCoins) {
    rows.set(`${item}:${coin}`, volumes(item, coin, now, world));
  }
  // Keep per-ware receipts even when other goods crowd a slow pair out of the street feed.
  // District-only sales are in both the recent tape and the rollups. Only the latter count toward volume.
  const captured = world && new Set([...world.recent, ...Object.values(world.series).flatMap((pair) => pair.recent)].map((f) => f.id));
  const ordered = fills.some((f, i) => i && f.at > fills[i - 1].at)
    ? [...fills].sort((a, b) => b.at - a.at) : fills;
  for (let i = ordered.length - 1; i >= 0; i--) {
    const fill = ordered[i];
    const age = now - fill.at;
    if (age < 0 || age > sevenDays || captured?.has(fill.id)) continue;
    const entry = rows.get(`${fill.item}:${fill.coin}`);
    if (!entry) continue;
    const { price, quantity: units, at } = fill;
    const trade = { at, open: price, high: price, low: price, close: price, units, value: units * price, trades: 1 };
    for (const window of entry.windows) window.add(trade, at);
  }
  for (const fill of ordered) {
    if (fill.at > now || fill.at < now - sevenDays) continue;
    const row = rows.get(`${fill.item}:${fill.coin}`)?.row;
    if (!row || row.recent!.length >= 20) continue;
    if (row.lastPrice === undefined) row.lastPrice = fill.price;
    else row.previousPrice ??= fill.price;
    row.recent!.push(label?.(fill) ?? fill);
  }
  return [...rows.values()].map(({ row }) => {
    row.hours = row.candles!['24h'].map((bar) => bar?.units ?? 0);
    row.days = row.candles!['7d'].map((bar) => bar?.units ?? 0);
    return row;
  });
}
