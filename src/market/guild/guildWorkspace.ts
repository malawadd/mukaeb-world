import type { GuildOwnedShop, GuildSnapshot } from '../guildProtocol';
import type { MarketCoin, MarketMode } from '../protocol';
import type { GuildAction } from './guildUi';

export type GuildWorkspaceProps = {
  guild: GuildSnapshot;
  shop: GuildOwnedShop;
  act: GuildAction;
  busy: boolean;
  mode: MarketMode;
  canTrade: boolean;
};

export type GuildWorkspaceView = 'Sell' | 'Buy' | 'Orders' | 'Treasury' | 'Clerk' | 'Fittings';

export function preferredShopCoin(shop: GuildOwnedShop): MarketCoin {
  const { authority, available } = shop;
  if (authority?.available && authority.remaining.WIND > 0 && authority.remaining.GLASS === 0) return 'WIND';
  return available.WIND > 0 && available.GLASS === 0 ? 'WIND' : 'GLASS';
}
