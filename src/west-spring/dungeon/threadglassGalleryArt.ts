import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import type { Tile } from '../../free-roam/renderers/groundArt';
import { craft, pottery, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { archedOpening } from '../stonework/masonry';
import { beam, rock } from './orchardArtKit';
import { archiveGlyph, threadglassGroup as group, threadglassPigment as p, threadglassPlaced as placed } from './threadglassArtKit';
import { threadglassLayout as layout, threadglassReaders } from './threadglassLayout';

export const archiveDrum = { x: 0, y: 3.62, z: -21.55, radius: 2.91 };

export function archiveFloor(): Tile[] {
  const { bounds, wall } = layout;
  const rows = [bounds.far, -19, -17, -15, -13, -11, -9, -7, -5, -3, -1, 1, 3, wall.z, 6.5, 8.5, 10.5, 12.5, 14.25, bounds.near];
  const tiles: Tile[] = [];
  for (let i = 0; i < rows.length - 1; i++) for (let x = -bounds.x; x < bounds.x; x += 2) {
    const z = rows[i], next = rows[i + 1], center = x + 1;
    const pigment = z >= wall.z ? Math.abs(center) < 5 ? 0xb58b79 : 0x8a7581
      : Math.abs(center) > 8 ? 0x605863 : z < -10 ? 0x928295 : 0x857386;
    tiles.push({ corners: [{ x, z, y: 0 }, { x, z: next, y: 0 }, { x: x + 2, z: next, y: 0 }, { x: x + 2, z, y: 0 }],
      color: shade(pigment, .89 + hash(x, i, z >= wall.z ? 173 : 374) * .20) });
  }
  return tiles;
}

function runner(side: number, foyer: boolean) {
  const x = side * (foyer ? 9.8 : 10.6), z = foyer ? 10.5 : -6.1, width = foyer ? 2.17 : 1.91;
  const length = foyer ? 9.9 : 18.65, at = { x, y: .019, z };
  const pieces = [craft(x, at.y, z, width, .025, length, p.felt, 'cloth', 'dressed')];
  for (const offset of [-1, 1]) pieces.push(craft(x + offset * (width / 2 - .09), .044, z, .100, .019, length - .08, p.thread, 'cloth'),
    craft(x, .042, z + offset * (length / 2 - .18), width - .1, .026, .20, p.olive, 'cloth', 'dressed'));
  for (let i = 0; i < (foyer ? 5 : 9); i++) {
    const segment = z - length / 2 + 1.1 + i * 2.07;
    pieces.push(...archiveGlyph({ x, y: .055, z: segment }, shade(p.thread, .79), i % 2 === 0 ? 'diamond' : 'bars', .57));
  }
  return group(`felt-${foyer ? 'intake' : 'gallery'}-${side}`, at, pieces, true);
}

function floorDetails(): PropGroup[] {
  const result = [-1, 1].flatMap(side => [runner(side, true), runner(side, false)]);
  for (const side of [-1, 1]) {
    const x = side * 3.02;
    const joinery = Array.from({ length: 7 }, (_, i) => {
      const z = -8.8 - i * 1.65;
      return craft(x + Math.sin(i * .8) * .03, .025, z, .14, .036, 1.50, i % 3 ? p.copper : p.chalk, 'tile', 'dressed');
    });
    result.push(group(`drum-inset-rails-${side}`, { x, y: .025, z: -13.8 }, joinery, true));
  }
  const sill = [-10.35, -3.28, 3.28, 10.35].map((x, i) => craft(x, .011, -10.39, i % 3 === 0 ? 4.8 : 6.5,
    .037, .205, i % 2 === 0 ? p.copper : p.violet, 'tile', 'dressed'));
  result.push(group('crown-floor-sill', { x: 0, y: .03, z: -10.39 }, sill, true));
  return result;
}

function archiveLamp(x: number, y: number, z: number, tint = p.amber): CubeArt[] {
  return [craft(x, y, z, .53, .142, .53, p.shale, 'stone', 'dressed'),
    craft(x, y + .13, z, .34, .47, .34, tint, 'lamp', 'dressed'),
    craft(x, y + .59, z, .52, .12, .50, p.copper, 'tile', 'dressed'),
    craft(x, y + .71, z, .28, .16, .27, p.polished, 'tile', 'dressed'),
    ...[-1, 1].flatMap(a => [-1, 1].map(b => craft(x + a * .203, y + .119, z + b * .202,
      .056, .49, .056, p.binding, 'timber', 'dressed')))];
}

function shelfBundle(x: number, y: number, z: number, index: number): CubeArt[] {
  const tint = [p.thread, p.lavender, p.copper, p.plaster, p.olive][index % 5];
  return [craft(x, y, z, .72, .29, .28, tint, 'cloth', 'dressed'),
    craft(x - .19, y + .015, z, .082, .29, .32, p.binding, 'timber', 'dressed'),
    craft(x + .21, y + .012, z, .101, .30, .32, shade(tint, 1.26), 'tile', 'dressed')];
}

function archiveBay(side: number, z: number, index: number): PropGroup {
  const x = side * 13.65, height = 4.9 + hash(side, index, 28) * 1.09, inward = -side;
  const y = .26 + .08 * (index % 3), rim = x + inward * .50, recess = x - inward * .57;
  const blocks: CubeArt[] = [craft(recess, -.16, z, .52, height + .9, 4.14, p.ink, 'brick', 'dressed'),
    craft(x, -.06, z, 1.92, .36 + y, 4.57, p.shale, 'stone', 'dressed'),
    craft(rim, height - .35, z, 1.69, .31, 4.41, p.violet, 'brick', 'dressed'),
    craft(rim, height - .07, z, 1.80, .185, 4.61, p.lavender, 'stone', 'dressed')];
  for (const sign of [-1, 1]) {
    const pier = z + sign * 1.98;
    for (let row = 0; row < 6; row++) blocks.push(craft(x + inward * .08, row * height / 6, pier, 1.94, height / 6 - .017,
      .62 + (row % 3 === 0 ? .20 : 0), shade(row % 2 ? p.stone : p.violet, .89 + hash(row, sign, index) * .23), 'brick', 'dressed'));
    blocks.push(craft(x + inward * .72, 1.34, pier, .22, height - 1.36, .143, p.copper, 'tile', 'dressed'));
  }
  for (let row = 0; row < 2; row++) {
    const shelf = y + .79 + row * 1.26;
    blocks.push(craft(rim, shelf - .13, z, 1.13, .167, 3.31, p.binding, 'timber', 'dressed'),
      craft(rim + inward * .55, shelf + .025, z, .095, .097, 3.39, p.polished, 'timber', 'dressed'));
    for (let item = 0; item < 5; item++) {
      const bundleZ = z + (item - 2) * .51;
      if ((item + index + row) % 4 === 0) blocks.push(...pottery(rim, shelf + .04, bundleZ, .48, p.copper));
      else {
        blocks.push(...shelfBundle(rim, shelf + .045, bundleZ, index + item * row));
        if (item % 2 === 0) blocks.push(...shelfBundle(rim, shelf + .32, bundleZ, index + item + 2));
      }
    }
  }
  if (index % 2 === 0) blocks.push(...archiveLamp(x + inward * 1.39, 2.46, z - 1.83),
    craft(x + inward * 1.05, 2.34, z - 1.83, .78, .17, .43, p.copper, 'tile', 'dressed'));
  const art = group(`shelf-bay-${side}-${index}`, { x, y: 1.9, z }, blocks);
  return { ...art, cutaway: { width: 3.5, depth: 4.66, bottom: height - .2 } };
}

function archiveWall() {
  const { z } = layout.wall;
  const piers = [{ x: -10.58, size: 5.15 }, { x: 0, size: 8.02 }, { x: 10.58, size: 5.15 }];
  const wall = piers.map(({ x, size }, index) => {
    const parts: CubeArt[] = [];
    const count = index === 1 ? 8 : 5, width = size / count;
    for (let row = 0; row < 5; row++) for (let i = 0; i < count; i++) {
      const tone = row === 0 || row === 4 ? p.dusk : row % 2 ? p.stone : p.violet;
      parts.push(craft(x + (i - (count - 1) / 2) * width, row * .69, z + .036 * (row % 2), width - .022,
        .672, .70 + .11 * (row % 3), shade(tone, .89 + hash(i, row, index) * .22), 'brick', 'dressed'));
    }
    parts.push(craft(x, 3.46, z, size + .09, .20, 1.06, p.lavender, 'stone', 'dressed'),
      craft(x, 2.60, z, size + .05, .117, .95, p.copper, 'tile', 'dressed'));
    return { ...group(`divider-${index}`, { x, y: 1.70, z }, parts), cutaway: { width: size, depth: 1.0, bottom: 3.44 } };
  });
  return [...wall, ...threadglassReaders.flatMap((side, index) => {
    const at = layout.gates[side], tint = index === 0 ? p.amber : p.teal;
    const arch = archedOpening({ ...at, id: `threadglass-${side}-gate`, axis: 'x', width: 4.10, depth: .75,
      spring: 2.81, rise: .95, top: 4.16, stones: 13, pointed: true });
    const jambs = [-1, 1].flatMap(offset => [craft(at.x + offset * 2.05, 0, z, .40, 2.93, .84, p.stone, 'stone', 'dressed'),
      craft(at.x + offset * 1.95, 1.30, z + .47, .165, 1.06, .072, tint, 'tile', 'dressed'),
      ...archiveLamp(at.x + offset * 2.14, 2.23, z + .55, tint)]);
    return [...arch.art.map(g => ({ ...g, boxes: g.boxes.map(b => ({ ...b, color: b.finish === 'stone' ? p.lavender : p.violet })) })),
      group(`gate-jambs-${side}`, { ...at, y: 1.05 }, jambs),
      group(`gate-sill-${side}`, { ...at, y: .03 }, [craft(at.x, .012, z, 3.77, .053, .65, p.shale, 'stone', 'dressed'),
        craft(at.x, .067, z, 3.63, .018, .10, tint, 'tile')], true)];
  })];
}

function echoDrum() {
  const { x, y, z, radius } = archiveDrum;
  const frame: CubeArt[] = [], winding: CubeArt[] = [];
  for (const side of [-1, 1]) {
    const axle = x + side * 3.04;
    frame.push(craft(axle * 1.21, 0, z - .06, 1.42, 1.19, 3.57, p.shale, 'stone', 'dressed'),
      { ...beam({ x: axle * 1.20, y: .85, z: z + 1.67 }, { x: axle * 1.20, y: y, z }, .91, .67, p.stone, 'stone'), shape: 'outcrop' },
      craft(axle * 1.10, y - .46, z, 1.36, .88, .94, p.copper, 'tile', 'outcrop'),
      craft(axle * 1.27, y - .28, z, .58, .55, .64, p.polished, 'tile', 'dressed'));
    const ring = (i: number, r: number) => ({ x: axle, y: y + Math.cos(i * Math.PI / 9) * r, z: z + Math.sin(i * Math.PI / 9) * r });
    for (let i = 0; i < 18; i++) {
      const tint = shade(i % 3 ? p.violet : p.lavender, .88 + hash(i, side, 75) * .25);
      frame.push({ ...beam(ring(i, radius), ring(i + 1, radius), .65, .48, tint, 'stone'), shape: 'dressed' },
        beam(ring(i, radius - .31), ring(i + 1, radius - .31), .76, .083, p.copper, 'tile'));
      if (i % 3 === 0) frame.push({ ...beam(ring(i, .28), ring(i, radius - .40), .63, .36, p.shale, 'stone'), shape: 'outcrop' });
    }
  }
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12, b = a + (i % 2 ? .7 : -.65), r = 1.88 + hash(i, 17, 34) * .18;
    const tone = shade(i % 4 ? p.plaster : p.chalk, .72 + hash(i, 52, 14) * .29);
    const start = { x: -2.72, y: y + Math.cos(a) * r, z: z + Math.sin(a) * r };
    const end = { x: 2.72, y: y + Math.cos(b) * r, z: z + Math.sin(b) * r };
    winding.push(beam(start, end, .29, .24, tone, 'cloth'));
  }
  return [group('echo-drum-winding', { x, y, z }, winding), group('echo-drum-frames', { x, y: y - .21, z: z + .09 }, frame)];
}

function archiveBackdrop() {
  const z = -23.27;
  const foundations = [-1, 1].map(side => {
    const x = side * 8.79;
    const pieces = rock(x, -.18, z, 7.17, 7.8, 3.63, p.violet, side + 54);
    pieces.push(craft(x, 0, z + 1.69, 7.24, 1.28, .64, p.shale, 'brick', 'dressed'),
      craft(x, 1.28, z + 1.65, 7.38, .18, .81, p.copper, 'tile', 'dressed'),
      ...archiveLamp(x - side * 3.19, 1.36, z + 2.12));
    return group(`far-carving-${side}`, { x, y: 2.9, z }, pieces);
  });
  const arch = archedOpening({ x: 0, z: z - .48, id: 'threadglass-drum-niche', axis: 'x', width: 10.42, depth: 1.45,
    spring: 4.72, rise: 3.01, top: 8.5, pointed: true, stones: 17 });
  const colored = arch.art.map(g => ({ ...g, boxes: g.boxes.map(b => ({ ...b, color: b.finish === 'stone' ? p.stone : p.dusk })) }));
  return [...foundations, group('recess-shadow', { x: 0, y: 2.8, z: z - .92 }, [craft(0, -.06, z - .84, 10.78, 7.14, .70, p.ink, 'brick', 'dressed')]),
    ...colored, ...echoDrum()];
}

function southernBanner(side: number) {
  const at: Position = { x: 8.12 * side, y: .0, z: 15.7 };
  const parts = [craft(0, .04, 0, .73, .39, .66, p.shale, 'stone', 'dressed'),
    craft(0, .39, 0, .21, 2.80, .23, p.binding, 'timber', 'dressed'),
    craft(-side * .56, 2.87, 0, 1.47, .17, .29, p.copper, 'timber', 'dressed'),
    craft(-side * .63, 1.49, 0, 1.18, 1.38, .105, p.felt, 'cloth', 'dressed'),
    ...[-1, 1].map(offset => ({ ...craft(-side * .63, 1.69 + .23 * offset, .061, 1.11, .077, .027, p.thread, 'cloth'), riseX: side * .15 }))];
  return group(`intake-banner-${side}`, at, placed(at, parts));
}

function southernSill() {
  const near = layout.bounds.near;
  const pieces: CubeArt[] = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 5; i++) {
    const z = near + .35 + row * .68, width = 2.0, x = (i - 2) * width;
    pieces.push(craft(x, -.15 - row * .18, z, width - .026, .13, .70,
      shade(p.stone, .83 + hash(i, row, 10) * .24), 'stone', 'dressed'));
  }
  for (const side of [-1, 1]) pieces.push(craft(side * 5.18, -.62, near + .92, .54, .76, 2.23, p.violet, 'brick', 'dressed'));
  return group('entrance-stone-sill', { x: 0, y: -.12, z: near + .88 }, pieces);
}

export function galleryStructure() {
  const carved = [-1, 1].flatMap(side => Array.from({ length: 8 }, (_, i) => archiveBay(side, 13.45 - i * 4.52, i)));
  return [...floorDetails(), ...carved, ...archiveWall(), ...archiveBackdrop(), southernSill(), ...[-1, 1].map(southernBanner)];
}

export function archivePropLight(at: Point, id: string, tint: number) {
  return group(id, { ...at, y: .39 }, archiveLamp(at.x, .34, at.z, tint));
}
