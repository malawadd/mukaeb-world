export const keepers = [
  ['gloves', 'Nimbo', '#9be8ff', 'Bellcloud Steps'],
  ['gauntlets', 'Tamm', '#ffcb6a', 'Brass Foundry'],
  ['cannon', 'Suhail', '#c8b4ff', 'Starwell'],
  ['frost', 'Rime', '#96f4ff', 'Glasswater Crypt'],
  ['bloom', 'Sila', '#b9f696', 'Root Archive'],
  ['sun', 'Aten', '#ffe383', 'Sundial Court'],
  ['magnet', 'Qutb', '#ffafa8', 'Lodestone Quarry'],
  ['bare', '', '#f9ca87', 'Windscar Basin'],
];

const gear = keepers.map(([id, name, color, place], index) => ({
  slug: 'gear-' + id, kind: 'gear', id, name, color, place, index, duration: 10,
}));
const bosses = gear.slice(0, 7).map(({ id, name, color, place, index }) => ({
  slug: 'boss-' + name.toLowerCase(), kind: 'boss', id, name, color, place, index, duration: 16,
}));
export const list = [
  ...gear, ...bosses,
  { slug: 'launch', kind: 'launch', color: '#ffdb87', index: 0, duration: 30 },
  { slug: 'combat-motion', kind: 'motion', color: '#ffd482', index: 2, duration: 12 },
  { slug: 'combos', kind: 'combos', color: '#acffe4', index: 5, duration: 20 },
  { slug: 'textures', kind: 'textures', color: '#ffca79', index: 1, duration: 20 },
  { slug: 'vfx', kind: 'vfx', color: '#f2b7ff', index: 7, duration: 12 },
];
