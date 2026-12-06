export const marketDefinition = {
  id: 'caravan-exchange',
  districts: [
    { id: 'windscar', name: 'Windscar', currency: 'WIND', storefront: 'Windscar Provisioner' },
    { id: 'glasswind', name: 'Glasswind', currency: 'GLASS', storefront: 'Glasswind Outfitter' },
  ],
  coins: {
    WIND: { name: 'Windscar Marks', symbol: 'WIND', decimals: 6 },
    GLASS: { name: 'Glasswind Seals', symbol: 'GLASS', decimals: 6 },
  },
  goods: {
    'storm-filter': { name: 'Storm filter', seller: 'glasswind', coin: 'GLASS', price: 5, startingStock: 0 },
    'salt-crate': { name: 'Salt crate', seller: 'windscar', coin: 'WIND', price: 4, startingStock: 3 },
  },
  positions: {
    glasswind: { x: -6, z: -2.2 },
    windscar: { x: -2, z: -2.2 },
    bank: { x: 2, z: -2.2 },
    stall: { x: 6, z: -2.2 },
    rack: { x: 5, z: 4.8 },
  },
  jobs: { quartermaster: 'glasswind-procurement', clerk: 'stall-sales-clerk' },
} as const;

export type MarketMode = 'fixture' | 'testnet';
export type MarketStation = keyof typeof marketDefinition.positions;
export type MarketSeller = 'glasswind' | 'windscar' | 'stall';
export type MarketItem = keyof typeof marketDefinition.goods;
export type MarketCoin = keyof typeof marketDefinition.coins;
export type MarketPool = 'standard' | 'guarded';
export type MarketHex = `0x${string}`;
export type MarketTransaction = { to: MarketHex; data: MarketHex; value: '0x0'; label: string };
export type MarketReceipt = { url: string; reference: string };
export type MarketSettlement = {
  id: string;
  kind: 'exchange' | 'checkout' | 'restock';
  status: 'ready' | 'pending' | 'confirmed' | 'held' | 'failed';
  message: string;
  expiresAt?: number;
  transactions?: MarketTransaction[];
  receipts?: MarketReceipt[];
  hash?: MarketHex;
  decision?: { choice: 'small' | 'standard' | 'hold'; source: 'codex' | 'policy'; reason: string };
  trade?: { inputTinybars: number; feeTinybars: number; outputSauceBaseUnits: string };
};
export type MarketQuote = {
  id: string; pool: MarketPool; from: MarketCoin; to: MarketCoin; amount: number;
  expected: string; minimum: string; feeBps: number; expiresAt: number;
};
export type MarketOffer = {
  id: string; item: MarketItem; coin: MarketCoin; price: number; seller: string; expiresAt: number;
};
export type MarketSnapshot = {
  mode: MarketMode;
  wallet: string | null;
  balances: Record<MarketCoin, string>;
  bag: Record<MarketItem, number>;
  stock: Record<MarketItem, number>;
  stall: { owner: string; clerk: boolean; item: MarketItem | null; price: number | null; mine: boolean } | null;
  delivered: boolean;
  live: { bank: boolean; checkout: boolean; worker: boolean; pools: MarketPool[]; reason?: string };
  operations: MarketSettlement[];
};
export type MarketCommand =
  | { type: 'snapshot' | 'claim-stall' | 'assign-clerk' | 'deliver' | 'disconnect' }
  | { type: 'talk'; station: MarketStation; message: string }
  | { type: 'restock'; id: string }
  | { type: 'quote'; pool: MarketPool; from: MarketCoin; amount: number }
  | { type: 'exchange'; quoteId: string }
  | { type: 'offer'; station: MarketSeller }
  | { type: 'buy'; offerId: string }
  | { type: 'list-item'; item: MarketItem; price: number }
  | { type: 'receipt'; id: string; hash: MarketHex }
  | { type: 'challenge'; address: MarketHex }
  | { type: 'authenticate'; challengeId: string; signature: MarketHex };
export type MarketResponse = {
  state: MarketSnapshot;
  message?: string;
  quote?: MarketQuote;
  offer?: MarketOffer;
  settlement?: MarketSettlement;
  challenge?: { id: string; message: string };
};
