import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, pottery, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import type { SurfaceArt } from '../renderers/surfaceArt';
import { lanternLens } from './lanternArtKit';
import { beam, beamAt } from './orchardArtKit';
import { diamond, enamelPlaque, floor, loomColors as p, loomGroup } from './loomArtKit';
import { loomLayout as layout } from './loomLayout';
import { loomShaftVista } from './loomArtVista';

function swatches(halfDepth: number): { art: PropGroup; surface: SurfaceArt } {
  const at = { x: 9.95, y: 4.81, z: -halfDepth + 1.00 }, count = 12;
  const colors = [0xda9661, 0xbd5d58, 0xab5770, 0x8c679a, 0x676aa6, 0x447ba1,
    0x649796, 0x78a580, 0xa3a173, 0xc6ae67, 0xdebd70, 0xdaab69];
  const vertices: Position[] = [at], indices: number[] = [], boxes: CubeArt[] = [];
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI * 2 / count;
    vertices.push({ x: at.x + Math.sin(a) * 1.56, y: at.y + Math.cos(a) * 1.56, z: at.z });
    indices.push(0, i + 1, (i + 1) % count + 1);
  }
  for (let i = 0; i < count; i++) {
    const a = { ...vertices[i + 1], z: at.z + .086 }, b = { ...vertices[(i + 1) % count + 1], z: at.z + .086 };
    boxes.push(beam(a, b, .155, .19, p.brass, 'tile'), beam({ ...at, z: a.z }, a, .097, .10, p.umber, 'timber'));
  }
  boxes.push(craft(at.x, at.y - .21, at.z + .092, .45, .45, .13, p.brass, 'tile', 'dressed', Math.PI / 4),
    craft(at.x, at.y - 1.88, at.z + .14, 3.72, .20, .39, p.cobalt, 'tile', 'dressed'));
  return { art: loomGroup('glaze-wheel-frame', at, boxes, at.y + .3), surface: { id: 'loom-glaze-wheel',
    vertices, indices, faceColors: colors, doubleSided: true, castShadow: false, sortAt: at } };
}

function shopPendants(halfWidth: number, halfDepth: number) {
  const art: PropGroup[] = [];
  for (const [index, x] of [-9.6, -6.9, -4.2, 3.4, 6.1, 11.55].entries()) {
    const z = -halfDepth + (index % 2 ? 3.13 : 2.28), at = { x, z }, y = 6.65 + index % 2 * .28;
    const boxes: CubeArt[] = [craft(x, y + .37, z, 1.21, .14, .42, p.brass, 'tile', 'dressed'),
      craft(x, y - 1.51, z, .99, 1.98, .10, p.cobalt, 'cloth', 'dressed'),
      craft(x, y - 1.56, z + .066, .85, .138, .06, p.brass, 'cloth', 'dressed')];
    for (const side of [-1, 1]) {
      boxes.push(craft(x + side * .422, y - 1.38, z + .059, .073, 1.73, .044, p.honey, 'cloth', 'dressed'));
      for (let i = 0; i < 3; i++) boxes.push(craft(x + side * (.09 + i * .11), y - 1.70 + i * .04, z,
        .054, .16 + i * .045, .08, p.brass, 'cloth', 'dressed'));
    }
    for (let dy = 0; dy < 3; dy++) for (let sign = 0; sign < 4; sign++) {
      const x0 = x + (sign === 0 ? -.235 : sign === 2 ? .235 : 0), x1 = x + (sign === 0 ? 0 : sign === 2 ? 0 : -.235 * (sign - 2));
      const q = y - 1.16 + dy * .49;
      boxes.push(beam({ x: x0, y: q + (sign % 2 ? .18 : 0), z: z + .059 },
        { x: x1, y: q + (sign % 2 ? 0 : -.18), z: z + .059 }, .027, .031, p.amber, 'cloth'));
    }
    art.push(loomGroup(`dye-pendant-${index}`, at, boxes, 6.3));
  }
  for (const sign of [-1, 1]) {
    const x = sign * (halfWidth - 2.05), z = 7.2;
    const side = { x, z };
    art.push(loomGroup(`workshop-lamp-${sign}`, side, lanternLens({ ...side, y: 3.77 }, p.amber, .94), 4.4));
  }
  return art;
}

function dryingLoft(halfDepth: number) {
  const art: PropGroup[] = [];
  for (const [index, x] of [-9.8, -4.8, 3.10, 10.8].entries()) {
    const z = -halfDepth + .75, at = { x, z }, span = index === 2 ? 4.38 : 5.2, shelf = 3.75 + (index % 2 ? .12 : 0);
    const tones = [p.cream, p.cobalt, p.celadon, p.rose, p.honey];
    const boxes = [craft(x, shelf - .23, z, span, .28, 1.21, p.chalk, 'stone', 'dressed'),
      craft(x, shelf + .08, z + .56, span * .962, .081, .075, p.brass, 'tile', 'dressed')];
    for (let i = 0; i < 7; i++) {
      const xx = x + (i - 3) * span * .143, scale = .38 + hash(index, i, 513) * .20;
      boxes.push(...pottery(xx, shelf + .055, z - .03, scale, tones[(i + index) % tones.length]),
        craft(xx, shelf - .13, z + .55, .09, .42, .088, p.timber, 'timber', 'dressed'));
    }
    for (const side of [-1, 1]) boxes.push(beam({ x: x + side * (span * .39), y: shelf - .83, z: z - .39 },
      { x: x + side * (span * .39), y: shelf - .17, z: z + .55 }, .19, .19, p.teak));
    art.push(loomGroup(`drying-loft-${index}`, at, boxes, shelf + .18));
  }
  return art;
}

function ceilingShelves(halfWidth: number, halfDepth: number) {
  const art: PropGroup[] = [];
  const rear = { x: 0, z: -halfDepth - 1.7 };
  const mass: CubeArt[] = [];
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 3.65, shelf = i < 2 || i > 5 ? 6.5 : 7.75;
    mass.push(craft(x, 4.35, rear.z, 4.12, 5.39 + hash(i, 9, 71) * .71, 3.15,
      shade(p.rock, .89 + hash(i, 42, 19) * .17), 'stone', 'dressed'),
      craft(x, shelf, rear.z + 1.48, 4.1, .24, .49, p.plaster, 'brick', 'dressed'),
      craft(x, 8.9 + hash(i, 15, 71) * .38, rear.z, 3.8, .56, 3.27, p.clay, 'stone', 'outcrop'));
  }
  art.push({ ...loomGroup('north-cliff-overhang-roof', rear, mass, 8.4), roof: true,
    cutaway: { width: 43, depth: 76, bottom: 9.3 } });
  for (const side of [-1, 1]) {
    const x = side * (halfWidth - 1), z = -6.81, boxes: CubeArt[] = [];
    for (let i = 0; i < 4; i++) {
      const bay = z - 5.86 + i * 3.38, high = 7.76 + i * .10;
      boxes.push({ ...craft(x, high, bay, 4.56, .45, 3.48, p.plaster, 'stone', 'dressed'), riseX: -side * .63 },
        craft(x - side * 2.06, high + .38, bay, .62, .21, 3.57, p.cobalt, 'tile', 'dressed'),
        craft(x - side * 1.39, high - .34, bay + .90, .18, .29, .63, p.teak, 'timber', 'dressed'));
    }
    art.push({ ...loomGroup(`side-${side}-roof`, { x, z }, boxes, 8.2), roof: true,
      cutaway: { width: 55, depth: 47, bottom: 7.8 } });
  }
  return art;
}

function compassTiles() {
  const at = { x: -1.1, z: -2.56 }, boxes: CubeArt[] = [];
  for (const side of [-1, 1]) {
    const x = side < 0 ? -8.51 : 8.49;
    boxes.push(beamAt({ x, z: -7.66 }, { x, z: 4.89 }, floor, .14, p.brass, 'tile', .027));
    for (let k = 0; k < 6; k++) boxes.push(...diamond({ x, z: -6.6 + k * 2.1 }, k % 2 ? p.honey : p.chalk, .34, .058));
  }
  for (const radius of [.72, 1.57, 2.67]) boxes.push(...diamond(at, radius === 1.57 ? p.plaster : p.brass, radius, .096));
  return loomGroup('grand-floor-glaze-pattern', at, boxes, 0, true);
}

function freightCrate() {
  const station: Point = layout.stations.freight, at = { x: station.x - .66, z: station.z + .64 };
  const boxes = [craft(at.x, 0, at.z, .89, .68, .73, p.timber, 'timber', 'dressed'),
    craft(at.x, .65, at.z, 1.02, .17, .79, p.teak, 'timber', 'dressed'),
    craft(at.x, .22, at.z + .393, .42, .31, .053, p.celadon, 'cloth', 'dressed'),
    ...enamelPlaque({ x: at.x, z: at.z + .409 }, p.celadon, 0, .24, .39)];
  return loomGroup('receipt-freight-kit', at, boxes, .54);
}

export function loomDressing(halfWidth: number, halfDepth: number) {
  const palette = swatches(halfDepth);
  return { art: [palette.art, loomShaftVista(halfWidth), compassTiles(), freightCrate(), ...dryingLoft(halfDepth),
    ...ceilingShelves(halfWidth, halfDepth),
    ...shopPendants(halfWidth, halfDepth)], surfaces: [palette.surface] };
}
