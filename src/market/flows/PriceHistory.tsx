import { useState } from 'react';
import type { GuildCandle, GuildVolume } from '../guildProtocol';
import { changeSince, periodStatistics, timeLabel, type Book, type Pair, type Period } from './marketData';
import common from './movements.module.css';
import styles from './priceHistory.module.css';

const periods: Period[] = ['latest', '15m', '24h', '7d'];
const interval = { '15m': '30 seconds', '24h': 'hour', '7d': 'day' };
type Props = { pair: Pair; lot?: GuildVolume; period: Period; orders: Book; now: number; setPeriod: (next: Period) => void };

function PriceLine({ candles, period, now }: { candles: (GuildCandle | null)[]; period: Period; now: number }) {
  const [hover, setHover] = useState<number>();
  const active = candles.flatMap((candle, i) => candle ? [{ candle, i }] : []);
  const low = Math.min(...active.map(({ candle }) => candle.low));
  const high = Math.max(...active.map(({ candle }) => candle.high));
  const min = low === high ? low - 1 : low;
  const max = low === high ? high + 1 : high;
  const peak = Math.max(1, ...active.map(({ candle }) => candle.units));
  const point = (price: number) => 9 + (max - price) / (max - min) * 55;
  const x = (index: number) => 100 * (index + .5) / candles.length;
  const selected = hover === undefined ? undefined : candles[hover];
  const describe = (bar: GuildCandle) => period === 'latest'
    ? `${timeLabel(bar.at, now)} · ${bar.units} × ${bar.close} each · ${bar.value} settled`
    : `${timeLabel(bar.at, now)} · ${bar.units} units · ${bar.open} → ${bar.close} · Low ${bar.low} · High ${bar.high}`;
  return <>
    <div className={styles.plot}>
      <div className={styles.axis} aria-hidden="true"><span>{max}</span><span>{min}</span></div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {[9, 36.5, 64, 96].map(y => <line key={y} x1="0" x2="100" y1={y} y2={y} className={styles.grid} />)}
        {active.map(({ candle, i }, n) => {
          const prev = active[n - 1];
          return <g key={i}>
            {prev && <line x1={x(prev.i)} y1={point(prev.candle.close)} x2={x(i)} y2={point(candle.close)}
              strokeDasharray={i - prev.i === 1 ? undefined : '4 4'} />}
            <line x1={x(i)} x2={x(i)} y1={point(candle.low)} y2={point(candle.high)} className={styles.wick} />
          </g>;
        })}
      </svg>
      <div className={styles.columns} onPointerLeave={() => setHover(undefined)} role="group" aria-label="Inspect settled prices">
        {candles.map((bar, index) => bar ? <button key={index} type="button" data-active={index === hover}
          onPointerEnter={() => setHover(index)} onFocus={() => setHover(index)} onBlur={() => setHover(undefined)}
          onClick={() => setHover(index)} aria-label={describe(bar)}>
          <span className={styles.dot} style={{ top: `${point(bar.close)}%` }} />
          <span className={styles.bar} style={{ height: `${Math.max(2, bar.units / peak * 22)}%` }} />
        </button> : <span key={index} onPointerEnter={() => setHover(undefined)} />)}
      </div>
    </div>
    <div className={styles.timeline}>{period === 'latest'
      ? <><span>{timeLabel(active[0].candle.at, now)}</span><span>Last {active.length} {active.length === 1 ? 'sale' : 'sales'}</span>
        <span>{active.length > 1 && timeLabel(active.at(-1)!.candle.at, now)}</span></>
      : <><span>{period} ago</span><span>Each {interval[period]}</span><span>Now</span></>}</div>
    <p className={styles.readout}>{selected ? describe(selected)
      : <><i /> {period === 'latest' ? 'Price each' : <>Close <i /> Low to high</>} <i /> Units traded</>}</p>
  </>;
}

export function PriceHistory({ pair: { coin }, lot, period, orders, now, setPeriod }: Props) {
  const { units, value, bars } = periodStatistics(lot, period);
  const last = lot?.lastPrice;
  const prev = lot?.previousPrice;
  const longer = periods.find(p => periodStatistics(lot, p).units > 0);
  return <>
    <div className={styles.quote}>
      <div>
        <small>Last trade</small>
        <strong>{last ?? '—'} <span>{coin}</span></strong>
        {prev !== undefined && last !== undefined &&
          <small className={styles.delta} data-fall={last < prev}>{changeSince(last, prev)} · prev {prev}</small>}
      </div>
      <div className={common.switcher} role="group" aria-label="Trading period">
        {periods.map(p => <button key={p} type="button" aria-pressed={period === p} onClick={() => setPeriod(p)}>{p === 'latest' ? 'Latest' : p}</button>)}
      </div>
    </div>
    <div className={styles.history}>
      <span role="img" aria-label={`${units} units traded over the last ${period === 'latest' ? bars.length + ' sales' : period}`} />
      {bars.some(Boolean) ? <PriceLine key={period} candles={bars} period={period} now={now} />
        : <div className={styles.noSales}>
          <strong>{period === 'latest' ? 'No recent sales' : `No fills in the last ${period}`}</strong>
          {longer && longer !== period
            ? <button type="button" onClick={() => setPeriod(longer)}>Show {longer} history →</button>
            : <span>A price appears when a buyer pays in {coin}.</span>}
        </div>}
    </div>
    <dl className={styles.metrics}>
      <div><dt>For sale</dt><dd>{orders.ask.quantity}</dd>
        <small>{orders.ask.quantity ? `From ${orders.ask.price} ${coin}` : 'No sellers'}</small></div>
      <div><dt>Wanted</dt><dd>{orders.bid.quantity}</dd>
        <small>{orders.bid.quantity ? `Up to ${orders.bid.price} ${coin}` : 'No funded bids'}</small></div>
      <div><dt>{period === 'latest' ? 'Units shown' : `Traded · ${period}`}</dt><dd>{units}</dd><small>{value} {coin} settled</small></div>
    </dl>
  </>;
}
