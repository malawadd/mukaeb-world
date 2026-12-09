import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, pottery } from '../../free-roam/renderers/storybookKit';
import type { Point } from '../../free-roam/sim/types';
import { beam, reedClump } from './orchardArtKit';
import { commonAt, commonGroup, commonPlaced, drawLumen, drawPigment as p } from './commonDrawArtKit';
import { commonDrawChannels, commonDrawLayout as at, type CommonDrawChannel, type CommonDrawOutlet,
  type CommonDrawValve, type CommonDrawWaterPhase } from './commonDrawLayout';

export const drawValveIds = ['prime', 'first', 'second', 'head', 'tail'] as const;
export const drawOutletIds = ['cistern', 'trough', 'beds', 'proof'] as const;
export const drawChargeIds = ['prime', 'shares', 'weir'] as const;
export const drawBasinArt = {
  cistern: { w: 2.99, d: 2.09, rim: .57, stone: p.cerulean, water: p.cerulean },
  trough: { w: 3.40, d: 1.96, rim: .49, stone: p.ink, water: p.cerulean },
  beds: { w: 3.48, d: 2.72, rim: .32, stone: p.olive, water: p.aquamarine },
  proof: { w: 3.51, d: 2.08, rim: .66, stone: p.teal, water: p.aquamarine },
} as const;

export const drawValveTint: Readonly<Record<CommonDrawValve, number>> = {
  prime: p.cerulean, first: p.cerulean, second: p.leaf, head: p.amber, tail: p.aquamarine,
};

const waste = new Set<CommonDrawChannel>(['runoff', 'spill', 'tailrace']);

export function drawChannelColor(id: CommonDrawChannel) {
  if (waste.has(id)) return p.ochre;
  if (id === 'beds' || id === 'link') return p.teal;
  if (id.startsWith('ledge')) return p.sage;
  return p.ink;
}

export function drawChannelWidth(id: CommonDrawChannel) {
  return id === 'ramApproach' || id === 'ramExit' || id === 'weirApproach' ? 1.42 : id.startsWith('ledge') ? .98 : 1.15;
}

function channelBed(id: CommonDrawChannel) {
  const [a, b] = commonDrawChannels[id], dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
  const normal = { x: dz / length, z: -dx / length }, w = drawChannelWidth(id), tone = drawChannelColor(id);
  const pieces: CubeArt[] = [beam(commonAt(a, .036), commonAt(b, .036), w, .048, tone, 'tile')];
  const step = Math.max(3, Math.ceil(length / 1.39));
  const along = (i: number, side: number, y: number) => ({ x: a.x + dx * i / step + normal.x * w * .489 * side,
    z: a.z + dz * i / step + normal.z * w * .489 * side, y });
  for (const side of [-1, 1]) for (let i = 0; i < step; i++) {
    const stone = shade(id.startsWith('ledge') ? p.chalk : p.limestone, .83 + hash(i, side * 7, id.length) * .21);
    pieces.push(beam(along(i, side, .096), along(i + 1, side, .096), .183, .11, stone, 'stone'));
  }
  for (let i = 1; i < step; i += 2) {
    const fraction = i / step;
    const atX = a.x + dx * fraction, atZ = a.z + dz * fraction;
    pieces.push(craft(atX, .063, atZ, w * .68, .024, .080, shade(tone, 1.20), 'tile', 'dressed', Math.atan2(dx, dz)));
  }
  return commonGroup(`glazed-cut-${id}`, { x: (a.x + b.x) / 2, y: .043, z: (a.z + b.z) / 2 }, pieces, true);
}

function basinWalls(id: CommonDrawOutlet) {
  const point = at.outlets[id], { w, d, rim, stone } = drawBasinArt[id];
  const y = .092, atWorld = commonAt(point);
  const pieces = [craft(0, .025, 0, w + .53, .121, d + .48, p.gravel, 'stone', 'dressed'),
    craft(0, .143, 0, w, .043, d, shade(stone, .63), 'tile', 'dressed')];
  for (const side of [-1, 1]) {
    pieces.push(craft(side * w * .5, y, 0, .26, rim - .095, d + .21, p.limestone, 'brick', 'dressed'),
      craft(0, y, side * d * .5, w + .06, rim - .095, .25, p.limestone, 'brick', 'dressed'),
      craft(side * w * .5, rim, 0, .352, .139, d + .23, stone, 'tile', 'dressed'),
      craft(0, rim, side * d * .5, w + .10, .139, .343, stone, 'tile', 'dressed'));
  }
  if (id === 'trough') for (let i = -1; i <= 1; i++) pieces.push(craft(i * .88, .47, -.73,
    .239, .165, .51, p.copper, 'tile', 'outcrop'), craft(i * .88, .44, -.48, .178, .159, .13, p.brass, 'tile', 'dressed'));
  if (id === 'beds') for (let i = -1; i <= 1; i++) {
    pieces.push(craft(i * 1.01, .257, 0, .58, .143, 1.95, p.earth, 'cloth', 'dressed'));
    for (const side of [-1, 1]) pieces.push(...reedClump(i * 1.01, .40, side * .48, .26, i + 44 * side, false));
  }
  if (id === 'proof' || id === 'cistern') pieces.push(craft(w * .5 - .31, rim + .081, -d * .5 + .21, .43, .56, .39,
    shade(stone, .82), 'brick', 'dressed'), craft(w * .5 - .31, rim + .59, -d * .5 + .21, .52, .118, .51, p.brass, 'tile', 'dressed'));
  return commonGroup(`meter-basin-${id}`, { ...point, y: .4 }, commonPlaced(atWorld, pieces));
}

function wasteWell(id: 'runoff' | 'spill' | 'tailrace') {
  const point = at.outlets[id], { x, z } = point, w = id === 'tailrace' ? 2.27 : 1.83;
  const parts = [craft(x, .027, z, w + .39, .19, 1.74, p.ochre, 'stone', 'dressed'),
    craft(x, .208, z, w, .16, 1.43, p.soot, 'stone', 'dressed')];
  for (let i = 0; i < 5; i++) parts.push(craft(x + (i - 2) * w * .185, .34, z,
    .103, .119, 1.32, p.bronze, 'tile', 'dressed'));
  return commonGroup(`reclaim-grille-${id}`, { ...point, y: .31 }, parts);
}

function cisternGear(id: CommonDrawWaterPhase) {
  const point = at.charges[id], x = point.x, z = point.z;
  const parts = [craft(x, 0, z, 2.54, .166, 1.86, p.ochre, 'stone', 'dressed'),
    craft(x, .16, z, 2.23, .085, 1.55, p.ink, 'tile', 'dressed')];
  for (const side of [-1, 1]) parts.push(craft(x + side * 1.09, .22, z, .25, .80, 1.56, p.limestone, 'brick', 'dressed'),
    craft(x + side * 1.09, .98, z, .36, .13, 1.76, p.cerulean, 'tile', 'dressed'),
    craft(x, .24, z + side * .69, 2.23, .76, .23, p.limestone, 'brick', 'dressed'),
    craft(x, .98, z + side * .69, 2.26, .13, .34, p.cerulean, 'tile', 'dressed'));
  parts.push(craft(x - .70, 1.04, z + .57, .42, .42, .39, p.bronze, 'tile', 'outcrop'),
    craft(x - .70, 1.46, z + .57, .52, .13, .46, p.brass, 'tile', 'dressed'));
  return commonGroup(`charge-tank-${id}`, { ...point, y: .72 }, parts);
}

function valveStand(id: CommonDrawValve) {
  const point = at.valves[id], tint = drawValveTint[id], { x, z } = point;
  const boxes = [craft(x, .044, z, 1.73, .071, 1.57, p.gravel, 'stone', 'dressed', Math.PI / 4),
    craft(x, .114, z, 1.47, .074, 1.29, p.slate, 'tile', 'dressed', Math.PI / 4),
    craft(x, .184, z, 1.12, .068, .97, tint, 'tile', 'dressed', Math.PI / 4),
    craft(x, .252, z, .65, .59, .62, p.ochre, 'stone', 'dressed'),
    craft(x, .819, z, .83, .116, .78, p.copper, 'tile', 'dressed'),
    craft(x, .479, z + .319, .42, .127, .105, p.ink, 'tile', 'dressed')];
  return commonGroup(`splitter-stand-${id}`, { ...point, y: .54 }, boxes);
}

function ledgerFurniture() {
  const bookcase = at.ledger, desk = at.ledgerDesk;
  const library = [craft(bookcase.x, .026, bookcase.z, 1.76, .21, 1.35, p.gravel, 'stone', 'dressed'),
    craft(bookcase.x, .224, bookcase.z, 1.37, .50, 1.02, p.limestone, 'brick', 'dressed'),
    craft(bookcase.x, .712, bookcase.z, 1.63, .122, 1.39, p.ink, 'tile', 'dressed'),
    craft(bookcase.x, .403, bookcase.z + .528, .61, .16, .089, p.copper, 'tile', 'dressed')];
  const x = desk.x, z = desk.z;
  const furniture = [craft(x, .021, z, 2.46, .127, 1.33, p.ochre, 'stone', 'dressed'),
    craft(x, .61, z, 2.24, .131, 1.11, p.bronze, 'timber', 'dressed'),
    craft(x, .742, z, 2.06, .076, .903, p.ink, 'cloth', 'dressed'),
    craft(x + .41, .824, z + .14, .63, .072, .39, p.chalk, 'cloth', 'dressed', -.22),
    ...pottery(x - .841, .815, z - .241, .40, p.copper),
    ...[-1, 1].flatMap(side => [-1, 1].map(front => craft(x + side * .93, .135, z + front * .431,
      .18, .48, .17, p.bronze, 'timber', 'dressed')))];
  return [commonGroup('north-proof-document-vault', { ...bookcase, y: .41 }, library),
    commonGroup('south-commission-desk', { ...desk, y: .52 }, furniture)];
}

function weirSafetyStones() {
  const { x, z } = at.ramCrossing;
  const tiles: CubeArt[] = [];
  for (let n = -7; n <= 7; n++) {
    for (const offset of [-1, 1]) tiles.push(craft(x + n * .86, .023, z + offset * .68, .55, .050, .14,
      n % 2 ? p.ochre : p.jasper, 'tile', 'dressed'));
  }
  return [commonGroup('ram-crossing-cobbles', { x, y: .047, z }, tiles, true),
    ...[-1, 1].map(side => {
      const site = { x: x + side * 7.68, y: .30, z: z + .88 };
      return commonGroup(`ram-crossing-lamp-${side}`, site, drawLumen(site, p.amber, .67));
    })];
}

export function commonDrawStations() {
  return [...(Object.keys(commonDrawChannels) as CommonDrawChannel[]).map(channelBed), ...drawOutletIds.map(basinWalls),
    ...drawChargeIds.map(cisternGear), ...drawValveIds.map(valveStand), ...(['runoff', 'spill', 'tailrace'] as const).map(wasteWell),
    ...ledgerFurniture(), ...weirSafetyStones()];
}
