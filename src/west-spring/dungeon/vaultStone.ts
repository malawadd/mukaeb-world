import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import type { Tile } from '../../free-roam/renderers/groundArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';

export type VaultRoom = 'water' | 'animal' | 'boss';
type VaultArchitecture = VaultRoom | 'kiln';

export const vaultPalettes = {
  water: { floor: 0x5f777d, mortar: 0x354b52, dressed: 0x718f91, lip: 0xa3bec0, trim: 0x589c9a, glow: 0x9df8ef },
  animal: { floor: 0x626564, mortar: 0x393c4b, dressed: 0x777289, lip: 0xa997b0, trim: 0x77688e, glow: 0xd4a6ff },
  boss: { floor: 0x6c5b53, mortar: 0x443744, dressed: 0x817070, lip: 0xba956c, trim: 0xb07856, glow: 0xffc475 },
  kiln: { floor: 0x66606a, mortar: 0x473f50, dressed: 0x726074, lip: 0xc99a83, trim: 0xb66b55, glow: 0xffa645 },
};

export function vaultGroup(id: string, x: number, z: number, boxes: readonly CubeArt[], y = 0): PropGroup {
  return { id: `vault-${id}`, x, y, z, boxes };
}

export function vaultFloor(room: VaultArchitecture): Tile[] {
  const { floor, mortar } = vaultPalettes[room];
  const half = room === 'boss' ? 14 : room === 'kiln' ? 16 : 17;
  const front = room === 'boss' ? 19 : 21;
  const result: Tile[] = [];
  for (let z = -half; z < front; z += 2) for (let x = -half; x < half; x += 2) {
    const band = room === 'boss' ? Math.abs(Math.hypot(x + 1, z + 1) - 7.5) < 1.3 : Math.abs(x + 1) < 3.25;
    const y = 0;
    result.push({ corners: [{ x, y, z }, { x, y, z: z + 2 }, { x: x + 2, y, z: z + 2 }, { x: x + 2, y, z }],
      color: shade(band ? floor : mortar, .86 + .23 * hash(x, z, 167)) });
  }
  return result;
}

type Solid = { x: number; y: number; z: number; w: number; h: number; d: number };

export function vaultWalls(room: VaultArchitecture) {
  const c = vaultPalettes[room];
  const side = room === 'boss' ? 13 : room === 'kiln' ? 15 : 16;
  const back = room === 'boss' ? 13 : room === 'kiln' ? 14 : 15;
  const height = room === 'boss' || room === 'kiln' ? 8.8 : 8;
  const solids: Solid[] = [], art: PropGroup[] = [];

  function addSolid(x: number, y: number, z: number, w: number, h: number, d: number) {
    solids.push({ x, y, z, w, h, d });
  }

  for (const sign of [-1, 1]) {
    const x = sign * (side + .44), inner = x - sign * .77;
    const sideStone: CubeArt[] = [];
    addSolid(x, -.2, .3, 1.14, height, back * 2 + .9);
    for (let z = -back + 1; z <= back; z += 3.07) {
      const crest = height + .16 + hash(Math.floor(z), sign, 17) * .7;
      sideStone.push(craft(x, -.24, z, 1.14, crest, 3.13, shade(c.dressed, .83 + hash(Math.floor(z), sign, 211) * .28), 'brick'));
      sideStone.push(craft(inner, -.07, z, .65, .63, 3.06, c.mortar, 'stone', 'dressed'),
        craft(inner, 2.68, z, .37, .23, 3.07, c.trim, 'tile', 'dressed'),
        craft(inner, 3.01, z, .31, .095, 3.06, c.lip, 'stone'),
        craft(inner, 6.52, z, .57, .25, 3.05, c.lip, 'stone', 'dressed'),
        craft(inner, 6.81, z, .47, .37, 3.05, shade(c.trim, .82), 'tile'));
      if (Math.floor(z + back) % 2) {
        sideStone.push(craft(inner - sign * .23, 1.44, z + .82, .38, 3.8, .91, c.dressed, 'brick', 'dressed'),
          craft(inner - sign * .36, 1.39, z + .82, .54, .22, 1.19, c.lip, 'stone', 'dressed'));
      }
      sideStone.push(craft(inner - sign * .14, 4.32, z, .21, .61, .77, c.mortar, 'stone', 'dressed'),
        craft(inner - sign * .36, 4.48, z, .18, .29, .35, c.glow, 'lamp', 'outcrop'));
    }
    const wall = vaultGroup(`side-${sign}`, x, 0, sideStone, 3.5);
    art.push(room === 'boss' ? { ...wall, cutaway: { width: 10.2, depth: back * 2, bottom: 8 } } : wall);

    const frontX = (side + 5.3) * sign / 2, frontW = side - 5.1;
    const front = [craft(frontX, -.27, back + .45, frontW, 2.08, 1.04, c.dressed, 'brick', 'dressed'),
      craft(frontX, 1.77, back + .42, frontW + .17, .28, 1.20, c.lip, 'stone', 'dressed'),
      craft(sign * 5.35, -.15, back + .62, .76, 3.8, 1.08, c.trim, 'tile', 'dressed'),
      craft(sign * 5.35, 3.61, back + .62, .87, .30, 1.23, c.glow, 'lamp', 'dressed')];
    art.push(vaultGroup(`front-${sign}`, frontX, back + .42, front));
    addSolid(frontX, -.15, back + .42, frontW, 1.95, 1.04);
  }

  const endStone: CubeArt[] = [];
  for (let x = -side + 1; x <= side; x += 2.8) {
    endStone.push(craft(x, -.2, -back - .54, 2.93, height + .26 + hash(Math.floor(x), 1, 15), 1.26,
      shade(c.dressed, .90 + hash(Math.floor(x), 89, 7) * .19), 'brick'),
      craft(x, .04, -back + .03, 2.8, .32, .6, c.mortar, 'stone', 'dressed'),
      craft(x, 6.94, -back + .03, 2.8, .32, .61, c.trim, 'tile', 'dressed'));
  }
  addSolid(0, -.25, -back - .52, side * 2 + .7, height, 1.26);
  art.push(vaultGroup('back-stone', 0, -back, endStone, 3.3));
  art.push(vaultBackGate(room, -back + .42));

  for (const z of [-8.5, 6.4]) {
    const boxes: CubeArt[] = [];
    const rise = (x: number) => 7.1 + 3.8 * Math.sqrt(Math.max(0, 1 - (x / side) ** 2));
    for (let segment = 0; segment < 18; segment++) {
      const a = side * (segment / 9 - 1), b = side * ((segment + 1) / 9 - 1);
      const x = (a + b) * .5, y = (rise(a) + rise(b)) * .5;
      boxes.push({ ...craft(x, y, z, b - a + .027, .38, .67, segment % 3 ? c.dressed : c.trim, 'stone', 'dressed'),
        riseX: rise(b) - rise(a) });
    }
    const rib = vaultGroup(`rib-${z}-roof`, 0, z, boxes, 9.3);
    art.push({ ...rib, roof: true, cutaway: { width: side * 2, depth: back * 2, bottom: 8.3 } });
  }

  if (room === 'water') for (const side of [-1, 1]) addSolid(side * 13.0, 0, -6.45, 3.90, 1.18, 7.82);

  function blocked(point: Position, radius: number, height: number) {
    if (height > 1 && (Math.abs(point.x) + radius > side + .11 || point.z + radius > back + 3.2
      || point.z - radius < -back - .04)) return true;
    return solids.some((solid) => point.y < solid.y + solid.h && point.y + height > solid.y
      && point.x > solid.x - solid.w * .5 - radius && point.x < solid.x + solid.w * .5 + radius
      && point.z > solid.z - solid.d * .5 - radius && point.z < solid.z + solid.d * .5 + radius);
  }

  return { art, blocked };
}

function vaultBackGate(room: VaultArchitecture, z: number): PropGroup {
  const c = vaultPalettes[room], boxes: CubeArt[] = [], w = room === 'boss' ? 4.2 : 5.3;
  boxes.push(craft(0, .006, z + 1.66, w + 1.1, .098, 3.1, c.trim, 'tile', 'dressed'),
    craft(0, .097, z + 1.85, w - .15, .041, 2.67, c.mortar, 'stone', 'dressed'),
    craft(0, .11, z - .057, w, 3.74, .30, c.mortar, 'brick', 'dressed'));
  for (const sign of [-1, 1]) {
    const x = sign * (w * .5 + .38);
    boxes.push(craft(x, -.02, z, 1.0, 4.37, .73, c.dressed, 'brick', 'dressed'),
      craft(x, .21, z + .21, .57, .33, .55, c.lip, 'stone', 'dressed'),
      craft(x, 1.05, z + .38, .16, 3.06, .13, c.trim, 'tile', 'dressed'),
      craft(x, 3.12, z + .46, .31, .40, .23, c.glow, 'lamp', 'dressed'));
  }
  const yOf = (x: number) => 3.89 + 1.39 * Math.sqrt(Math.max(0, 1 - (x / (w * .5 + .32)) ** 2));
  for (let i = 0, n = 12; i < n; i++) {
    const x = (i + .5 - n * .5) * (w + .63) / n;
    boxes.push({ ...craft(x, yOf(x), z, (w + .68) / n, .42, .76, i % 4 === 0 ? c.lip : c.dressed, 'stone', 'dressed'),
      riseX: yOf(x + w / n * .5) - yOf(x - w / n * .5) });
  }
  for (let x = -w * .43; x <= w * .43; x += w * .184) {
    boxes.push(craft(x, .18, z + .18, .13, 3.74, .12, c.trim, 'tile'),
      craft(x, 2.27, z + .25, .24, .24, .08, c.glow, 'lamp', 'dressed'));
  }
  boxes.push(craft(0, 5.08, z + .41, .79, .63, .33, c.trim, 'tile', 'dressed'),
    craft(0, 5.28, z + .6, .32, .29, .15, c.glow, 'lamp', 'dressed'));
  return vaultGroup('rear-door', 0, z, boxes, 2.5);
}
