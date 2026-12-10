export type Mode = 'textures' | 'hands';
export type Item = {
  id: string;
  label: string;
  category: string;
  material: string;
  action?: string;
};

function scene(id: string, label: string, category: string, material: string): Item {
  return { id, label, category, material };
}

export const textures = [
  scene('campfire', 'Campfire', 'Fire', 'fire'),
  scene('waterfall', 'Waterfall', 'Water', 'cascade'),
  scene('clouds', 'Clouds', 'Sky', 'cloud'),
  scene('rocks', 'Canyon rocks', 'Land', 'sandstone'),
  scene('spring', 'Oasis pool', 'Water', 'water'),
  scene('palm', 'Date palm', 'Land', 'palm'),
  scene('brazier', 'Brazier', 'Fire', 'coal'),
  scene('storm', 'Rainstorm', 'Sky', 'rain'),
  scene('crystals', 'Crystals', 'Land', 'crystal'),
  scene('fountain', 'Fountain', 'Water', 'marble'),
  scene('sandstorm', 'Sandstorm', 'Sky', 'sand'),
  scene('lava', 'Lava flow', 'Fire', 'lava'),
  scene('reeds', 'Reed bed', 'Land', 'moss'),
  scene('ice', 'Glacier', 'Water', 'ice'),
  scene('awning', 'Market silk', 'Craft', 'cloth'),
  scene('arch', 'Mosaic gate', 'Craft', 'mosaic'),
  scene('lantern', 'Lanterns', 'Craft', 'copper'),
  scene('cargo', 'Cedar crates', 'Craft', 'wood'),
  scene('pottery', 'Clay vessels', 'Craft', 'terracotta'),
  scene('kiln', 'Brick kiln', 'Craft', 'brick'),
];

function gear(id: string, label: string, action: string): Item {
  return { id, label, category: 'Hand gear', material: '', action };
}

export const hands = [
  gear('gloves', 'Cloud gloves', 'Boxing combo'),
  gear('gauntlets', 'Brass gauntlets', 'Brass clash'),
  gear('cannon', 'Star cannon', 'Star burst'),
  gear('frost', 'Frost claws', 'Ice fan'),
  gear('bloom', 'Vine gloves', 'Bloom'),
  gear('sun', 'Sun seals', 'Solar orbit'),
  gear('magnet', 'Magnet mitts', 'Magnetic pull'),
  gear('bare', 'Round hands', 'Wave'),
];

export const library = { textures, hands };
export const motions = ['idle', 'equip', 'action', 'celebrate'] as const;
export type Motion = typeof motions[number];
export const views = ['Scene', 'Overhead', 'Tile'] as const;
export type View = typeof views[number];
