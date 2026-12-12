import { deflateRawSync, inflateRawSync } from 'node:zlib';
import type { GuildCandle, GuildFill, GuildItem } from '../../src/market/guildProtocol';
import type { MarketCoin } from '../../src/market/protocol';
import { day, sevenDays, type GuildJournal } from './guild-book';

const hour = day / 24;
type WorldHour = GuildCandle & { through: number; ticks: number[] | string };
type WorldSeries = { hours: WorldHour[]; recent: GuildFill[] };
export type WorldHistory = {
  through: number;
  ids: string[];
  recent: GuildFill[];
  series: Record<string, WorldSeries>;
};

function remember(recent: GuildFill[], fill: GuildFill, count: number) {
  recent.unshift(fill);
  if (recent.length > count) recent.pop();
}

// Called after a district sale settles, inside the transaction that advances its simulation clock.
// Never compact player receipts here. Normal shop fills stay in guild.fills for order recovery.
export function recordWorldFill(guild: GuildJournal, fill: GuildFill) {
  const { at, item, coin, quantity, price } = fill;
  const log = guild.worldHistory ??= { through: at, ids: [], recent: [], series: {} } as WorldHistory;
  if (at < log.through || log.ids.includes(fill.id) || log.recent.some((f) => f.id === fill.id)) return;
  if (at > log.through) log.ids.length = 0;
  log.through = at;
  log.ids.push(fill.id);
  const series = log.series[`${item}:${coin}`] ??= { recent: [], hours: [] };
  const sale: GuildFill = { ...fill, source: 'world' };
  remember(log.recent, sale, 100);
  remember(series.recent, sale, 20);
  let block = series.hours.at(-1);
  if (!block || Math.floor(at / hour) !== Math.floor(block.at / hour)) {
    // Keep the original deltas for exact rolling boundaries. Closed hours compress only once.
    if (block) block.ticks = deflateRawSync(JSON.stringify(block.ticks)).toString('base64');
    block = { at, through: at, open: price, high: price, low: price, close: price,
      units: 0, value: 0, trades: 0, ticks: [] };
    series.hours.push(block);
    log.recent = log.recent.filter((entry) => entry.at >= at - sevenDays);
    for (const row of Object.values(log.series)) {
      while (row.hours[0]?.through < at - sevenDays) row.hours.shift();
      row.recent = row.recent.filter((entry) => entry.at >= at - sevenDays);
    }
  }
  if (!Array.isArray(block.ticks)) throw new Error('Cannot append to a sealed delivery hour.');
  block.ticks.push(at - block.through, price, quantity);
  block.through = at;
  block.close = price;
  block.high = Math.max(block.high, price);
  block.low = Math.min(block.low, price);
  block.units += quantity;
  block.value += price * quantity;
  block.trades++;
}

export function worldRecent(history?: WorldHistory): GuildFill[] {
  if (!history) return [];
  const recent = new Map(history.recent.map((fill) => [fill.id, fill]));
  for (const { recent: pair } of Object.values(history.series)) {
    for (const fill of pair) recent.set(fill.id, fill);
  }
  return [...recent.values()];
}

// Only open the compressed hours that straddle a chart boundary. The small cache is shared
// across read-only projections and keyed by the immutable bytes, never by market or wallet.
const decoded = new Map<string, number[]>();
function samples(ticks: WorldHour['ticks']): number[] {
  if (Array.isArray(ticks)) return ticks;
  const cached = decoded.get(ticks);
  if (cached) return cached;
  if (decoded.size >= 256) decoded.delete(decoded.keys().next().value!);
  const unpacked: number[] = JSON.parse(inflateRawSync(Buffer.from(ticks, 'base64')).toString());
  decoded.set(ticks, unpacked);
  return unpacked;
}

export function visitWorldWindow(history: WorldHistory, item: GuildItem, coin: MarketCoin,
  now: number, span: number, step: number, visit: (bar: GuildCandle, through: number) => void) {
  const series = history.series[`${item}:${coin}`];
  if (!series) return;
  const from = now - span;
  for (const block of series.hours) {
    if (block.through < from || block.at > now) continue;
    if (block.at >= from && block.through <= now
      && Math.floor((block.at - from) / step) === Math.floor((block.through - from) / step)) {
      visit(block, block.through);
      continue;
    }
    // Split a closed hour into only the pieces visible on this chart. Do not create
    // a new object or invoke the chart callback for every sale in a busy district.
    const ticks = samples(block.ticks);
    let at = block.at;
    let part: GuildCandle | undefined;
    let last = 0;
    let end = -Infinity;
    for (let i = 0; i < ticks.length; i += 3) {
      at += ticks[i];
      if (at < from || at > now) continue;
      const price = ticks[i + 1], units = ticks[i + 2];
      if (!part || at >= end) {
        if (part) visit(part, last);
        end = from + (Math.floor((at - from) / step) + 1) * step;
        part = { at, open: price, high: price, low: price, close: price, trades: 0, units: 0, value: 0 };
      }
      last = at;
      part.close = price;
      part.high = Math.max(part.high, price);
      part.low = Math.min(part.low, price);
      part.trades++;
      part.units += units;
      part.value += price * units;
    }
    if (part) visit(part, last);
  }
}

export function worldDemand(history: WorldHistory, item: GuildItem, coin: MarketCoin, now: number) {
  let total = 0;
  visitWorldWindow(history, item, coin, now, day, day, (bar) => { total += bar.units; });
  return total;
}
