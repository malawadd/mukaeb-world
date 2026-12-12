import { useState } from 'react';
import { clerkSupplyBlock, guildCatalog, guildFillCap, type GuildItem, type GuildOrderPreview, type GuildSide } from '../guildProtocol';
import { MarketIcon } from '../marketHudIcons';
import type { MarketCoin } from '../protocol';
import { Coin, CoinPicker, guildItems } from './guildUi';
import { GuildItemArt } from './GuildItemArt';
import { preferredShopCoin, type GuildWorkspaceProps } from './guildWorkspace';
import common from './guild.module.css';
import styles from './guildWorkspace.module.css';

const priceSources = {
  'active-ask': ['asking price', 'asking prices'],
  'recent-sale': ['confirmed sale', 'confirmed sales'],
  'funded-bid': ['funded bid', 'funded bids'],
};

function defaultItem({ guild, shop }: GuildWorkspaceProps, selling: boolean) {
  return (selling && guildItems.find((item) => shop.stock[item] || guild.inventory[item])) || guildItems[0];
}

export function GuildTradeDesk(props: GuildWorkspaceProps & { side: GuildSide; openTreasury: () => void }) {
  const { guild, shop, act, busy, canTrade, side, openTreasury } = props;
  const selling = side === 'ask';
  const [item, setItem] = useState<GuildItem>(() => defaultItem(props, selling));
  const [selectedCoin, setCoin] = useState<MarketCoin>();
  const [quantity, setQuantity] = useState('1');
  const [fixedPrice, setFixedPrice] = useState('');
  const [marketPrice, setMarketPrice] = useState(false);
  const [preview, setPreview] = useState<GuildOrderPreview>();
  const coin = selectedCoin ?? (selling ? 'GLASS' : preferredShopCoin(shop));
  const units = Number(quantity);
  const carried = guild.inventory[item] ?? 0;
  const stock = shop.stock[item] ?? 0;
  const offers = selling ? [] : guild.orders.filter((order) => order.shopId !== shop.id && order.side === 'ask'
    && order.item === item && order.coin === coin && order.available > 0).sort((a, b) => a.price - b.price);
  const blockedSeller = (order: typeof offers[number]) => clerkSupplyBlock(order,
    guild.shops.find((shop) => shop.id === order.shopId), props.mode === 'testnet');
  const matches = offers.filter((order) => !blockedSeller(order)).slice(0, 2);
  const listed = guild.orders.filter((order) => order.shopId === shop.id && order.item === item && order.side === 'ask')
    .reduce((sum, order) => sum + order.remaining, 0);
  const freeStock = Math.max(0, stock - listed);
  const hasQuote = preview?.item === item && preview.coin === coin && preview.quantity === units;
  const price = marketPrice ? hasQuote ? preview.price : null : Number(fixedPrice);
  const total = units * (price ?? 0);
  const validUnits = Number.isSafeInteger(units) && units >= 1 && units <= guildFillCap;
  const validPrice = price !== null && Number.isSafeInteger(price) && price >= 1 && total <= guildFillCap;
  const scope = shop.authority?.items.find((entry) => entry.item === item && entry.coin === coin);
  const approved = Boolean(shop.authority?.available && scope);
  const buyBlock = !approved ? `Approve ${guildCatalog[item].name.toLowerCase()} purchases in ${coin}.`
    : price !== null && scope && price > scope.maxUnitPrice ? `Clerk’s ceiling is ${scope.maxUnitPrice} ${coin} each.`
      : total > shop.available[coin] ? `Only ${shop.available[coin]} ${coin} is available in the vault.`
        : total > (shop.authority?.remaining[coin] ?? 0) ? `Only ${shop.authority?.remaining[coin]} ${coin} of authority remains.` : '';
  const feedback = selling ? freeStock < units ? 'Add stock or enter fewer units.' : '' : buyBlock;
  const limitHelp = !selling && !approved;
  const post = canTrade && !busy && validUnits && validPrice && !feedback;

  async function checkPrice() {
    setPreview(undefined);
    const response = await act({ type: 'preview-order', side, item, coin, quantity: units });
    setPreview(response?.guildOrderPreview);
  }

  return <div className={styles.tradeDesk}>
    <section className={styles.catalog} aria-labelledby={`shop-catalog-${side}`}>
      <h3 id={`shop-catalog-${side}`}>{selling ? 'Your stockroom' : 'Guild catalog'}</h3>
      <div className={styles.catalogGrid} role="group" aria-label={selling ? 'Select stock to list' : 'Select goods to request'}>
        {guildItems.map((value) => {
          const onHand = shop.stock[value] ?? 0;
          const bag = guild.inventory[value] ?? 0;
          return <button key={value} type="button" className={styles.catalogCard} data-item={value}
            aria-pressed={item === value} onClick={() => { setItem(value); setPreview(undefined); }}>
            <span className={styles.catalogImage}><GuildItemArt item={value} className={styles.catalogArt} />
              {selling && <small className={styles.stockCount}>{onHand}</small>}
            </span>
            <strong>{guildCatalog[value].name}</strong>
            <small>{selling ? `${bag} in satchel` : `${onHand} stocked`}</small>
          </button>;
        })}
      </div>
      {selling ? <div className={styles.stockroom}>
        <MarketIcon name="bag" />
        <div><strong>{guildCatalog[item].name}</strong><small>{stock} in shop · {listed} listed · {carried} carried</small></div>
        {carried > 0 && <button type="button" className={common.small} disabled={busy || !canTrade} onClick={() => {
          void act({ type: 'deposit', id: crypto.randomUUID(), item, quantity: Math.min(carried, guildFillCap) });
        }}>Stock {Math.min(carried, guildFillCap)}</button>}
      </div> : <div className={styles.matches}>
        <strong>Current offers in {coin}</strong>
        {matches.length > 0 ? <ul>{matches.map((order) => <li key={order.id}>
          <span>{guild.shops.find((entry) => entry.id === order.shopId)?.name ?? 'Guild shop'}<small>{order.available} available</small></span>
          <span><Coin coin={coin} amount={order.price} /> each</span>
        </li>)}</ul> : <small>{offers.length ? blockedSeller(offers[0]) : `No ${guildCatalog[item].name.toLowerCase()} listed in this currency.`}</small>}
      </div>}
    </section>
    <form className={styles.orderDesk} onSubmit={(event) => {
      event.preventDefault();
      if (!post || price === null) return;
      void act({ type: selling ? 'list' : 'bid', id: crypto.randomUUID(), manual: true, item, coin, price, quantity: units })
        .then((result) => { if (result) setPreview(undefined); });
    }}>
      <header><h3>{selling ? 'List for sale' : 'Post a buy order'}</h3><p>{guildCatalog[item].name}</p></header>
      <div className={styles.fieldPair}>
        <label className={common.field}>Units
          <input aria-label="Units" type="number" min={1} max={guildFillCap} value={quantity}
            onChange={(event) => { setQuantity(event.target.value); setPreview(undefined); }} />
        </label>
        <label className={common.field}>Currency
          <CoinPicker coin={coin} change={(value) => { setCoin(value); setPreview(undefined); }} />
        </label>
      </div>
      <div className={styles.segment} role="group" aria-label="Pricing method">
        <button type="button" aria-pressed={!marketPrice} onClick={() => setMarketPrice(false)}>Fixed price</button>
        <button type="button" aria-pressed={marketPrice} onClick={() => setMarketPrice(true)}>Market price</button>
      </div>
      {marketPrice ? <div className={styles.priceCheck}>
        {hasQuote && preview.price !== null && preview.basis ? <div>
          <Coin coin={coin} amount={preview.price} /><small>
            {preview.basis.observations} {priceSources[preview.basis.kind][Number(preview.basis.observations !== 1)]}
          </small>
        </div> : hasQuote && preview.reason ? <p className={common.note}>{preview.reason}</p> : null}
        <button type="button" className={common.small} disabled={busy || !validUnits}
          onClick={() => void checkPrice()}>{hasQuote ? 'Check again' : 'Ask clerk for price'}</button>
      </div> : <label className={common.field}>Price per unit
        <input type="number" min={1} max={guildFillCap} value={fixedPrice} onChange={(event) => setFixedPrice(event.target.value)} />
      </label>}
      <div className={styles.orderTotal}><span>{selling ? 'Sale value' : 'Funds to reserve'}</span><Coin coin={coin} amount={total || '—'} /></div>
      {!selling && <p className={common.note}>Matching goods go straight to your stockroom at your bid price.</p>}
      {feedback && <p className={styles.tradeHint}>{feedback}</p>}
      {total > guildFillCap && <p className={styles.tradeHint}>The limit per fill is {guildFillCap} town coins.</p>}
      <button type="submit" className={common.primary} disabled={!post}>{selling ? 'Post listing' : 'Place buy order'}</button>
      {limitHelp && <button type="button" className={styles.textButton} onClick={openTreasury}>Approve this purchase</button>}
    </form>
  </div>;
}
