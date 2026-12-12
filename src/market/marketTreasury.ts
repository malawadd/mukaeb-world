import { type CubeArt, shade } from '../free-roam/renderers/cubeArt';
import { craft } from '../free-roam/renderers/storybookKit';
import { bankHall } from './marketLayout';
import { cupola } from './marketFinials';

const salt = 0xffdfa5, ochre = 0xc57645, honey = 0xf4ad3d, cream = 0xffedbd;
const ink = 0x183657, glazed = 0x0d6571, green = 0x159a91, ember = 0xffc04a;
const { w, d, h, z } = bankHall;
const front = z + d / 2;

// The bank faces down the avenue. Positive relief is toward the street.
const relief = (x: number, y: number, offset: number, width: number, height: number, depth: number,
  color: number, finish: CubeArt['finish'] = 'stone') =>
  craft(x, y, front + offset, width, height, depth, color, finish, 'dressed');

function portal() {
  const pieces = [
    relief(0, .04, .12, 5.28, 7.65, .43, ink, 'tile'),
    relief(0, .28, .32, 4.88, 6.92, .14, glazed, 'tile'),
    relief(0, .28, .45, 3.56, 3.21, .19, 0x271e35, 'timber'),
    relief(0, .33, .56, 2.93, 2.9, .13, 0x633346, 'timber'),
    relief(0, .35, .65, .078, 2.8, .07, honey, 'tile'),
  ];
  // A pointed vault, with stepped alternating stone over the timber leaves.
  for (let i = 0; i < 9; i++) {
    const width = 3.58 - Math.pow(i / 9, 1.55) * 3.3;
    const y = 3.34 + .204 * i;
    pieces.push(relief(0, y, .48, width, .214, .21, ink, 'tile'));
    for (const side of [-1, 1]) {
      pieces.push(relief(side * (width / 2 + .125), y, .58, .59, .229, .33, i % 2 ? cream : ochre));
    }
  }
  for (const side of [-1, 1]) {
    pieces.push(relief(side * 1.97, .33, .59, .55, 3.04, .46, salt),
      relief(side * 1.97, 3.02, .60, .73, .28, .64, honey, 'tile'),
      relief(side * 2.53, .21, .46, .12, 7.32, .19, honey, 'tile'));
    for (let i = 0; i < 5; i++) {
      pieces.push(relief(side * .78, .68 + i * .52, .646, 1.17, .069, .044, ochre, 'timber'));
    }
  }
  // Double-sided coin on the Exchange seal. The two halves echo the WIND and GLASS purse.
  for (let i = -6; i <= 6; i++) {
    const edge = Math.sqrt(1 - (i / 6.55) ** 2);
    const inner = Math.sqrt(Math.max(0, 1 - (i / 5.65) ** 2));
    const y = 6.065 + i * .146;
    pieces.push(relief(0, y, .54, edge * 2.02, .151, .28, honey, 'tile'));
    if (inner > 0) {
      pieces.push(relief(0, y, .70, inner * 1.66, .149, .13, ink, 'tile'));
      const width = (.65 - Math.abs(i) * .115);
      pieces.push(relief(-width / 2, y, .80, width, .15, .11, ember, 'lamp'),
        relief(width / 2, y, .80, width, .15, .11, 0x66f2d4, 'tile'));
    }
  }
  return pieces;
}

function sideWing(side: number) {
  const x = side * 4.11;
  const parts = [
    relief(x, .07, .115, 2.86, h - .11, .42, 0xd58c59, 'brick'),
    relief(x, .58, .37, 2.22, 5.56, .14, glazed, 'tile'),
    relief(x, .71, .47, 1.86, 5.25, .12, ink, 'tile'),
    relief(x, 5.96, .54, 2.46, .19, .36, honey, 'tile'),
  ];
  for (const dx of [-1.2, 1.2]) {
    const px = x + dx;
    parts.push(relief(px, .16, .45, .84, .75, .79, ochre),
      relief(px, .75, .52, .69, .25, .67, honey, 'tile'),
      relief(px, .99, .49, .51, 5.49, .66, salt),
      relief(px, 6.36, .48, .7, .24, .77, glazed, 'tile'),
      relief(px, 6.6, .45, .92, .36, .93, cream),
      relief(px, 7, .47, .64, .22, .83, honey, 'tile'));
  }
  for (const dx of [-.5, 0, .5]) {
    const top = dx ? 4.61 : 5.18;
    parts.push(relief(x + dx, 1.08, .584, .32, top - 1.08, .179, green, 'tile'),
      relief(x + dx, top - 1.34, .688, .195, 1.23, .081, 0xff9b3c, 'lamp'),
      relief(x + dx, top, .624, .19, .27, .09, honey, 'tile'));
  }
  for (const y of [1.18, 2.72]) {
    parts.push(relief(x, y, .73, 1.76, .14, .22, honey, 'tile'));
  }
  return parts;
}

function lanternTower(x: number) {
  const y = h + .41;
  const parts = [
    relief(x, y, -.79, 2.18, .57, 2.51, glazed, 'tile'),
    relief(x, y + .57, -.8, 1.93, 1.68, 2.13, ink, 'tile'),
    relief(x, y + 2.25, -.8, 2.29, .28, 2.48, salt),
    ...cupola(x, y + 2.49, front - .80, 1.8),
  ];
  for (const dx of [-.7, -.35, 0, .35, .70]) {
    parts.push(relief(x + dx, y + .69, .32, .18, 1.41, .19, dx === 0 ? ember : honey, dx ? 'tile' : 'lamp'));
  }
  return parts;
}

function drum() {
  const parts = [craft(0, h + .12, z + .45, 6.31, 1.33, 5.98, ink, 'tile', 'dressed'),
    ...cupola(0, h + 1.43, z + .45, 6.29)];
  for (let i = -6; i <= 6; i++) {
    parts.push(craft(i * .47, h + .55, z + 3.46, .26, .67, .16, i % 2 ? green : ember, i % 2 ? 'tile' : 'lamp', 'dressed'));
  }
  return parts;
}

export function exchangeHall(): CubeArt[] {
  const steps = [0, 1, 2].map(i => relief(0, i * .115, .63 - i * .17, w + .24 - i * .18, .125, 1.62 - i * .32, shade(salt, .85 + i * .07)));
  return [
    craft(0, 0, z, w, h, d, bankHall.color, 'brick', 'dressed'), ...steps,
    ...sideWing(-1), ...sideWing(1), ...portal(),
    craft(0, h - .43, z, w + .29, .68, d + .34, ink, 'tile', 'dressed'),
    relief(0, h - .37, .52, 11.63, .46, .74, glazed, 'tile'),
    relief(0, h + .09, .47, 11.94, .17, .99, honey, 'tile'),
    craft(0, h + .23, z, w + .28, .20, d + .63, salt, 'stone', 'dressed'),
    ...drum(), ...lanternTower(-4.38), ...lanternTower(4.38),
  ];
}
