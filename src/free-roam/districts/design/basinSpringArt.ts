import { hash, shade, type CubeArt } from '../../renderers/cubeArt';
import { lantern, shadeCanopy } from '../../renderers/spineKit';
import { colors as c, craft, pottery, type PropGroup } from '../../renderers/storybookKit';
import { groundHeight } from '../../sim/terrain';
import { springShelter, springShelterPiers, springTerraces, springUpperPalms, type SpringTerrace } from '../../sim/westSpringLayout';
import { paintSpringPalm } from './springLowerOasisArt';

const moss = 0x536a3e, leaf = 0x647e43, newLeaf = 0x8da65c, mint = 0x87c5a5;
const water = 0x428f88, deep = 0x347c83, foam = 0xa7dfc9;

function stoneTerrace({ x, y, z, w, d, h, color }: SpringTerrace): CubeArt[] {
  const cap = y + h;
  const parts = [craft(x, y, z, w, h - .2, d, color, 'brick'),
    craft(x, cap - .44, z, w + .08, .23, d + .08, shade(color, .83), 'stone', 'dressed'),
    craft(x, cap - .20, z, w + .11, .20, d + .11, c.pale, 'stone', 'dressed')];
  for (let offset = 1.65; offset < Math.min(8, h - .45); offset += 1.24) {
    parts.push(craft(x, cap - offset, z, w + .04, .12, d + .04, shade(color, offset % 2 > 1 ? 1.02 : .83), 'stone'));
  }
  return parts;
}

function orchardCanopy(x: number, y: number, z: number, scale: number, seed: number): CubeArt[] {
  const sway = hash(seed, 11) * .28 - .14;
  const parts = [craft(x, y, z, .27 * scale, 2.3 * scale, .3 * scale, c.oldTimber, 'timber', 'dressed')];
  for (let limb = 0; limb < 5; limb++) {
    const angle = limb * 1.2566 + hash(seed, limb, 17) * .56;
    const radius = (.54 + hash(seed, limb, 23) * .47) * scale;
    const left = x + Math.sin(angle) * radius + sway, forward = z + Math.cos(angle) * radius;
    parts.push(craft(left, y + (2.03 + limb * .075) * scale, forward, 1.67 * scale, .49 * scale, 1.68 * scale,
      limb % 2 ? leaf : moss, 'cloth', 'outcrop', angle));
    if (limb % 2 === 0) parts.push(craft(left + .16 * scale, y + 2.33 * scale, forward, .99 * scale, .39 * scale, 1.19 * scale,
      newLeaf, 'cloth', 'outcrop', angle + .31));
  }
  parts.push(craft(x + sway, y + 2.64 * scale, z, 1.34 * scale, .44 * scale, 1.32 * scale, newLeaf, 'cloth', 'outcrop'));
  return parts;
}

function planting(terrace: SpringTerrace) {
  const { x, y, z, w, d, h, finish } = terrace;
  const base = y + h;
  const parts = [craft(x, base + .012, z, w - .35, .095, d - .38, 0x7b6949, 'stone', 'dressed')];
  if (finish === 'orchard') {
    for (let tree = 0; tree < (w > 6 ? 3 : 2); tree++) {
      const left = x - w / 2 + 1.17 + tree * 1.97;
      parts.push(...orchardCanopy(left, base + .12, z + (tree % 2 ? -.47 : .44), .92 + hash(x, tree) * .25, tree + w * 10));
    }
  }
  for (const row of [-.30, 0, .30]) {
    const forward = z + d * row;
    parts.push(craft(x, base + .10, forward, w - .53, .13, .23, moss, 'cloth', 'dressed'));
    parts.push(craft(x, base + .20, forward, w - .77, .10, .11, newLeaf, 'cloth', 'dressed'));
  }
  return parts;
}

function reservoir({ x, y, z, w, d, h, id }: SpringTerrace) {
  const level = y + h;
  const clear = id === 'west-spring-oasis';
  const parts = [craft(x, level + .009, z, w - .55, .055, d - .50, clear ? water : deep, 'water', 'dressed'),
    craft(x, level + .067, z, w - .96, .016, d - .91, clear ? 0x5aa99d : water, 'water', 'dressed')];
  for (const sign of [-1, 1]) {
    parts.push(craft(x + sign * (w / 2 - .13), level, z, .25, .14, d, c.pale, 'stone', 'dressed'),
      craft(x, level, z + sign * (d / 2 - .13), w, .14, .26, c.pale, 'stone', 'dressed'));
  }
  for (let index = 0; index < 6; index++) {
    const size = .8 + hash(index, w, 55) * 2.3;
    parts.push(craft(x - 1.35 + hash(index, d, 43) * 2.7, level + .102, z + (index - 2.5) * .67,
      size, .015, .046 + hash(index, h, 33) * .048, index % 2 ? mint : foam, 'water', 'dressed'));
  }
  return parts;
}

function towerTrim({ x, y, z, w, d, h }: SpringTerrace) {
  const top = y + h;
  const parts = [craft(x, top, z, w + .58, .37, d + .56, c.deepGlaze, 'tile', 'dressed'),
    craft(x, top + .38, z, w * .81, .26, d * .83, c.warmGlaze, 'tile', 'dressed'),
    craft(x, top - 3.14, z + d / 2 + .032, w - .38, 2, .07, c.lintel, 'brick', 'dressed'),
    craft(x, top - 1.18, z + d / 2 + .051, w + .12, .14, .16, c.deepGlaze, 'tile')];
  for (const column of [-1, 0, 1]) {
    parts.push(craft(x + column * .74, top - 3.21, z + d / 2 + .08, .18, 2.01, .19, c.pale, 'stone', 'dressed'));
  }
  return parts;
}

function springTerraceArt(terrace: SpringTerrace): PropGroup {
  const { id, x, y, z, h, finish } = terrace;
  const feature = finish === 'reservoir' ? reservoir(terrace) : finish === 'tower' ? towerTrim(terrace) : planting(terrace);
  return { id, x, y: y + h / 2, z, boxes: [...stoneTerrace(terrace), ...feature] };
}

function channel(id: string, x: number, z: number, source: number, target: number, width: number, reach: number): PropGroup {
  const wallY = Math.min(groundHeight(x, z), target) - .12;
  return { id, x, y: target + (source - target) / 2, z, boxes: [
    craft(x - .39, wallY, z, .91, source - wallY, width + .55, c.terra, 'brick', 'dressed'),
    craft(x - reach / 2, source - .25, z, reach, .28, width + .34, c.pale, 'stone', 'dressed'),
    craft(x - reach / 2, source + .045, z, reach, .032, width - .15, water, 'water', 'dressed'),
    craft(x + .027, target, z, .095, source - target + .063, width, water, 'water'),
    ...[-.36, -.08, .32].map((edge) => craft(x + .08, target + .08, z + width * edge, .035,
      source - target - .06, .069, edge < 0 ? foam : mint, 'water')),
    craft(x + .54, target + .04, z, 1.41, .027, width + .51, foam, 'water', 'dressed'),
  ] };
}

function gateFeed(): PropGroup {
  const x = -130.42, z = 89.15, y = 27.2;
  return { id: 'west-spring-orchard-feed', x, y, z, boxes: [
    craft(x, y + .018, z, 4.55, .055, .46, c.grout, 'stone', 'dressed'),
    craft(x, y + .077, z, 4.39, .021, .28, deep, 'tile', 'dressed'),
    craft(x - 2.09, y + .095, z, .27, .16, .64, c.pale, 'stone', 'dressed'),
  ] };
}

function headElbow(): PropGroup {
  const x = -134.3, y = 27.17, z = 87.03;
  return { id: 'west-spring-head-elbow', x, y, z, boxes: [
    craft(x, y - .30, z, 1.67, .30, 3.06, c.sandstone, 'stone', 'dressed'),
    craft(x, y + .18, z, 1.04, .044, 3.12, water, 'water', 'dressed'),
    craft(x + .45, y, z, .22, .23, 2.91, c.pale, 'stone', 'dressed'),
    craft(x - .63, y, z, .17, .21, 2.98, c.pale, 'stone', 'dressed'),
    craft(x + .53, y + .176, z - 1.20, 1.56, .05, 1.01, water, 'water', 'dressed'),
  ] };
}

function lowerShelter(): PropGroup {
  const { x, z, width, depth, roof } = springShelter;
  const y = groundHeight(x, z);
  const boxes = springShelterPiers.flatMap((pier) => [craft(pier.x, pier.y, pier.z, pier.w, pier.h, pier.d, pier.color, 'brick', 'dressed'),
    craft(pier.x, roof - .29, pier.z, .66, .24, .65, c.sandstone, 'stone', 'dressed')]);
  const canopy = shadeCanopy(x, roof - 3.4, z, width + .23, depth + .28, leaf, 3.52)
    .filter((piece) => piece.finish === 'cloth');
  return { id: 'west-spring-pool-shelter', x, y, z, cutaway: { width, depth, bottom: roof }, boxes: [
    ...boxes, ...canopy, craft(x, roof - .22, z + depth * .48, width + .10, .27, .19, c.oldTimber, 'timber'),
    ...pottery(x - 1.14, groundHeight(x - 1.14, z + 1.04), z + 1.04, .78, c.warmGlaze),
  ] };
}

const basinFigs = [[-124.1, 88.5], [-120.9, 91.9], [-115.4, 92.0], [-113.8, 86.0], [-119.1, 82.7]] as const;
const grove = basinFigs.map(([x, z], index): PropGroup => {
  const y = groundHeight(x, z);
  return { id: `west-spring-water-fig-${index}`, x, y, z, boxes: orchardCanopy(x, y, z, 1.25 + hash(index, 4) * .58, index + 19) };
});
const entry = { x: -113.45, z: 91.25, y: groundHeight(-113.45, 91.25) };
const hallBank = { x: -138.2, z: 105.9, y: groundHeight(-138.2, 105.9) };
const hallBankBed = [[-138.9, 104.5], [-137.6, 105.5], [-138.4, 106.65], [-139.6, 106.8]] as const;
const hallBankArt = hallBankBed.flatMap(([x, z], index) => {
  const y = groundHeight(x, z);
  return [craft(x, y -.075, z, .95, .22, 1.04, c.grout, 'stone', 'dressed'),
    craft(x, y + .14, z, .78, .094, .87, 0x7c6a47, 'stone', 'dressed'),
    craft(x + .12, y + .225, z - .05, .57, .39, .63, index % 2 ? leaf : moss, 'cloth', 'outcrop'),
    craft(x - .16, y + .254, z + .15, .42, .27, .48, newLeaf, 'cloth', 'outcrop', -.27)];
});

export const basinSpringArt: readonly PropGroup[] = [
  ...springTerraces.map(springTerraceArt), ...grove, lowerShelter(), gateFeed(), headElbow(),
  ...springUpperPalms.map((tree, index) => paintSpringPalm(tree, index + 17)),
  { id: 'west-spring-hall-planters', ...hallBank, boxes: hallBankArt },
  channel('west-spring-head-falls', -130.68, 85.86, 27.13, 17.78, 1.34, 3.4),
  channel('west-spring-lower-falls', -122.4, 86.0, 17.65, 6.86, 1.51, 1.56),
  { id: 'west-spring-approach-lamps', ...entry,
    boxes: [...lantern(entry.x, entry.y, entry.z, 1.25), ...lantern(-114.26, groundHeight(-114.26, 93.0), 93.0, 1.05)] },
];
