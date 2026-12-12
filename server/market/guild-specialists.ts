import { marketSpecialists, type SpecialistId } from '../../src/market/marketSpecialists';
import type { MarketMode } from '../../src/market/protocol';
import { unit } from './book';
import { newShop, type GuildJournal } from './guild-book';

export function specialistShelf(guild: GuildJournal, id: SpecialistId) {
  const spec = marketSpecialists[id];
  const shop = guild.shops[id];
  const orderId = `opening-lot-${id}`;
  if (guild.orders[orderId]) return;
  shop.stock[spec.item] = (shop.stock[spec.item] ?? 0) + spec.stock;
  guild.orders[orderId] = { id: orderId, shopId: id, side: 'ask', item: spec.item, coin: spec.coin, price: spec.price,
    quantity: spec.stock, remaining: spec.stock, available: spec.stock, expiresAt: Number.MAX_SAFE_INTEGER };
}

export function openSpecialistShops(guild: GuildJournal, mode: MarketMode) {
  for (const id of Object.keys(marketSpecialists) as SpecialistId[]) {
    if (guild.shops[id]) continue;
    const spec = marketSpecialists[id];
    const shop = guild.shops[id] = newShop({ id, owner: `guild:${id}`, name: spec.name, slug: id, agent: spec.agent,
      pitch: null, status: 'active', location: spec.district });
    if (mode !== 'fixture') continue;
    specialistShelf(guild, id);
    const orderId = `freight-call-${id}`;
    const quantity = 6;
    shop.funds.GLASS = spec.bid * quantity * unit;
    shop.mandate.paused = false;
    guild.orders[orderId] = { id: orderId, shopId: id, item: spec.item, side: 'bid', coin: spec.coin, price: spec.bid,
      quantity, remaining: quantity, available: quantity, expiresAt: Number.MAX_SAFE_INTEGER };
  }
}
