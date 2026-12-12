import { useState } from 'react';
import { clerkSupplyBlock, guildCatalog, guildFillCap, type GuildItem } from '../guildProtocol';
import { MarketIcon } from '../marketHudIcons';
import type { MarketCoin } from '../protocol';
import { Coin, CoinPicker, guildItems, townCoins } from './guildUi';
import { preferredShopCoin, type GuildWorkspaceProps } from './guildWorkspace';
import common from './guild.module.css';
import styles from './guildWorkspace.module.css';

function capValid(amount: number, minimum = 1) {
  return Number.isSafeInteger(amount) && amount >= minimum && amount <= guildFillCap;
}

export function GuildTreasurySummary({ shop }: Pick<GuildWorkspaceProps, 'shop'>) {
  return <div className={styles.cashSummary} aria-label="Shop treasury balances">{townCoins.map((coin) => (
    <section key={coin} data-coin={coin}>
      <div className={styles.cashAvailable}><span>Available in vault</span><Coin coin={coin} amount={shop.available[coin]} /></div>
      <dl>
        <div><dt>Reserved for buys</dt><dd>{shop.reserved[coin]}</dd></div>
        <div><dt>Clerk allowance left</dt><dd>{shop.authority?.available ? shop.authority.remaining[coin] : 0}</dd></div>
      </dl>
    </section>
  ))}</div>;
}

export function GuildTreasuryPanel(props: GuildWorkspaceProps) {
  const { shop, act, busy, mode, canTrade } = props;
  const [coin, setCoin] = useState<MarketCoin>(() => preferredShopCoin(shop));
  const [funded, setFunded] = useState(coin);
  const [amount, setAmount] = useState('10');
  const value = Number(amount);
  const valid = capValid(value);
  const blocked = busy || !canTrade;
  return <div className={styles.treasuryGrid}>
    <section className={styles.workspaceCard}>
      <header><MarketIcon name="bank" /><h3>Move funds</h3></header>
      <dl className={styles.treasuryReadout}>
        {townCoins.map((currency) => <div key={currency}><dt>Total in vault</dt>
          <dd><Coin coin={currency} amount={shop.funded?.[currency] ?? shop.available[currency] + shop.reserved[currency]} /></dd>
        </div>)}
      </dl>
      <div className={styles.fieldPair}>
        <label className={common.field}>Amount<input type="number" min={1} max={guildFillCap} value={amount}
          onChange={(event) => setAmount(event.target.value)} /></label>
        <label className={common.field}>Currency<CoinPicker coin={coin} change={setCoin} /></label>
      </div>
      <div className={common.row}>
        <button type="button" className={common.primary} disabled={blocked || !valid}
          onClick={() => void act({ type: 'fund', id: crypto.randomUUID(), coin, amount: value }).then((result) => {
            if (result && result.settlement?.status !== 'failed') setFunded(coin);
          })}>Fund vault</button>
        <button type="button" className={common.small} disabled={blocked || !valid || value > shop.available[coin]}
          onClick={() => void act({ type: 'withdraw', id: crypto.randomUUID(), coin, amount: value })}>Withdraw</button>
      </div>
      <p className={common.note}>{mode === 'testnet' ? 'Your wallet signs deposits and withdrawals.' : 'Deposits move coins from your purse into the shop vault.'}</p>
    </section>
    <TradingLimits key={funded} {...props} initialCoin={funded} />
  </div>;
}

function TradingLimits({ shop, act, busy, mode, canTrade, guild, initialCoin }: GuildWorkspaceProps & { initialCoin: MarketCoin }) {
  const authority = shop.authority;
  const [coin, setCoin] = useState(initialCoin);
  const [budget, setBudget] = useState(() => String(authority?.approved[coin] ?? shop.mandate.budget[coin]));
  const entries = authority?.items ?? [];
  const [caps, setCaps] = useState(() => limitsFor(coin));
  const limit = Number(budget);
  const chosen = guildItems.filter((item) => caps[item] !== undefined);
  const valid = budget.trim() !== '' && capValid(limit, 0)
    && (limit === 0 || chosen.length > 0 && chosen.every((item) => capValid(Number(caps[item]))));
  const prices: Partial<Record<GuildItem, string>> = {};
  const shops = new Map(guild.shops.map((seller) => [seller.id, seller]));
  for (const order of guild.orders) {
    const seller = shops.get(order.shopId);
    if (order.side !== 'ask' || order.coin !== coin || order.shopId === shop.id || order.available <= 0
      || (order.expiresAt > 0 && order.expiresAt <= Date.now()) || !capValid(order.price) || seller?.status !== 'active' || seller.packed
      || clerkSupplyBlock(order, seller, mode === 'testnet')) continue;
    prices[order.item] = String(Math.min(order.price, Number(prices[order.item] ?? Infinity)));
  }

  function limitsFor(value: MarketCoin) {
    return Object.fromEntries(entries.filter((entry) => entry.coin === value)
      .map(({ item, maxUnitPrice }) => [item, String(maxUnitPrice)])) as Partial<Record<GuildItem, string>>;
  }

  function chooseCoin(value: MarketCoin) {
    setCoin(value);
    setBudget(String(authority?.approved[value] ?? shop.mandate.budget[value]));
    setCaps(limitsFor(value));
  }

  return <form className={styles.workspaceCard} aria-label="Clerk trading limits" onSubmit={(event) => {
    event.preventDefault();
    if (!valid || !canTrade || busy) return;
    const purchaseScope = entries.filter((entry) => entry.coin !== coin);
    if (limit > 0) for (const item of chosen) purchaseScope.push({ item, coin, maxUnitPrice: Number(caps[item]) });
    void act({ type: 'mandate', id: crypto.randomUUID(), mandate: {
      ...shop.mandate, budget: { ...shop.mandate.budget, [coin]: limit }, purchaseScope, paused: false,
    } });
  }}>
    <header><MarketIcon name="register" /><h3>Clerk trading limits</h3></header>
    <div className={common.row}>
      <button className={common.small} type="button" disabled={!Object.keys(prices).length || (!limit && shop.available[coin] < 1)} onClick={() => {
        setCaps(prices);
        if (!limit) setBudget(String(Math.min(10, Math.floor(shop.available[coin]))));
      }}>Use shelf prices</button>
      <small className={common.note}>{!Object.keys(prices).length ? `No eligible sellers in ${coin}.`
        : !limit && shop.available[coin] < 1 ? `Fund the vault in ${coin} first.` : 'Preview the lowest asks as price limits.'}</small>
    </div>
    <div className={styles.fieldPair}>
      <label className={common.field}>Spending limit<input type="number" min={0} max={guildFillCap} value={budget}
        onChange={(event) => setBudget(event.target.value)} /></label>
      <label className={common.field}>Limit currency
        <select aria-label="Limit currency" value={coin} onChange={(event) => chooseCoin(event.target.value as MarketCoin)}>
          {townCoins.map((value) => <option key={value}>{value}</option>)}
        </select>
      </label>
    </div>
    <fieldset className={styles.allowedItems} disabled={limit === 0}>
      <legend>What may the clerk buy?</legend>
      {guildItems.map((item) => <div key={item} className={styles.allowedRow}>
        <label><input type="checkbox" checked={caps[item] !== undefined} onChange={(event) => {
          const checked = event.target.checked;
          setCaps((current) => ({ ...current, [item]: checked ? '1' : undefined }));
        }} />{guildCatalog[item].name}</label>
        {caps[item] !== undefined && <label className={styles.priceCap}>
          <span>Max each</span>
          <input type="number" min={1} max={guildFillCap} value={caps[item]}
            aria-label={`Max per ${guildCatalog[item].name.toLowerCase()}`}
            onChange={(event) => setCaps((current) => ({ ...current, [item]: event.target.value }))} />
        </label>}
      </div>)}
    </fieldset>
    {authority?.expiresAt && <p className={common.note}>Current approval expires {new Date(authority.expiresAt).toLocaleString()}.</p>}
    <button type="submit" className={common.primary} disabled={busy || !canTrade || !valid || (limit === 0 && !authority?.approved[coin])}>
      {limit === 0 && authority?.approved[coin] ? 'Revoke trading limit' : 'Approve trading limit'}
    </button>
    <p className={common.note}>{mode === 'testnet' ? 'Your wallet signs this limit. Treasury funds stay in the vault.' : 'This sets permissions for the existing funds in your vault.'}</p>
  </form>;
}
