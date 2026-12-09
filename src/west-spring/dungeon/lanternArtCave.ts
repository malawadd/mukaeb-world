import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import type { Tile } from '../../free-roam/renderers/groundArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import { beam, rock } from './orchardArtKit';
import { glassGrowth, lanternColors as p, lanternGroup, lanternLens, type LanternChamber } from './lanternArtKit';

const themes = {
  yard: { floor: 0x89706a, wall: 0x906658, seam: 0xbd8f71, background: 0x47333a, fill: 0xe8cab8, sun: 0xffd08c, tint: 0xf3d7bb },
  gallery: { floor: 0x626480, wall: 0x5e597c, seam: 0x9784a9, background: 0x241f3b, fill: 0xc3d2ef, sun: 0xd7b4ef, tint: 0xd4ccf5 },
  matron: { floor: 0x626f72, wall: 0x49797f, seam: 0x8aafa8, background: 0x1b3944, fill: 0xc1e0df, sun: 0xe3f0cf, tint: 0xcdebdc },
} as const;

export function lanternCaveFloor(room: LanternChamber): Tile[] {
  const { floor, seam } = themes[room];
  const tiles: Tile[] = [];
  for (let z = -17; z < 21; z += 2) for (let x = -17; x < 17; x += 2) {
    const aisle = room === 'yard' && x > -4 && x < 3 ? 1.13 : 1;
    const rim = Math.abs(x) > 11 && z % 6 === 1 ? seam : floor;
    const color = shade(rim, aisle * (.89 + hash(x, z, 932) * .18));
    tiles.push({ corners: [{ x, z, y: 0 }, { x, z: z + 2, y: 0 },
      { x: x + 2, z: z + 2, y: 0 }, { x: x + 2, z, y: 0 }], color });
  }
  return tiles;
}

function walls(room: LanternChamber) {
  const { wall, seam } = themes[room], groups: PropGroup[] = [];
  const backing = shade(wall, .62);
  const cutaway = { width: 74, depth: 78, bottom: 12 };
  for (const side of [-1, 1]) {
    const x = side * 18.9;
    groups.push({ ...lanternGroup(`${room}-continuous-${side}`, { x, z: 0 },
      [craft(x, -.7, -.04, 2.24, 12.2, 36.6, backing, 'stone', 'dressed')], 5.4), roof: true, cutaway });
    for (let i = 0; i < 9; i++) {
      const z = -16.4 + i * 4.19, drift = hash(i, side, 60), h = 6.65 + drift * 3.95;
      const slope = side * (17.84 + drift * .8);
      const boxes = rock(slope, -.05, z, 3.3 + drift * .82, h, 4.85, wall, side * 27 + i);
      if (room !== 'yard') {
        const at = { x: side * 15.36, y: .012, z: z + drift * 1.61 };
        boxes.push(...glassGrowth(at, 1.15 + drift * 1.77, room === 'gallery' ? p.purple : p.teal, i * 9 + side));
        boxes.push(...glassGrowth({ ...at, x: at.x + side * .39, y: 3.62 + drift * 1.21, z: z + .72 },
          .82 + drift * 1.31, room === 'gallery' ? p.cobalt : p.jade, i * 11 + side, 3));
      }
      if (i % 3 === 1 || room === 'yard') boxes.push(...lanternLens({ x: side * 15.85, y: 2.46 + drift, z },
        room === 'yard' ? p.amber : room === 'gallery' ? p.blue : p.frost, .79));
      groups.push(lanternGroup(`${room}-buttress-${side}-${i}`, { x: slope, z }, boxes, 3.25));
    }
  }
  for (let i = 0; i < 9; i++) {
    const x = -15.7 + i * 3.98, z = -17.8, h = 8.58 + hash(i, 7, 6) * 2.55;
    groups.push(lanternGroup(`${room}-depth-${i}`, { x, z }, rock(x, -.16, z, 5.14, h, 3.1, seam, 97 + i), 4.25));
  }
  groups.push({ ...lanternGroup(`${room}-backing`, { x: 0, z: -18.51 },
    [craft(0, -.7, -18.51, 37, 12.4, 2.65, backing, 'stone', 'dressed')], 5.5), roof: true, cutaway });
  return groups;
}

function lintel(room: LanternChamber) {
  const accent = room === 'yard' ? p.copper : room === 'gallery' ? p.cobalt : p.teal;
  const color = themes[room].seam;
  const group: PropGroup[] = [];
  for (const [n, z] of [-13.92, -3.67, 7.85].entries()) {
    const span = n === 0 && room === 'yard' ? 9 : 14.1;
    const startY = n === 0 && room === 'yard' ? 3.85 : 7.1;
    const peak = n === 0 && room === 'yard' ? 3.28 : 2.81;
    const arch: CubeArt[] = [], foot: CubeArt[] = [];
    for (let i = 0; i < 14; i++) {
      const x = -span + (i + .5) * span * 2 / 14, height = startY + peak * Math.sqrt(1 - (x / span) ** 2);
      const mass = span * 2 / 14 + .19;
      arch.push(craft(x, height, z, mass, .46, 1.05, i % 2 ? color : shade(color, .89), 'brick', 'dressed'),
        craft(x, height + .37, z + .45, mass, .14, .15, accent, 'tile', 'dressed'));
      if (i === 3 || i === 10) arch.push(...lanternLens({ x, y: height - .86, z: z + .14 },
        room === 'yard' ? p.amber : p.frost, 1.08));
    }
    for (const side of [-1, 1]) {
      const x = side * (span + .28);
      foot.push(craft(x, 0, z, 1.2, .43, 1.3, color, 'stone', 'dressed'),
        craft(x, .42, z, .71, startY - .27, .79, shade(color, .81), 'brick', 'dressed'),
        craft(x, startY - .05, z, 1.36, .29, .92, accent, 'tile', 'dressed'));
      if (room === 'yard') foot.push(beam({ x: x - side * 1.25, y: startY + 1, z },
        { x, y: startY - 1.51, z }, .34, .32, p.wood));
    }
    group.push(lanternGroup(`${room}-arch-footings-${n}`, { x: 0, z }, foot, 1.2),
      { ...lanternGroup(`${room}-arch-crown-${n}`, { x: 0, z }, arch, startY + peak / 2), roof: true,
        cutaway: { width: span * 2 + 7, depth: 24, bottom: startY - .5 } });
  }
  return group;
}

function shaftMarker(room: LanternChamber) {
  const { seam, wall } = themes[room], z = -15.91, boxes: CubeArt[] = [];
  boxes.push(craft(0, 0, z, 6.14, 5.1, .38, shade(wall, .40), 'brick', 'dressed'),
    craft(0, .065, z + .15, 5.49, .23, 1.74, shade(seam, .91), 'stone', 'dressed'));
  for (const side of [-1, 1]) {
    const x = side * 3.36;
    boxes.push(craft(x, 0, z + .46, .97, 5.29, .79, seam, 'stone', 'dressed'),
      craft(x, .25, z + .88, .20, 4.68, .12, room === 'yard' ? p.amber : p.frost, 'lamp', 'dressed'));
  }
  boxes.push(craft(0, 5.02, z + .46, 7.42, .69, .92, seam, 'stone', 'dressed'));
  if (room !== 'matron') for (let j = 0; j < 6; j++) {
    const x = -2.82 + j * 1.1;
    boxes.push(craft(x, .43, z + .55, .17, 4.38, .11, p.slate, 'tile'));
  }
  return lanternGroup(`${room}-dispatch-gate`, { x: 0, z }, boxes, 2.8);
}

export function lanternCave(room: LanternChamber) {
  const { background, fill, sun, tint } = themes[room];
  return { art: [...walls(room), ...lintel(room), shaftMarker(room)], interior: { background, fill, sun, tint } };
}
