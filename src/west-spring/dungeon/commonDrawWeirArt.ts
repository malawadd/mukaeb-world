import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import type { Tile } from '../../free-roam/renderers/groundArt';
import { craft, pottery } from '../../free-roam/renderers/storybookKit';
import { archedOpening } from '../stonework/masonry';
import { beam, reedClump, rock } from './orchardArtKit';
import { commonAt, commonGroup, drawLumen, drawPigment as p } from './commonDrawArtKit';
import { commonDrawLayout as at } from './commonDrawLayout';

export const weirSource = { x: 0, y: 0, z: -23.1 };

export function drawWeirFloor(): Tile[] {
  const { bounds, walls } = at;
  const rows = [bounds.far, -21, -19, -17, -15, -13, -11, -9, walls.shares, -4, -2, 0, 2.5, walls.prime, 7, 9, 11, 13, 14.5, bounds.near];
  const tiles: Tile[] = [];
  for (let i = 1; i < rows.length; i++) for (let x = -bounds.x; x < bounds.x; x += 2) {
    const z = rows[i - 1], following = rows[i], center = x + 1;
    const tint = z >= walls.prime ? Math.abs(center) < 5 ? p.pale : p.limestone
      : z >= walls.shares ? center < 0 ? 0xaeb2a0 : 0xb8b896 : Math.abs(center) < 5 ? 0xb3b9ad : 0xb7a487;
    tiles.push({ corners: [{ x, y: 0, z }, { x, y: 0, z: following }, { x: x + 2, y: 0, z: following }, { x: x + 2, y: 0, z }],
      color: shade(tint, .88 + hash(x, i, 309) * .22) });
  }
  return tiles;
}

function wallCourses(x: number, z: number, width: number, height: number, depth: number, tint: number, seed: number) {
  const boxes: CubeArt[] = [];
  const rows = Math.round(height / .67), columns = Math.ceil(width / 1.46), step = height / rows, run = width / columns;
  for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
    const xx = x + (col - (columns - 1) / 2) * run;
    boxes.push(craft(xx, row * step, z, run - .027, step - .024, depth + .046 * ((row + col) % 3),
      shade(row === 0 ? p.ochre : tint, .88 + hash(col, row, seed) * .27), 'brick', 'dressed'));
  }
  return boxes;
}

function crenels(x: number, y: number, z: number, width: number, depth: number, tint: number, crown = false) {
  const parts = [craft(x, y, z, width + .13, .17, depth + .21, p.ochre, 'stone', 'dressed'),
    craft(x, y + .17, z, width + .26, .18, depth + .28, p.pale, 'stone', 'dressed')];
  const count = Math.floor(width / (crown ? 1.43 : 1.14)), spread = (width - .31) / count;
  for (let i = 0; i < count; i++) {
    const offset = (i - (count - 1) / 2) * spread, h = crown ? .84 : .51;
    parts.push(craft(x + offset, y + .35, z, spread * .54, h, depth * .77, tint, 'stone', 'dressed'),
      craft(x + offset, y + .35 + h - .09, z, spread * .62, .13, depth * .94, p.chalk, 'stone', 'dressed'));
  }
  return parts;
}

function glazedFrieze(x: number, y: number, z: number, width: number, depth: number, color: number) {
  const parts: CubeArt[] = [craft(x, y, z, width, .14, depth, p.ink, 'tile', 'dressed')];
  const n = Math.floor(width / .53);
  for (let i = 0; i < n; i++) parts.push(craft(x + (i - (n - 1) * .5) * .53, y + .04, z + depth * .50,
    .37, .057, .046, i % 3 === 1 ? p.chalk : color, 'tile', 'dressed'));
  return parts;
}

function drawCrossWall(z: number, id: 'prime' | 'shares') {
  const early = id === 'prime', tint = early ? p.cerulean : p.aquamarine;
  const rise = early ? .99 : 1.24, spring = early ? 2.81 : 3.21, height = early ? 4.21 : 4.74;
  const drum = at.charges[early ? 'shares' : 'weir'];
  const drumCutawayDepth = 2 * (z - drum.z) + 1.3;
  const shell = [-1, 1].map(side => {
    const width = 11.08, x = side * 7.68;
    const cap = [...wallCourses(x, z, width, height - .23, .83, early ? p.limestone : p.pale, side * 9 + (early ? 58 : 79)),
      ...crenels(x, height - .23, z, width, .89, p.pale), ...glazedFrieze(x, height - .70, z, width, 1.02, tint),
      craft(x, .04, z, width, .27, 1.08, p.ochre, 'stone', 'dressed')];
    const group = commonGroup(`${id}-blind-wing-${side}`, { x, y: 2.31, z }, cap);
    return { ...group, cutaway: { width, depth: side < 0 ? drumCutawayDepth : 1.08, bottom: height - .21 } };
  });
  const arch = archedOpening({ id: `common-draw-${id}-gate`, x: 0, z, axis: 'x', width: 4.43, depth: .83,
    spring, rise, top: height + .38, stones: 15, pointed: !early });
  const intake = arch.art.map(g => ({ ...g, boxes: [...g.boxes.map(part => ({ ...part,
    color: part.finish === 'stone' ? (early ? p.chalk : p.pale) : p.ochre })),
    ...glazedFrieze(0, height + .26, z, 4.41, .95, tint), ...crenels(0, height + .40, z, 4.45, .81, p.limestone)] }));
  const jambs = [-1, 1].flatMap(side => {
    const x = side * 2.44;
    return [craft(x, .06, z, .47, height - .41, 1.15, p.ochre, 'brick', 'dressed'),
      craft(x, 1.08, z + .62, .288, 1.87, .096, p.ink, 'tile', 'dressed'),
      craft(x, 1.23, z + .674, .190, 1.49, .076, tint, 'tile', 'dressed'),
      ...drawLumen({ x, y: 2.61, z: z + .70 }, p.amber, .68)];
  });
  const lip = [craft(0, .016, z, 4.08, .047, 1.23, p.slate, 'tile', 'dressed'),
    ...[-1, 1].map(side => craft(0, .066, z + side * .54, 4.08, .018, .076, tint, 'tile', 'dressed'))];
  return [...shell, ...intake, commonGroup(`${id}-gate-jambs`, { x: 0, y: 1.26, z }, jambs),
    commonGroup(`${id}-gate-inset`, { x: 0, y: .04, z }, lip, true)];
}

function retainingTier(side: number, z: number, index: number) {
  const x = side * 14.46, w = index % 2 ? 2.64 : 3.41, deep = 6.05, h = index % 3 === 0 ? 5.58 : 4.04;
  const fill: CubeArt[] = [craft(x + side * 1.38, -.42, z, 4.8, h, deep + .49, p.jasper, 'stone', 'outcrop', side * .07),
    craft(x, 0, z, w, .79, deep + .11, p.ochre, 'brick', 'dressed')];
  for (let i = 0; i < 5; i++) {
    const iron = shade(i % 2 ? p.pale : p.limestone, .89 + hash(i, index, side + 22) * .31);
    fill.push(craft(x + side * (.04 + i * .063), .72 + i * (h - .73) / 5, z, w - i * .076, (h - .73) / 5 - .018,
      deep - .107 + .05 * i, iron, 'brick', 'dressed'));
    if (i % 2 === 0) fill.push(craft(x - side * .11, .77 + i * (h - .73) / 5, z, w + .13, .055,
      deep + .07, i === 4 ? p.cerulean : p.ochre, 'tile', 'dressed'));
  }
  for (let i = 0; i < 4; i++) {
    const span = z + (i - 1.5) * 1.49;
    fill.push(craft(x - side * .83, h - .20, span, .61, .57, .64, p.pale, 'stone', 'dressed'));
  }
  fill.push(craft(x, h - .29, z, w + .21, .17, deep + .22, p.chalk, 'stone', 'dressed'));
  if (index % 2 === 0) fill.push(...drawLumen({ x: side * 12.89, y: 2.08, z: z + .8 }, p.amber, .75));
  const group = commonGroup(`castellated-tier-${side}-${index}`, { x, y: 2.1, z }, fill);
  return { ...group, cutaway: { width: w + 1.19, depth: deep + .1, bottom: h - .23 } };
}

function pennant(x: number, z: number, color: number, motif: 'public' | 'growers') {
  const y = .25, parts = [craft(x - .67, y, z, .191, 2.87, .20, p.bronze, 'timber', 'dressed'),
    craft(x + .67, y, z, .191, 2.87, .20, p.bronze, 'timber', 'dressed'), craft(x, y + 2.75, z, 1.62, .118, .15, p.copper, 'timber', 'dressed'),
    craft(x, y + 1.28, z, 1.23, 1.49, .091, color, 'cloth', 'dressed'), craft(x, y + 1.355, z + .061, 1.06, .098, .032, p.chalk, 'cloth')];
  if (motif === 'public') for (const offset of [-.27, 0, .27]) parts.push(craft(x + offset, y + 1.79, z + .069,
    .119, .56, .044, p.chalk, 'cloth', 'dressed'));
  else for (const side of [-1, 1]) parts.push(beam({ x, y: y + 1.73, z: z + .08 }, { x: x + side * .32, y: y + 2.28, z: z + .08 },
    .104, .099, p.chalk, 'cloth'), craft(x + side * .216, y + 2.03, z + .079, .162, .18, .043, p.leaf, 'cloth', 'dressed'));
  return commonGroup(`${motif}-route-pennant`, { x, y: 1.48, z }, parts);
}

function highIntake() {
  const z = -24.40, arch = archedOpening({ id: 'common-draw-intake', x: 0, z, axis: 'x', width: 9.67, depth: 1.52,
    spring: 5.31, rise: 3.39, top: 9.28, stones: 19 });
  const towers = [-1, 1].map(side => {
    const x = side * 7.21, width = 4.93, height = 9.64;
    const parts = [ ...wallCourses(x, z, width, height, 2.73, p.pale, 470 + side), ...crenels(x, height, z, width, 2.9, p.chalk, true),
      ...glazedFrieze(x, height - .72, z + 1.43, width, .29, p.cerulean),
      craft(x + side * .36, 2.28, z + 1.435, .78, 3.32, .14, p.ink, 'tile', 'dressed'),
      craft(x + side * .36, 2.46, z + 1.538, .54, 2.98, .13, p.cerulean, 'tile', 'dressed'),
      ...drawLumen({ x: x - side * 1.26, y: 3.14, z: z + 1.75 }, p.amber, 1.16)];
    return commonGroup(`castellated-intake-tower-${side}`, { x, y: 4.5, z }, parts);
  });
  const intake = arch.art.map(g => ({ ...g, boxes: [...g.boxes.map(b => ({ ...b, color: b.finish === 'stone' ? p.chalk : p.limestone })),
    ...crenels(0, 9.27, z, 9.64, 1.33, p.pale, true), ...glazedFrieze(0, 8.97, z + .72, 9.71, .24, p.cerulean)] }));
  const recessed = [craft(0, -.91, z - .49, 9.67, 8.74, .83, p.soot, 'stone', 'dressed')];
  for (let step = 0; step < 5; step++) {
    const base = -1 + step * .75;
    recessed.push(craft(0, base, z + 1.20 - step * .43, 8.00 - step * .57, .71, .71,
      shade(p.teal, .74 + step * .071), 'tile', 'dressed'));
  }
  for (let i = 0; i < 10; i++) recessed.push(craft((i - 4.5) * .76, 4.61, z + .12, .217, 2.73, .39,
    i % 3 === 0 ? p.copper : p.ink, 'tile', 'dressed'));
  const canyon = [-1, 1].map(side => {
    const x = side * 13.84;
    return commonGroup(`red-fault-cliff-${side}`, { x, y: 5.3, z }, rock(x, -.64, z - 1.45,
      8.24, side > 0 ? 12.64 : 13.93, 6.5, p.jasper, side + 47));
  });
  return [...canyon, ...towers, ...intake, commonGroup('recessed-intake-and-steps', { x: 0, y: 3.54, z }, recessed)];
}

function embankmentDressing() {
  return [-1, 1].flatMap(side => {
    const x = side * 11.42;
    return Array.from({ length: 5 }, (_, i) => {
      const z = -18.01 + i * 6.93, hue = side < 0 ? p.cerulean : p.teal;
      const pieces = [...pottery(x - side * .28, 0, z - .42, .83, hue), ...pottery(x + side * .32, .04, z - .88, .49, p.jasper),
        ...reedClump(x - side * .33, 0, z + .78, .75, i + 34, i % 2 !== 0)];
      if (side === 1 && i < 4) pieces.push(...reedClump(x + side * .32, 0, z + .18, 1.02, i + 28, true));
      return commonGroup(`bank-ware-${side}-${i}`, { x, y: .21, z }, pieces);
    });
  });
}

function cliffShoulders() {
  return [-1, 1].flatMap(side => [{ z: -14.73, width: 5.69, h: 12.5 }, { z: -2.29, width: 7.17, h: 7.38 }]
    .map(({ z, width, h }, i) => {
      const x = side * (17.80 + i * .63), tint = i % 2 ? 0xb9745c : 0xa35e50;
      const stone = rock(x, -.31, z, width, h - i * .30 * side, 5.41 + i * 3, tint, side * 7 + i * 13 + 81);
      stone.push(craft(x - side * 1.26, h * .53, z - .37, width * .61, .31, 4.6,
        i ? p.ochre : p.jasper, 'stone', 'outcrop', side * .15));
      return commonGroup(`red-canyon-shoulder-${side}-${i}`, { x, y: h * .51, z }, stone);
    }));
}

function terraceTrainingBeds() {
  const x = 11.17, z = -4.31;
  const portions: CubeArt[] = [craft(x, .0, z, 1.94, .195, 3.76, p.limestone, 'stone', 'dressed'),
    craft(x, .19, z, 1.731, .147, 3.48, p.earth, 'cloth', 'dressed'),
    craft(x - .83, .257, z, .179, .114, 3.64, p.teal, 'tile', 'dressed')];
  for (let i = 0; i < 5; i++) {
    const between = z + (i - 2) * .59;
    portions.push(...reedClump(x + .2, .34, between, .54, 539 + i, i % 2 === 0));
    if (i % 2 === 0) portions.push(craft(x + .67, .34, between, .095, 1.42, .096, p.bronze, 'timber', 'dressed'));
  }
  portions.push(craft(x + .67, 1.65, z, .18, .119, 3.12, p.sage, 'cloth', 'dressed'));
  return commonGroup('growers-training-terrace', { x, y: .61, z }, portions);
}

export function commonWeirStructure() {
  const walls = [-1, 1].flatMap(side => Array.from({ length: 7 }, (_, i) => retainingTier(side, 13.45 - i * 5.71, i)));
  const steps = Array.from({ length: 3 }, (_, i) => craft(0, -.17 - i * .17, 16.37 + i * .69, 8.37 - i * .33, .167, .71,
    shade(p.limestone, 1 - i * .057), 'stone', 'dressed'));
  const foundation = [-1, 1].map(side => commonGroup(`side-foundation-${side}`, { x: side * 13.13, y: .08, z: -3.65 },
    [craft(side * 13.13, -.12, -3.65, .58, .32, 39.11, p.ochre, 'stone', 'dressed')]));
  const apron = commonGroup('far-wall-apron', { x: 0, y: .0, z: -23.56 },
    [craft(0, -.49, -23.56, 24.23, .50, 2.07, p.ochre, 'stone', 'dressed')]);
  return [...walls, ...drawCrossWall(at.walls.prime, 'prime'), ...drawCrossWall(at.walls.shares, 'shares'),
    ...highIntake(), ...cliffShoulders(), ...embankmentDressing(), terraceTrainingBeds(),
    pennant(-10.09, -2.1, p.ink, 'public'), pennant(10.08, -5.38, p.teal, 'growers'),
    ...foundation, apron, commonGroup('arrival-facing-steps', commonAt({ x: 0, z: 16.80 }), steps)];
}
