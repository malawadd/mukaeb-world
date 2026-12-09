import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import type { Tile } from '../../free-roam/renderers/groundArt';
import { craft, pottery } from '../../free-roam/renderers/storybookKit';
import { archedOpening } from '../stonework/masonry';
import { beam, rock } from './orchardArtKit';
import { glassDiamond, glassLamp, mossTiles, mothglassGroup, mothglassPalette as p } from './mothglassArtKit';
import { mothglassLayout as at } from './mothglassLayout';

export function mothglassFloor(): Tile[] {
  const rows = [-29, -27, -25, -23, -21, -19, -17, -15, -13, -11, -9, -7, -5, -3, -1, 2, 4, 6, 8, 10, 12, 14, 16];
  const tiles: Tile[] = [];
  for (let row = 1; row < rows.length; row++) for (let x = -13; x < 13; x += 2) {
    const z = rows[row - 1], next = rows[row];
    const aisle = Math.abs(x + 1) <= 2, border = Math.abs(x + 1) >= 10;
    const tone = aisle ? z < 2 ? 0xcfa099 : p.limestone : border ? 0xad7266 : z < 2 ? 0xc68d81 : p.sand;
    tiles.push({ corners: [{ x, y: 0, z }, { x, y: 0, z: next }, { x: x + 2, y: 0, z: next }, { x: x + 2, y: 0, z }],
      color: shade(tone, .89 + hash(x, row, 412) * .19) });
  }
  return tiles;
}

function stoneCourses(x: number, z: number, width: number, depth: number, height: number, axis: 'x' | 'z', seed: number) {
  const output: CubeArt[] = [], count = Math.ceil(width / 1.85), rise = height / 4;
  for (let layer = 0; layer < 4; layer++) for (let i = 0; i < count; i++) {
    const length = width / count, offset = -width / 2 + (i + .5) * length;
    const tint = shade(layer === 0 ? p.redstone : p.rust, .85 + hash(i, layer, seed) * .27);
    output.push(craft(x + (axis === 'x' ? offset : 0), rise * layer, z + (axis === 'z' ? offset : 0),
      axis === 'x' ? length - .025 : depth, rise - .026, axis === 'z' ? length - .025 : depth, tint, 'brick', 'dressed'));
  }
  return output;
}

function glassWallBays() {
  return [-1, 1].flatMap(side => Array.from({ length: 7 }, (_, i) => {
    const x = side * 12.78, z = 12.20 - i * 6.12, width = 6.14;
    const sill = stoneCourses(x, z, width, .97, 2.22, 'z', i + side * 17);
    sill.push(craft(x, 2.18, z, 1.11, .18, width + .09, p.limestone, 'stone', 'dressed'),
      craft(x - side * .47, 1.77, z, .113, .12, width, p.ink, 'tile', 'dressed'));
    for (const end of [-1, 1]) sill.push(craft(x, 2.32, z + end * 2.9, .82, 2.26, .38, p.rust, 'brick', 'dressed'),
      craft(x, 4.50, z + end * 2.9, .99, .20, .61, p.sand, 'stone', 'dressed'));
    for (let panel = -2; panel <= 2; panel++) {
      const zz = z + panel * 1.12;
      sill.push({ ...craft(x, 2.48, zz, .16, 1.85, 1.06,
        shade(panel % 2 ? p.storm : p.glaze, .91 + hash(panel, i, 311) * .12), 'salt', 'dressed'), alpha: .68 },
      craft(x - side * .095, 2.44, zz, .11, 1.97, .085, p.bronze, 'timber', 'dressed'),
      craft(x - side * .134, 3.25, zz, .075, .14, 1.09, p.glaze, 'tile', 'dressed'));
    }
    sill.push(craft(x, 4.35, z, .59, .17, width - .15, p.bronze, 'timber', 'dressed'));
    return { ...mothglassGroup(`glazed-wall-${side}-${i}`, { x, z }, sill, 2.12),
      cutaway: { width: 1.32, depth: width, bottom: 4.35 } };
  }));
}

function pavilionGate() {
  const { z, opening } = at.wall;
  const arch = archedOpening({ id: 'mothglass-inner-gate', x: 0, z, axis: 'x', width: opening * 2, depth: 1.05,
    spring: 3.32, rise: 1.49, top: 5.45, stones: 17, pointed: true });
  const lintel = arch.art.map(group => ({ ...group, boxes: group.boxes.map((piece, i) => ({ ...piece,
    color: i % 3 === 0 ? shade(p.limestone, .92 + hash(i, 4, 14) * .13) : i % 3 === 1 ? p.rust : p.clay })) }));
  const wings = [-1, 1].map(side => {
    const x = side * 7.82, width = 10.36;
    const stones = stoneCourses(x, z, width, 1.02, 4.89, 'x', 41 + side);
    stones.push(craft(x, 4.82, z, width + .13, .28, 1.23, p.limestone, 'stone', 'dressed'),
      craft(x, 3.85, z + .53, width, .24, .083, p.ink, 'tile', 'dressed'),
      craft(x, 3.96, z + .58, width, .075, .073, p.glaze, 'tile', 'dressed'),
      craft(side * 2.89, .04, z, .50, 4.87, 1.42, p.bronze, 'brick', 'dressed'),
      ...glassLamp(side * 3.03, 2.10, z + .69, .89, p.ice, p.bronze));
    for (let column = 0; column < 5; column++) stones.push(craft(side * (3.92 + 1.74 * column), 4.22, z + .571,
      1.38, .39, .09, column % 2 ? p.ink : p.storm, 'tile', 'dressed'));
    return { ...mothglassGroup(`inner-stone-wing-${side}`, { x, z }, stones, 2.24),
      cutaway: { width, depth: 4.9, bottom: 4.61 } };
  });
  const markings = [-1, 1].flatMap(side => [craft(side * 2.12, .034, z, .21, .043, 3.62,
    p.glaze, 'tile', 'dressed'), glassDiamond({ x: side * 2.12, z: z + 1.77 }, .05, .26, p.ice)]);
  return [...lintel, ...wings, mothglassGroup('inner-lane', { x: 0, z }, markings, 0, true)];
}

function farWindow() {
  const z = -28.61, x = 0, window: CubeArt[] = [];
  window.push(...stoneCourses(x, z, 25.13, .98, 3.81, 'x', 383),
    craft(x, 3.75, z, 25.32, .24, 1.21, p.limestone, 'stone', 'dressed'));
  for (let i = -4; i <= 4; i++) {
    const x = i * 2.59;
    const top = 5.70 + (4 - Math.abs(i)) * .29;
    window.push(craft(x, 3.96, z, 2.58, top - 3.96, .41, shade(i % 2 ? p.storm : p.ink, 1.08), 'salt', 'dressed'),
      craft(x, 4.04, z + .23, 2.22, top - 4.31, .19, shade(p.glaze, .80 + hash(i, 37, 51) * .24), 'salt', 'dressed'),
      craft(x - 1.24, 3.91, z + .28, .18, top - 3.81, .22, p.bronze, 'timber', 'dressed'),
      craft(x, top - .26, z + .24, 2.61, .23, .21, p.copper, 'timber', 'dressed'));
    for (const side of [-1, 1]) window.push(beam({ x: x + side * .66, y: 4.42, z: z + .37 },
      { x, y: top - .56, z: z + .37 }, .108, .11, p.ice, 'tile'));
  }
  for (const side of [-1, 1]) {
    window.push(...rock(side * 11.7, 0, z - .56, 3.3, 7.0, 3.4, p.redstone, 339 + side));
  }
  return mothglassGroup('northern-glass-crown', { x, z }, window, 3.15);
}

function growerDressing() {
  const group = [-1, 1].flatMap(side => [12.6, 7.7, -5.0, -13.3, -20.2, -25.7].map((z, i) => {
    const x = side * 11.2, flora = i % 2 ? p.olive : p.leaf;
    const stones = [...pottery(x + side * .55, .0, z - .49, .73, shade(p.glaze, .76 + .07 * i)),
      ...pottery(x, .0, z + .32, .58, i % 2 ? p.rust : p.storm), ...mossTiles(x + side * .42, z + .76, i + side * 91, flora),
      ...glassLamp(x + side * .43, .39, z - .49, .52, i % 3 ? p.sky : p.amberPale, p.bronze)];
    return mothglassGroup(`planter-bank-${side}-${i}`, { x, z }, stones, .37);
  }));
  const entry = Array.from({ length: 3 }, (_, index) => craft(0, -.18 - index * .19, 16.28 + index * .58,
    5.98 + index * .31, .18, .64, shade(p.limestone, 1 - index * .09), 'stone', 'dressed'));
  return [...group, mothglassGroup('front-terrace-steps', { x: 0, z: 16.58 }, entry, -.27)];
}

export function mothglassStructure() {
  return [...glassWallBays(), ...pavilionGate(), farWindow(), ...growerDressing()];
}
