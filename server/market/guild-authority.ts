import { purchasePermissions, type GuildItem, type GuildMandate, type GuildSpendingAuthority } from '../../src/market/guildProtocol';
import type { MarketCoin, MarketMode } from '../../src/market/protocol';
import { unit } from './book';
import { day, emptyFunds, guildCoins, type GuildJournal, type GuildOrderState, type GuildShopState } from './guild-book';

export function guildPurchaseScope(shop: { mandate: GuildMandate }, item: GuildItem, coin: MarketCoin) {
  return purchasePermissions(shop.mandate).find((permission) => permission.item === item && permission.coin === coin);
}

export function reservesBalance(order: GuildOrderState, mode: MarketMode, now: number) {
  return !order.closed && order.side === 'bid' && order.remaining > 0 && (mode === 'testnet' || order.expiresAt > now);
}

export function reservedFunds(guild: GuildJournal, shopId: string, mode: MarketMode, now: number) {
  const output = emptyFunds();
  for (const order of Object.values(guild.orders)) {
    if (order.shopId === shopId && reservesBalance(order, mode, now)) output[order.coin] += order.price * order.remaining * unit;
  }
  return output;
}

function pendingFunds(guild: GuildJournal, shop: GuildShopState, coin: MarketCoin, now: number) {
  return Object.values(guild.orders).filter((order) => order.shopId === shop.id && order.coin === coin && order.pending
    && reservesBalance(order, 'testnet', now)).reduce((sum, order) => sum + order.price * order.remaining * unit, 0);
}

export function guildAvailableCash(guild: GuildJournal, shop: GuildShopState, coin: MarketCoin, mode: MarketMode, now: number) {
  const ledger = shop.funds[coin] - reservedFunds(guild, shop.id, mode, now)[coin];
  const verified = mode === 'testnet' && shop.vaultAuthority;
  return Math.max(0, verified ? Math.min(ledger, verified.cash[coin] - pendingFunds(guild, shop, coin, now)) : ledger);
}

export function remainingGuildAuthority(guild: GuildJournal, shop: GuildShopState, coin: MarketCoin, mode: MarketMode, now: number) {
  if (shop.mandate.paused) return 0;
  const live = mode === 'testnet' && shop.vaultAuthority;
  if (live) {
    if (live.paused || live.deadlines[coin] <= now) return 0;
    const approved = shop.mandate.budget[coin] * unit - reservedFunds(guild, shop.id, mode, now)[coin];
    return Math.max(0, Math.min(approved, live.remaining[coin] - pendingFunds(guild, shop, coin, now)));
  }
  const spent = shop.mandateDay === Math.floor(now / day) ? shop.usedBudget[coin] : 0;
  return Math.max(0, shop.mandate.budget[coin] * unit - spent - reservedFunds(guild, shop.id, mode, now)[coin]);
}

export function guildAuthorityView(guild: GuildJournal, shop: GuildShopState, mode: MarketMode, now: number): GuildSpendingAuthority {
  const items = purchasePermissions(shop.mandate);
  const scopedCoins = guildCoins.filter((coin) => shop.mandate.budget[coin] > 0 && items.some((item) => item.coin === coin));
  const verify = mode === 'testnet' && shop.vaultAuthority;
  const deadlines = verify ? scopedCoins.map((coin) => verify.deadlines[coin]) : [];
  const open = deadlines.filter((deadline) => deadline > now);
  const deadline = open.length ? Math.min(...open) : Math.max(0, ...deadlines);
  const available = shop.status === 'active' && !shop.mandate.paused && scopedCoins.length > 0 &&
    (mode === 'fixture' || Boolean(verify && !verify.paused && open.length));
  const amount = (coin: MarketCoin) => scopedCoins.includes(coin) && (mode === 'fixture' || verify)
    ? remainingGuildAuthority(guild, shop, coin, mode, now) / unit : 0;
  return { approved: shop.mandate.budget, remaining: { WIND: amount('WIND'), GLASS: amount('GLASS') }, items,
    available, ...(deadline ? { expiresAt: deadline } : {}) };
}
