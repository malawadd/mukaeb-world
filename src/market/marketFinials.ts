import { hash, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { craft, pottery } from '../free-roam/renderers/storybookKit';
import type { MarketBuilding } from './marketLayout';

const midnight = 0x213658, peacock = 0x0e7583;
const brass = 0xeb9d38, core = 0xffe391;

export function cupola(x: number, y: number, z: number, width: number): CubeArt[] {
  const parts = [craft(x, y, z, width + .12, .15, width + .12, brass, 'tile', 'dressed')];
  const steps = [1, .98, .92, .82, .67, .47, .26];
  const height = width * .072;
  for (let i = 0; i < steps.length; i++) {
    const edge = width * steps[i], level = y + .14 + height * i;
    const glaze = shade(peacock, .90 + i * .058);
    parts.push(craft(x, level, z, edge, height + .023, edge, glaze, 'tile', 'dressed'),
      craft(x, level + .007, z, edge * .93, height + .025, edge * .93, glaze, 'tile', 'dressed', Math.PI / 4));
    for (const side of [-1, 1]) {
      parts.push(craft(x + side * edge * .324, level, z + edge * .50, .093, height + .054, .14, brass, 'tile'));
    }
  }
  const tip = y + .15 + height * steps.length;
  parts.push(craft(x, tip, z, width * .28, .135, width * .28, brass, 'tile', 'dressed'),
    craft(x, tip + .1, z, .092, .76, .092, brass, 'tile'),
    craft(x, tip + .25, z, .32, .30, .32, core, 'lamp', 'outcrop', Math.PI / 4));
  return parts;
}

export function roofGarden({ x, z, w, d, h, trim, tower }: MarketBuilding) {
  const seed = hash(Math.round(x), Math.round(z), 981);
  const offset = x - w * .26;
  const f = z + d * .5, roof = h + .21;
  const parts: CubeArt[] = [
    craft(x, h - .45, z, w + .26, .075, d + .26, brass, 'tile', 'dressed'),
    craft(x, h + .46, f - .19, w - .12, .089, .32, shade(trim, .84), 'tile', 'dressed'),
  ];
  if (!tower && seed > .57) parts.push(...cupola(x + w * .13, roof, z - .36, Math.min(2.4, w * .59)));
  else if (!tower) {
    for (const side of [-1, 1]) {
      const left = x + side * w * .32;
      parts.push(craft(left, roof, z + .12, .10, .84, .10, midnight, 'timber'),
        { ...craft(left - side * w * .16, roof + .66, z + .15, w * .33, .072, d * .56,
          shade(trim, side > 0 ? .94 : 1.05), 'cloth'), riseX: .37 * side, riseZ: -.26 });
    }
  }
  parts.push(...pottery(offset, roof, f - .6, .67, seed > .45 ? peacock : 0xbf5c32));
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3 + seed;
    parts.push({ ...craft(offset + Math.sin(angle) * .25, roof + .67, f - .6 + Math.cos(angle) * .25,
      .19, .10, .68, i % 2 ? 0x458054 : 0x94aa55, 'cloth', 'outcrop', angle), riseZ: .24 + .17 * (i % 2) });
  }
  for (let i = 0; i < 5; i++) {
    parts.push(craft(offset + (i - 2) * .22, h + .24, f + .055, .24, .35, .27,
      i % 2 ? 0x348466 : 0x71974d, 'cloth', 'dressed'));
    const drop = .34 + hash(i, Math.round(x), 381) * .94;
    parts.push(craft(offset + (i - 2) * .22, h + .30 - drop, f + .15, .17, drop, .16,
      i % 2 ? 0x356959 : 0x649653, 'cloth', 'outcrop'));
  }
  return parts;
}
