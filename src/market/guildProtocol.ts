import type { MarketCoin, MarketHex, MarketReceipt } from './protocol';

export const guildCatalog = {
  'copper-ore': { name: 'Copper ore', source: 'Freight Rack', symbol: '◆' },
  'rough-hide': { name: 'Rough hide', source: 'Freight Rack', symbol: '◇' },
  'glass-sand': { name: 'Glass sand', source: 'Freight Rack', symbol: '✧' },
  'salt-crate': { name: 'Salt crate', source: 'Windscar Provisioner', symbol: '▧' },
  'storm-filter': { name: 'Storm filter', source: 'Glasswind Outfitter', symbol: '◈' },
} as const;
export const guildLicenseFee = 10;
export const guildPitchCount = 6;
export const guildFillCap = 100;
export type GuildItem = keyof typeof guildCatalog;
export type GuildStock = Partial<Record<GuildItem, number>>;
export type GuildSide = 'ask' | 'bid';
export type GuildRule = { item: GuildItem; side: GuildSide; coin: MarketCoin; price: number; quantity: number };
export type GuildMandate = { rules: GuildRule[]; budget: Record<MarketCoin, number>; paused: boolean };

export type GuildShop = {
  id: string; name: string; slug: string; agent: string; pitch: number | null;
  location: string; mine: boolean; status: 'pending' | 'active';
  ens?: string; clerkEns?: string; vault?: MarketHex; signer?: MarketHex; receipts?: MarketReceipt[];
};
export type GuildOwnedShop = GuildShop & {
  stock: GuildStock; available: Record<MarketCoin, number>; reserved: Record<MarketCoin, number>;
  mandate: GuildMandate; licenseId?: string; refundableAt?: number;
};
export type GuildOrder = GuildRule & {
  id: string; shopId: string; remaining: number; available: number; expiresAt: number;
};
export type GuildFill = {
  id: string; orderId: string; shopId: string; side: GuildSide; item: GuildItem;
  coin: MarketCoin; price: number; quantity: number; at: number; receipt?: MarketReceipt;
};
export type GuildVolume = {
  item: GuildItem; coin: MarketCoin; units24h: number; units7d: number;
  value24h: number; value7d: number;
};
export type GuildServiceReceipt = {
  id: string; at: number; total: string; estimate: string; receipt?: MarketReceipt;
};
export type GuildSnapshot = {
  shops: GuildShop[]; own: GuildOwnedShop | null; orders: GuildOrder[]; fills: GuildFill[];
  volume: GuildVolume[]; inventory: GuildStock; freightClaimed: boolean;
  live: boolean; reason?: string; freightQuote?: GuildServiceReceipt;
};

export type GuildCommand =
  | { type: 'license'; id: string; name: string; pitch: number }
  | { type: 'migrate'; id: string; pitch: number }
  | { type: 'registration' | 'refund' | 'freight' | 'freight-quote' | 'agent'; id: string }
  | { type: 'draft'; message: string }
  | { type: 'deposit'; id: string; item: GuildItem; quantity: number }
  | { type: 'fund' | 'withdraw'; id: string; coin: MarketCoin; amount: number }
  | { type: 'mandate'; id: string; mandate: GuildMandate }
  | { type: 'list' | 'bid'; id: string; item: GuildItem; coin: MarketCoin; price: number; quantity: number }
  | { type: 'fill'; id: string; orderId: string; quantity: number; fromShop?: boolean }
  | { type: 'cancel'; id: string; orderId: string };
