export const marketSpecialists = {
  'glass-cutter': { name: 'Safa’s Glassworks', agent: 'Safa', role: 'Glass cutter', district: 'Glassworks',
    item: 'glass-sand', x: -34, z: -10, price: 2, bid: 1, coin: 'GLASS', stock: 18 },
  'copper-factor': { name: 'Tamar’s Weighhouse', agent: 'Tamar', role: 'Copper factor', district: 'Copper Weighyard',
    item: 'copper-ore', x: 31, z: 17, price: 3, bid: 2, coin: 'GLASS', stock: 16 },
  'loom-broker': { name: 'Rima’s Leather & Loom', agent: 'Rima', role: 'Leather broker', district: 'Loom Court',
    item: 'rough-hide', x: -7, z: 35, price: 4, bid: 3, coin: 'GLASS', stock: 12 },
} as const;

export type SpecialistId = keyof typeof marketSpecialists;
export function isMarketSpecialist(id: string): id is SpecialistId { return Object.hasOwn(marketSpecialists, id); }
