import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { GroundShade } from '../renderers/surfaceArt';
import { vaultGroup, vaultPalettes, type VaultRoom } from './vaultStone';

type Chamber = VaultRoom | 'kiln';

function hangingVault(room: Chamber): PropGroup {
  const half = room === 'boss' ? 13.75 : room === 'kiln' ? 15.6 : 16.6;
  const near = room === 'boss' ? 13.85 : 15.6, rear = room === 'boss' ? -13.65 : -15.7;
  const theme = vaultPalettes[room], ceiling = room === 'animal' ? 0x5c5276 : room === 'water' ? 0x6d777a : theme.dressed;
  const vault = (x: number) => 8.3 + 4.52 * Math.sqrt(Math.max(0, 1 - (x / half) ** 2));
  const boxes: CubeArt[] = [];
  const piece = 2 * half / 18;
  for (let i = 0; i < 18; i++) {
    const x = -half + (i + .5) * piece, a = vault(x - piece * .5), b = vault(x + piece * .5);
    for (let n = 0; n < 5; n++) {
      const z = rear + (near - rear) * (n + .5) / 5;
      const d = (near - rear) / 5, color = shade(ceiling, .87 + hash(i, n, 94) * .24);
      const edge = n === 0 || n === 4;
      if (room !== 'animal' && i >= 8 && i <= 9 && n === 2) continue;
      boxes.push({ ...craft(x, (a + b) / 2, z, piece + .062, .30 + (edge ? .12 : 0), d + .032,
        color, room === 'animal' ? 'stone' : 'brick'), riseX: b - a });
    }
    for (const z of [near - .42, rear + .91]) {
      boxes.push({ ...craft(x, (a + b) / 2 - .38, z, piece + .046, .51, 1.10,
        i % 4 ? theme.dressed : theme.lip, 'stone', 'dressed'), riseX: b - a });
    }
  }
  return { ...vaultGroup('vault-roof-membrane', 0, 0, boxes, 10.7), roof: true,
    cutaway: { width: half * 2 + 4, depth: 2 * near + 10, bottom: 8.0 } };
}

function chamberPosts(room: Chamber) {
  const half = room === 'boss' ? 13 : room === 'kiln' ? 15 : 16;
  const c = vaultPalettes[room], colors = room === 'water' ? [0xa98661, 0xb89773, 0xd6ab7e] : [c.mortar,c.dressed,c.lip];
  const art: PropGroup[] = [];
  for (const side of [-1, 1]) for (const z of [-8.65, 6.42]) {
    const x = side * (half - .68), boxes: CubeArt[] = [];
    const p = (w: number, y: number, h: number, tint: number, s = 1.13) => craft(x, y, z, w, h, s, tint, 'stone', 'dressed');
    boxes.push(p(1.85, .01, .35, colors[0], 1.74), p(1.62, .36, .52, colors[1], 1.53),
      p(1.39, .84, 5.63, colors[0], 1.19), p(1.69, 6.47, .43, colors[2], 1.48),
      p(1.85, 6.84, .37, colors[1], 1.73), p(1.59, 7.2, .72, colors[2], 1.47));
    for (let n = 0; n < 5; n++) {
      const y = 1.02 + n * 1.06, w = 1.44 - (n === 4 ? .09 : 0);
      boxes.push(p(w, y, .93, shade(colors[1], .91 + hash(z, n, 32) * .17)),
        craft(x - side * .72, y + .12, z, .105, .70, .27, n === 2 ? c.glow : c.trim, n === 2 ? 'lamp' : 'tile', 'dressed'));
    }
    art.push(vaultGroup(`bay-pier-${side}-${z}`, x, z, boxes, 3.6));
  }
  return art;
}

function reedCoves() {
  const groups: PropGroup[] = [];
  for (let i = 0; i < 4; i++) {
    const side = i % 2 === 0 ? -1 : 1, x = side * 13.25, z = i < 2 ? 2.45 : -5.3;
    const violet = 0x8a6ca6, rocky = 0x61526b, light = 0xab88ad, pieces: CubeArt[] = [];
    // The shelves embrace the paths without adding a visual obstacle across either refuge lane.
    for (let n = 0; n < 5; n++) {
      const lift = n * .78, taper = 1 - n * .12, jitter = (hash(i, n, 36) - .5) * .36;
      pieces.push({ ...craft(x + side * n * .26, lift, z + jitter, 4.27 * taper, 1.04, 3.86 * taper,
        shade(n % 2 ? violet : rocky, .91 + hash(i, n, 61) * .18), 'stone', 'outcrop', side * (n % 3) * .18), riseZ: jitter });
    }
    for (let n = 0; n < 4; n++) {
      const u = x - side * (1.03 + n * .19), v = z + .57 + (n - 1.5) * .52;
      for (let leaf = 0; leaf < 3; leaf++) {
        const angle = leaf * 1.87 + n * .88, h = .43 + hash(n + i * 2, leaf, 193) * .62;
        pieces.push({ ...craft(u + Math.sin(angle) * .091, .31, v + Math.cos(angle) * .16, .12, h, .095,
          leaf % 2 ? 0x81a19f : 0xb8b7a0, 'tile', 'outcrop', angle), riseZ: .11 });
        if (leaf === 1) pieces.push(craft(u, h + .30, v, .14, .21, .13, light, 'lamp', 'outcrop', angle));
      }
    }
    groups.push(vaultGroup(`grotto-fins-${i}`, x, z, pieces, 1.3));
  }
  return groups;
}

function bronzeManifold() {
  const groups: PropGroup[] = [];
  const inner = 0x36545f, mount = 0x6b625a, rust = 0x9e6b4d, brass = 0xd2a27a, lit = 0x80cfbd;
  for (const side of [-1, 1]) {
    const x = side * 6.70, z = -13.40;
    const boxes: CubeArt[] = [craft(x, .04, z, 7.09, .31, 2.70, mount, 'stone', 'dressed'),
      craft(x, .29, z, 6.39, .43, 2.03, inner, 'tile', 'dressed'),
      craft(x, 4.31, z + .47, 9.40, .65, .75, rust, 'tile', 'outcrop'),
      craft(x, 4.53, z + 1.0, 9.47, .21, .24, brass, 'tile', 'dressed')];
    for (let n = 0; n < 3; n++) {
      const dx = x + (n - 1) * 2.2;
      boxes.push(craft(dx, .63, z, 1.51, 3.74, 1.62, rust, 'tile', 'outcrop'),
        craft(dx, 4.0, z, 1.64, .48, 1.72, brass, 'tile', 'dressed'),
        craft(dx, 2.04, z + .85, .64, 1.36, .21, inner, 'stone', 'dressed'),
        craft(dx, 2.17, z + 1., .263, 1.08, .117, n % 2 ? 0xb9d3cf : lit, 'lamp', 'dressed'));
      for (const h of [1.0, 3.60]) boxes.push(craft(dx, h, z, 1.68, .16, 1.76, mount, 'stone', 'dressed'));
    }
    groups.push(vaultGroup(`cast-iron-tank-battery-${side}`, x, z, boxes, 2));
  }
  return groups;
}

function ironButtresses() {
  const groups: PropGroup[] = [];
  for (const side of [-1, 1]) {
    const x = side * 9.11, z = -11.30, dark = 0x57443f, copper = 0xbc7d52, gilt = 0xdfac70, teal = 0x66d2c8;
    const boxes = [craft(x, .0, z, 3.51, .58, 2.33, dark, 'stone', 'dressed'),
      craft(x, .57, z, 2.70, 4.98, 1.93, 0x75605c, 'stone', 'outcrop'),
      craft(x, 4.89, z, 3.15, .34, 2.09, copper, 'tile', 'dressed'),
      craft(x, 5.29, z, 2.91, .82, 1.91, dark, 'stone', 'outcrop'),
      craft(x, 5.89, z, 2.13, .31, 1.26, gilt, 'tile', 'dressed'),
      craft(x, 1.41, z + 1.15, .23, 3.38, .10, teal, 'lamp', 'dressed')];
    for (let i = 0; i < 5; i++) {
      const off = (i - 2) * .27, rise = (2 - Math.abs(i - 2)) * .20;
      boxes.push(craft(x + off, 2.7 + rise, z + 1., .23, 1.06, .17, copper, 'tile', 'outcrop'));
    }
    groups.push(vaultGroup(`guardian-rear-relief-${side}`, x, z, boxes, 3.15));
  }
  return groups;
}

export function vaultDressing(room: Chamber): { art: PropGroup[]; shades: GroundShade[] } {
  const unique = room === 'water' ? bronzeManifold() : room === 'animal' ? reedCoves() : room === 'boss' ? ironButtresses() : [];
  const shades = [-1, 1].flatMap(side => ([-9, 7]).map(z => ({
    x: side * (room === 'boss' ? 11.2 : 14.1), z, rx: 3.18, rz: 7.25, opacity: .24, tint: 0x302c40,
  })));
  return { art: [hangingVault(room), ...chamberPosts(room), ...unique], shades };
}
