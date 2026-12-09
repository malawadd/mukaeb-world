import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, pottery } from '../../free-roam/renderers/storybookKit';
import type { Point } from '../../free-roam/sim/types';
import { beam, inlay, nurseryLantern } from './orchardArtKit';
import { glassDiamond, glassLamp, glassRail, mothglassAt, mothglassGroup, mothglassPalette as p } from './mothglassArtKit';
import { mothglassBeds, mothglassLayout as at, type MothglassBed, type MothglassRoom } from './mothglassLayout';

export const mothglassSourceY = 1.23;
export const mothglassPrismY = 1.31;
export const mothglassFlowerY = .85;
export const mothglassBeamColors = { blue: p.sky, amber: p.amber };

function seedLeaves(x: number, y: number, z: number, seed: number, scale: number) {
  const leaves: CubeArt[] = [];
  for (let i = 0; i < 3; i++) {
    const turn = seed + i * Math.PI * 2 / 3;
    const tip = { x: x + Math.sin(turn) * .31 * scale, y: y + (.08 + i * .042) * scale,
      z: z + Math.cos(turn) * .31 * scale };
    leaves.push({ ...beam({ x, y: y + .05, z }, tip, .20 * scale, .085 * scale,
      shade(i % 2 ? p.leaf : p.olive, .93 + i * .08), 'cloth'), shape: 'outcrop' });
  }
  return leaves;
}

function moonleaf(x: number, y: number, z: number, scale: number, turn: number) {
  const parts = [craft(x, y, z, .077, .392 * scale, .079, p.leaf, 'cloth', 'dressed')];
  for (let petal = 0; petal < 5; petal++) {
    const theta = turn + petal * Math.PI * 2 / 5;
    const end = { x: x + Math.sin(theta) * .25 * scale, y: y + (.49 + petal % 2 * .034) * scale,
      z: z + Math.cos(theta) * .25 * scale };
    parts.push({ ...beam({ x, y: y + .37 * scale, z }, end, .17 * scale, .047 * scale,
      petal % 2 ? p.ice : p.glaze, 'salt'), shape: 'outcrop' });
  }
  parts.push(craft(x, y + .367 * scale, z, .145 * scale, .081 * scale, .144 * scale, p.sky, 'lamp', 'outcrop'));
  return [...parts, ...seedLeaves(x, y, z, turn, scale)];
}

function copperbell(x: number, y: number, z: number, scale: number, turn: number) {
  const stem = { x, y: y + .44 * scale, z };
  const hook = { x: x + Math.cos(turn) * .16 * scale, y: y + .59 * scale, z: z + Math.sin(turn) * .16 * scale };
  const parts = [craft(x, y, z, .071, .45 * scale, .078, p.leaf, 'cloth', 'dressed'),
    beam(stem, hook, .079, .077, p.olive, 'cloth'),
    craft(hook.x, hook.y - .24 * scale, hook.z, .26 * scale, .243 * scale, .26 * scale, p.amber, 'salt', 'outcrop', turn),
    craft(hook.x, hook.y - .27 * scale, hook.z, .30 * scale, .069 * scale, .29 * scale, p.gold, 'tile', 'dressed', turn),
    craft(hook.x, hook.y - .32 * scale, hook.z, .112 * scale, .085 * scale, .109 * scale, p.amberPale, 'lamp', 'outcrop')];
  return [...parts, ...seedLeaves(x, y, z, turn, scale)];
}

function bedSign(bed: MothglassBed) {
  const x = bed.x + (bed.side === 'west' ? -1.43 : 1.43), z = bed.z - 1.15;
  const blue = bed.tone === 'blue', tint = blue ? p.blue : p.gold;
  const boards = [craft(x - .37, 0, z, .15, 1.91, .16, p.bronze, 'timber', 'dressed'),
    craft(x + .37, 0, z, .15, 1.91, .16, p.bronze, 'timber', 'dressed'),
    craft(x, 1.19, z, .91, .66, .14, blue ? p.ink : p.bronze, 'tile', 'dressed'),
    craft(x, 1.81, z, 1.04, .10, .21, tint, 'tile', 'dressed')];
  if (blue) boards.push(craft(x, 1.36, z + .096, .31, .32, .07, p.ice, 'lamp', 'outcrop', Math.PI / 4),
    craft(x + .085, 1.46, z + .146, .19, .23, .041, p.ink, 'tile', 'outcrop', Math.PI / 4));
  else for (const column of [-1, 1]) boards.push(craft(x + column * .14, 1.35, z + .104,
    .21, .30, .073, p.amber, 'lamp', 'outcrop', column * .15));
  return mothglassGroup(`plot-insignia-${bed.id}`, { x, z }, boards, 1.27);
}

function flowerBed(bed: MothglassBed, index: number) {
  const { x, z, id } = bed, blue = bed.tone === 'blue';
  const border = blue ? p.storm : p.copper;
  const shells = [craft(x, .015, z, 3.76, .17, 2.57, p.limestone, 'stone', 'dressed'),
    craft(x, .15, z, 3.43, .12, 2.21, p.soil, 'cloth', 'dressed')];
  for (const side of [-1, 1]) {
    shells.push(craft(x + side * 1.71, .17, z, .25, .37, 2.43, border, 'tile', 'dressed'),
      craft(x, .17, z + side * 1.12, 3.46, .37, .23, border, 'tile', 'dressed'),
      craft(x, .54, z + side * 1.12, 3.20, .053, .16, blue ? p.glaze : p.gold, 'tile', 'dressed'));
  }
  for (let i = 0; i < 7; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    const ox = (col - 1.5) * .71 + (row ? .36 : 0), oz = row ? .42 : -.43;
    const scale = .81 + hash(index, i, 19) * .43, spin = hash(index, i, 947) * Math.PI * 2;
    shells.push(...(blue ? moonleaf : copperbell)(x + ox, .267, z + oz, scale, spin));
  }
  return [mothglassGroup(`flower-bed-${id}`, bed, shells, .33), bedSign(bed)];
}

function railStations(room: MothglassRoom) {
  const source = at.source[room], prism = at.prism[room];
  const sourceBase = [craft(source.x, 0, source.z, 1.38, .15, 1.14, p.rust, 'stone', 'dressed'),
    craft(source.x, .15, source.z, .76, .63, .72, p.bronze, 'brick', 'dressed'),
    ...glassLamp(source.x, .74, source.z, 1.04, p.ice, p.ink)];
  const prismBase = [craft(prism.x, 0, prism.z, 1.64, .15, 1.51, p.sand, 'stone', 'dressed'),
    craft(prism.x, .14, prism.z, 1.13, .76, 1.12, p.mortar, 'brick', 'dressed'),
    craft(prism.x, .66, prism.z, 1.29, .17, 1.23, p.ink, 'tile', 'dressed'),
    craft(prism.x, .81, prism.z, .88, .13, .88, p.gold, 'tile', 'dressed')];
  const rails = [mothglassGroup(`light-feed-${room}`, source, glassRail(source, prism, p.glaze), 0, true),
    ...mothglassBeds.filter(bed => bed.room === room).map(bed => mothglassGroup(`light-branch-${bed.id}`, bed,
      glassRail(prism, { x: bed.x, z: bed.z + 1.20 }, mothglassBeamColors[bed.tone]), 0, true))];
  return [...rails, mothglassGroup(`source-cage-${room}`, source, sourceBase, 1.05),
    mothglassGroup(`prism-plinth-${room}`, prism, prismBase, .48)];
}

function wardConsole() {
  const { x, z } = at.ward;
  const parts = [craft(x, 0, z, 1.43, .17, 1.10, p.limestone, 'stone', 'dressed'),
    craft(x, .15, z, 1.05, .74, .87, p.redstone, 'brick', 'dressed'),
    { ...craft(x, .78, z, 1.30, .16, .97, p.bronze, 'timber', 'dressed'), riseZ: -.33 },
    ...nurseryLantern({ x: x + .43, y: .81, z: z - .33 }, p.amber, .47),
    craft(x - .29, .88, z + .22, .289, .081, .30, p.ink, 'tile', 'dressed')];
  return mothglassGroup('amber-ward-console', at.ward, parts, .62);
}

function shadeStation() {
  const { x, z } = at.plate;
  return mothglassGroup('shade-plate-frame', at.plate, [craft(x, .014, z, 2.40, .088, 2.32, p.limestone, 'stone', 'dressed'),
    craft(x, .096, z, 2.15, .068, 2.06, p.bronze, 'tile', 'dressed'),
    ...inlay(at.plate, () => .168, p.mauve, .73, 12), glassDiamond(at.plate, .173, .32, p.glaze)], .11, true);
}

function serviceTable(name: string, at: Point, harvest: boolean) {
  const { x, z } = at;
  const boxes = [craft(x, .64, z, 1.79, .15, 1.15, harvest ? p.bronze : p.ink, 'timber', 'dressed'),
    craft(x, .792, z, 1.59, .048, .95, harvest ? p.mauve : p.glaze, 'cloth', 'dressed'),
    ...pottery(x + (harvest ? .76 : -.54), .842, z - .14, .44, harvest ? p.copper : p.blue)];
  for (const side of [-1, 1]) for (const end of [-1, 1]) boxes.push(craft(x + side * .75, .03, z + end * .44,
    .19, .62, .20, p.bronze, 'timber', 'dressed'));
  if (!harvest) boxes.push(craft(x + .24, .842, z + .14, .48, .063, .39, p.chalk, 'cloth', 'dressed', -.20));
  return mothglassGroup(name, at, boxes, .57);
}

function roost(room: MothglassRoom) {
  const point = at.roost[room], { x, z } = point;
  const boxes = [craft(x, .007, z, 1.38, .112, 1.27, p.rust, 'stone', 'dressed'),
    craft(x, .118, z, .24, .983, .24, p.bronze, 'timber', 'dressed'),
    craft(x, 1.095, z, .75, .117, .58, p.ink, 'timber', 'dressed'),
    craft(x, 1.204, z, .51, .091, .40, p.glaze, 'tile', 'dressed')];
  return mothglassGroup(`moth-roost-${room}`, point, boxes, .81);
}

export function mothglassStations() {
  return [...mothglassBeds.flatMap(flowerBed), ...railStations('nursery'), ...railStations('gallery'),
    wardConsole(), shadeStation(), serviceTable('receiving-desk', at.desk, false),
    serviceTable('west-tray-table', at.harvest.west, true), serviceTable('east-tray-table', at.harvest.east, true),
    roost('nursery'), roost('gallery')];
}
