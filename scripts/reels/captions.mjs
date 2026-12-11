import { hands } from '../../src/workshop/catalog.ts';
import { bossFor } from '../../src/dungeons/catalog.ts';
import { list } from './list.mjs';

const introductions = {
  gloves: 'When the aqueduct went quiet, Nimbo took all the rain up to the ridge. Can Mukaeb bring it back?',
  gauntlets: 'The sound of Tamm’s fists used to tell the potters when the glaze was ready. Now it rattles every shutter in Kiln Court.',
  cannon: 'A whale surfaced in the reflection of a well. The caravan guides have been looking for their stars ever since.',
  frost: 'A hundred dry seasons and one last jar of water. Rime is still standing watch.',
  bloom: 'One seed for every family in Reedmere. Sila remembers them all by the scent of their blossoms.',
  sun: 'Aten tucked the sundial’s shadow under his wings. Now noon lasts as long as he wants.',
  magnet: 'Every compass in Windscar points to the burrow of a rather large horseshoe crab. Meet Qutb.',
};
const abilities = {
  gloves: 'Look for the four little bursts of color in Comet flurry. That rhythm came from Nimbo’s thunder.',
  gauntlets: 'From a brass tap to a ripple across the whole court. Mukaeb learned Quake vault in the foundry.',
  cannon: 'A tiny star gathers between Mukaeb’s hands. Wait for the moment it turns into a Supernova.',
  frost: 'The ice doesn’t melt when Mukaeb leaves the crypt. Watch Glacier crown bloom around those little claws.',
  bloom: 'A whole orchard in a pair of gloves. Watch the vines curl into Briar spiral and give Mukaeb a heart back.',
  sun: 'Mukaeb brought a little piece of noon home. The Sun seals borrow a moment of shelter from Aten’s Eclipse.',
  magnet: 'One blue mitt and one red mitt. Watch the little sparks join up as Flux storm gathers.',
  bare: 'Before the first dungeon, before the first pair of gloves, there was Meteor bounce. Even Mukaeb’s round hands have a special move.',
};
const features = {
  launch: ['The seven keepers', 'Seven dungeons, seven rewards',
    'A ram who stole the rain. A whale who carries the stars. A scarab who stopped the sundial. Meet all seven keepers of Windscar and the powers they leave behind. Which dungeon would you enter first?'],
  'combat-motion': ['Combat motion', 'From a parry to a somersault',
    'A little cube with floating shoes still needs good footwork. Six moments from Mukaeb’s practice court. Which one would you slow down?'],
  combos: ['Mixed combos', 'Five chains, five sparring partners',
    'Dusk relay, Sword dance, Cloud rush, Winter forge and Falling stars. Watch Mukaeb switch from steel to Cloud gloves in a single chain. Which combo would you name next?'],
  textures: ['Living textures', 'Twenty details from Windscar',
    'Fire curls, water skips over stone, and even the market silk catches the wind. Twenty little pieces of Mukaeb’s world in twenty seconds. Look for the dragonfly.'],
  vfx: ['Basin magic', 'Six spells from Spellcraft Yard',
    'Ember Bolt, Frost Shard, Clay Orb, Fault Ring, Ridge Lightning and Sunthread Beam. A little color from every corner of Spellcraft Yard. Which spell gets your vote?'],
};
const covers = { launch: 1.28, 'combat-motion': 2.93, combos: .48, textures: 1.42, vfx: 1.06 };
const groups = ['Bosses', 'Hand gear', 'Combat', 'World'];

export const films = list.map(reel => {
  const { slug, id, kind, duration, index } = reel;
  const gear = hands.find(h => h.id === id);
  const keeper = bossFor(id);
  let title, sub, caption, time, group;
  if (kind === 'boss') {
    title = keeper.name;
    sub = keeper.title;
    caption = introductions[id] + '\n\n' + keeper.dungeon + ' · Keeper drop · ' + gear.label;
    group = 0;
    time = .82;
  } else if (kind === 'gear') {
    title = gear.label;
    sub = gear.special;
    caption = abilities[id] + (keeper ? '\n\nDefeat ' + keeper.name + ' in ' + keeper.dungeon.replace(/^The /, 'the ') +
      ' to unlock ' + gear.label + '.' : '');
    group = 1;
    time = id === 'gauntlets' ? 1.4 : id === 'bare' ? .16 : 8.57;
  } else {
    [title, sub, caption] = features[slug];
    group = ['combos','motion'].includes(kind) ? 2 : 3;
    time = covers[slug];
  }
  return { group: groups[group], title, sub, description: caption + '\n\n#MukaebWorld #IndieGame #GameDev',
    time, duration, movie: slug + '.mp4', poster: 'covers/' + slug + '.jpg', slug, order: group * 10 + index };
}).sort((a,b) => a.order - b.order);
