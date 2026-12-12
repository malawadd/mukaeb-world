export type Mode = 'textures' | 'hands';
export type Item = {
  id: string;
  label: string;
  category: string;
  material: string;
  action?: string;
  attack?: string;
  special?: string;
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
  scene('weaver-stall', 'Weaver’s pitch', 'Craft', 'cloth'),
  scene('potter-stall', 'Potter’s pitch', 'Craft', 'terracotta'),
  scene('porter-stall', 'Lamplit pitch', 'Craft', 'copper'),
];

function gear(id: string, label: string, action: string, attack: string, special: string): Item {
  return { id, label, category: 'Hand gear', material: '', action, attack, special };
}

export const hands = [
  gear('gloves', 'Cloud gloves', 'Boxing combo', 'Slip & hook', 'Comet flurry'),
  gear('gauntlets', 'Brass gauntlets', 'Brass clash', 'Hammer drop', 'Quake vault'),
  gear('cannon', 'Star cannon', 'Star burst', 'Twin twinkle', 'Supernova'),
  gear('frost', 'Frost claws', 'Ice fan', 'Crosscut', 'Glacier crown'),
  gear('bloom', 'Vine gloves', 'Bloom', 'Vine whip', 'Briar spiral'),
  gear('sun', 'Sun seals', 'Solar orbit', 'Sunwheel', 'Eclipse'),
  gear('magnet', 'Magnet mitts', 'Magnetic pull', 'Polarity flip', 'Flux storm'),
  gear('bare', 'Round hands', 'Wave', 'Palm pop', 'Meteor bounce'),
];

export const library = { textures, hands };
export const thumbnailColumns = 4;
export const thumbnailRows = Math.ceil((textures.length + hands.length) / thumbnailColumns);
export const motions = ['idle', 'equip', 'celebrate', 'action', 'attack', 'special'] as const;
export type Motion = typeof motions[number];
export const motionSeconds = { idle: 3, equip: 2, action: 2, celebrate: 3, attack: 2, special: 3 };
export const views = ['Scene', 'Overhead', 'Tile'] as const;
export type View = typeof views[number];
