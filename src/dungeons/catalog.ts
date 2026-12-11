export const sigils = ['gloves', 'gauntlets', 'cannon', 'frost', 'bloom', 'sun', 'magnet'] as const;
export type BossId = typeof sigils[number];
export type GearId = BossId | 'bare';

export type Boss = {
  id: BossId;
  name: string;
  title: string;
  dungeon: string;
  color: string;
  biome: string;
  lore: string;
  pattern: string;
  challenge: string;
  reward: string;
};

export const bosses: Boss[] = [
  {
    id: 'gloves', name: 'Nimbo', title: 'Shepherd of thunder', dungeon: 'The Bellcloud Steps',
    color: '#9be7fb', biome: 'Windscar heights',
    lore: 'The ridge herders once hung bronze bells in the clouds to guide their flocks home. Nimbo, a ram born in the first summer storm, still answers every bell. When the aqueduct went quiet, he gathered all the rain above the ridge and refused to let it fall.',
    challenge: 'Climb from the herders’ overlook through the Whistling Gallery. Dash through the wind bells on both sides of the broken belfry to raise the stairs to Nimbo.',
    pattern: 'Nimbo folds the clouds beneath his hooves and rushes across the court. A flurry of short thunderclaps follows his charge.',
    reward: 'Chain rapid strikes into Comet flurry, a four-beat echo of Nimbo’s thunder.',
  },
  {
    id: 'gauntlets', name: 'Tamm', title: 'Heart of the kiln', dungeon: 'The Brass Foundry',
    color: '#ffb272', biome: 'Kiln Court',
    lore: 'West Spring’s potters built Tamm out of cracked firebrick and the brass from a broken pump. He tapped a steady rhythm so the night shift could tell when the glaze was ready. Now a single beat can shake the shutters loose across Kiln Court.',
    challenge: 'Descend from the Ash Sluice into Hammerfall. Wake the drums with a hand action and cross the broken mould between furnace vents.',
    pattern: 'Tamm pounds the floor in heavy pulses. Expanding rings of molten brass sweep the court and leave small gaps between beats.',
    reward: 'Stagger a keeper with Hammer drop or interrupt a pattern with the wider Quake vault.',
  },
  {
    id: 'cannon', name: 'Suhail', title: 'Whale of the falling stars', dungeon: 'The Starwell',
    color: '#c6b5ff', biome: 'Saltglass observatory',
    lore: 'Caravan guides used to read the night sky in a well beyond Saltglass Gate. One evening a whale swam across the reflection. Suhail has carried the missing stars on his back ever since, surfacing when he hears footsteps on the old observatory floor.',
    challenge: 'Trace the caravan constellation in order. Cross both arms of Parallax Walk and climb the Meridian of Glass to the Sea of Fallen Stars.',
    pattern: 'Suhail marks pools of starlight around Mukaeb. Each bright circle becomes a shower of falling stars, then gives way to the next.',
    reward: 'Send twin stars across the court and call a longer burst of starlight with Supernova.',
  },
  {
    id: 'frost', name: 'Rime', title: 'The winter watch', dungeon: 'The Glasswater Crypt',
    color: '#85dcff', biome: 'Amber Cistern',
    lore: 'A keeper of the cistern once asked a white lynx to guard the last jar of clean water. Rime curled around it through a hundred dry seasons. Down in the crypt, every drop that falls from the ceiling freezes before it hits the ground.',
    challenge: 'Descend the Blue Nave and find the mirrors in the Shattered Choir. Leave room to slide on the ice before the final ascent to Rime.',
    pattern: 'Blue seams race across the floor in crossing lines. Rime turns them into ridges of ice as the reflections brighten.',
    reward: 'Crosscut slows a keeper. Glacier crown holds it still in a ring of ice.',
  },
  {
    id: 'bloom', name: 'Sila', title: 'Tender of the buried orchard', dungeon: 'The Root Archive',
    color: '#a9e798', biome: 'Reedmere canals',
    lore: 'The gardeners of Reedmere tied a seed to every name in the village register. Sila, a flowering serpent, kept those seeds alive when the canals ran dry. She can still remember every household by the scent of its blossom.',
    challenge: 'Follow the two boughs up from the Seed Vault. Stand still by each blossom until it takes root, then cross the High Orchard to the canopy.',
    pattern: 'Sila plants a scattering of buds across the court. Their circles fill with twisting vines that hold Mukaeb in place.',
    reward: 'Catch a keeper in living vines. Briar spiral returns a heart to Mukaeb.',
  },
  {
    id: 'sun', name: 'Aten', title: 'The noon eclipse', dungeon: 'The Sundial Court',
    color: '#ffda75', biome: 'Silt Crown',
    lore: 'Each noon a golden scarab carried the shadow of the great sundial from one terrace to the next. When the stone needle broke, Aten tucked the shadow beneath his wings. Even now, the irrigators wait for his signal to open the sluices.',
    challenge: 'Climb the Dawn Processional to the sundered horizons. The first seal in each hall starts a fourteen-second race to light the rest.',
    pattern: 'Aten alternates a burning outer ring with a brilliant center. The moving eclipse changes which part of the court is sheltered.',
    reward: 'Trace a broad Sunwheel or borrow the shelter of Eclipse for a moment of immunity.',
  },
  {
    id: 'magnet', name: 'Qutb', title: 'Compass of the deep', dungeon: 'The Lodestone Quarry',
    color: '#ff9ece', biome: 'Windscar freight line',
    lore: 'Qutb guided the ore carts through the quarry long before the first freight road. The great horseshoe crab slept under the rails with one claw pointing north. A new seam of lodestone has turned every compass in Windscar toward his burrow.',
    challenge: 'Follow the lit poles in order from Lift Nine to the Divided Vein. Resist the pull while crossing the suspended freight line.',
    pattern: 'The two colors of Qutb’s shell signal a change of polarity. Waves of attraction and repulsion move Mukaeb across the quarry.',
    reward: 'Pull a keeper closer with Polarity flip and break its rhythm with Flux storm.',
  },
];

export function isBossId(value: unknown): value is BossId {
  return typeof value === 'string' && sigils.some(id => value === id);
}

export function bossFor(id: BossId): Boss {
  return bosses.find(boss => boss.id === id)!;
}

export type KeeperMode = 'dungeon' | 'arena' | 'guide' | 'preview' | 'trial';
export const keeperPath = (boss: Boss, mode: KeeperMode = 'guide') =>
  '#/dungeons/' + boss.name.toLowerCase() + (mode === 'guide' ? '' : '/' + mode);

export function keeperRoute(hash: string) {
  if (hash === '#/dungeons' || hash === '#/arenas') {
    return { boss: bosses[0], mode: 'guide' as const };
  }
  const match = /^#\/dungeons\/([a-z]+)(?:\/(arena|dungeon|preview|trial))?$/.exec(hash);
  const boss = bosses.find(item => item.name.toLowerCase() === match?.[1]);
  if (boss && match) return { boss, mode: (match[2] ?? 'guide') as KeeperMode };
  return null;
}
