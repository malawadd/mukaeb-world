import { Graphics } from 'pixi.js';

export const ART_WIDTH = 1440;
export const ART_HEIGHT = 900;
type Stone = { face: number; side: number; top: number; edge: number };

const cliff: Stone = { face: 0x665345, side: 0x463f36, top: 0x927052, edge: 0x9b7c58 };
const sand: Stone = { face: 0xa47150, side: 0x674e3c, top: 0xc49065, edge: 0xd19f72 };
const dark: Stone = { face: 0x6a5141, side: 0x493e36, top: 0x9f7556, edge: 0xa9845f };
const trim: Stone = { face: 0xc48c5c, side: 0x896141, top: 0xe4a975, edge: 0xeabe8a };

function seeded(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}

function colorBetween(from: number, to: number, t: number) {
  const channel = (shift: number) => Math.round(((from >> shift) & 255) * (1 - t) + ((to >> shift) & 255) * t);
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

function sky(g: Graphics, random: () => number) {
  for (let y = 0; y < 515; y += 5) {
    const color = y <= 305 ? colorBetween(0x112528, 0x4a5145, y / 305) : colorBetween(0x4a5145, 0x9a654d, (y - 305) / 210);
    g.rect(0, y, ART_WIDTH, 5).fill(color);
  }
  for (let i = 0; i < 165; i++) {
    const x = random() * ART_WIDTH;
    const y = 10 + random() * 355;
    g.rect(x, y, random() > .96 ? 2 : .8, .8).fill({ color: 0xffdca7, alpha: .12 + random() * .43 });
  }
  for (let r = 290; r > 74; r -= 8) {
    g.circle(1050, 331, r).fill({ color: r > 160 ? 0xf19a65 : 0xffb879, alpha: .016 });
  }
  g.poly([1050, 241, 1144, 287, 1144, 368, 1050, 414, 956, 368, 956, 287]).fill(0xc88657);
  g.poly([1050, 241, 1144, 287, 1050, 335, 956, 287]).fill(0xffd099);
  g.poly([956, 287, 1050, 335, 1050, 414, 956, 368]).fill(0xe8a773);
  g.poly([1050, 335, 1144, 287, 1144, 368, 1050, 414]).fill(0xbd7d56);
  g.moveTo(956, 287).lineTo(1050, 333).lineTo(1144, 287).stroke({ color: 0xffe0ac, alpha: .61, width: 1 });
  for (let i = 0; i < 28; i++) {
    const x = 495 + random() * 945;
    const y = 315 + random() * 190;
    g.rect(x, y, 40 + random() * 160, .5 + random() * 2).fill({ color: 0xf3ab78, alpha: .05 + random() * .14 });
  }
}

function ridge(g: Graphics, random: () => number, y: number, backdrop: number, shade: number, size: number) {
  g.rect(0, y, ART_WIDTH, ART_HEIGHT - y).fill(backdrop);
  let x = -30;
  while (x < ART_WIDTH + 50) {
    const width = 30 + random() * size * 1.4;
    const height = 5 + random() * size;
    const at = y - height;
    g.rect(x, at, width, height + 4).fill(backdrop);
    g.rect(x + width * .7, at + 3, width * .3, height).fill({ color: shade, alpha: .47 });
    if (width > 65) g.rect(x + width * .15, at - 7, width * .55, 8).fill(backdrop);
    x += width;
  }
}

function block(g: Graphics, x: number, y: number, w: number, h: number, d: number, colors: Stone) {
  const dx = d * .73;
  const dy = d * -.38;
  const top = y - h;
  g.poly([x, top, x + w, top, x + w + dx, top + dy, x + dx, top + dy]).fill(colors.top);
  g.poly([x + w, top, x + w + dx, top + dy, x + w + dx, y + dy, x + w, y]).fill(colors.side);
  g.rect(x, top, w, h).fill(colors.face);
  g.rect(x, top, w, Math.min(2, h / 3)).fill({ color: colors.edge, alpha: .7 });
  g.moveTo(x + w, top).lineTo(x + w + dx, top + dy).stroke({ color: colors.edge, alpha: .4, width: 1 });
}

function masonry(g: Graphics, x: number, y: number, width: number, courses: number, tones: Stone[]) {
  const random = seeded(Math.round(x + y));
  let top = y;
  for (let row = 0; row < courses; row++) {
    const rise = 21 + random() * 10;
    let placed = 0;
    while (placed < width) {
      const segment = Math.min(28 + random() * 41, width - placed);
      block(g, x + placed, top, Math.max(1, segment - 1.2), rise, placed + segment === width ? 65 : 10, tones[Math.floor(random() * tones.length)]);
      placed += segment;
    }
    top -= rise;
  }
}

function temple(g: Graphics) {
  const x = 880;
  const y = 677;
  block(g, x - 125, y + 83, 495, 23, 280, dark);
  block(g, x - 83, y + 44, 430, 25, 228, sand);
  block(g, x - 48, y + 14, 391, 24, 201, trim);

  g.poly([x + 62, y - 12, x + 241, y - 12, x + 241, y - 226, x + 62, y - 226]).fill(0x272e2a);
  g.rect(x + 72, y - 193, 155, 179).fill(0x1b3933);
  g.rect(x + 81, y - 175, 136, 160).fill(0x2e5550);
  g.rect(x + 95, y - 147, 114, 129).fill(0x38706a);
  g.rect(x + 110, y - 115, 85, 97).fill(0x4a7b6d);
  g.rect(x + 124, y - 103, 54, 83).fill(0x78a290);
  g.poly([x + 121, y - 20, x + 178, y - 20, x + 241, y - 12, x + 63, y - 12]).fill(0x557f6a);
  for (let step = 0; step < 5; step++) {
    const reach = step * 8;
    g.rect(x + 123 - reach, y - 18 + step * 3, 57 + reach * 2, 2).fill({ color: 0xb7d7ad, alpha: .42 - step * .05 });
  }

  masonry(g, x + 238, y - 15, 107, 8, [sand, dark, trim, sand]);
  masonry(g, x - 16, y - 15, 92, 8, [sand, dark, trim, sand]);
  block(g, x - 38, y - 219, 403, 37, 132, dark);
  block(g, x - 20, y - 252, 374, 35, 101, sand);
  block(g, x + 4, y - 284, 324, 20, 90, trim);
  block(g, x + 70, y - 304, 224, 18, 84, sand);
  block(g, x + 114, y - 322, 142, 26, 66, trim);
  block(g, x + 128, y - 217, 51, 26, 15, trim);
  g.rect(x + 145, y - 239, 17, 17).fill(0x25574e);
  g.rect(x + 149, y - 235, 9, 9).fill(0x9fd1a8);
  for (const column of [x + 32, x + 255]) {
    block(g, column - 12, y - 14, 54, 17, 26, dark);
    block(g, column - 5, y - 30, 42, 125, 21, sand);
    block(g, column - 10, y - 153, 53, 14, 22, trim);
    g.rect(column + 9, y - 145, 5, 39).fill(0x467c6b);
    g.rect(column + 7, y - 134, 9, 8).fill(0x9cbb9a);
  }
}

export function paintLandscape() {
  const g = new Graphics();
  const random = seeded(1745);
  sky(g, random);
  ridge(g, random, 544, 0x7d6351, 0x8f6a53, 73);
  ridge(g, random, 569, 0x69594a, 0x544b3e, 84);
  ridge(g, random, 640, 0x554b3c, 0x483e35, 111);
  g.poly([0, 661, 349, 578, 611, 590, 767, 561, 1440, 564, 1440, 900, 0, 900]).fill(0x95684d);
  g.poly([0, 708, 523, 663, 693, 687, 954, 683, 1300, 623, 1440, 628, 1440, 900, 0, 900]).fill(0x805c47);

  for (let i = 0; i < 540; i++) {
    const x = random() * ART_WIDTH;
    const y = 637 + random() * 266;
    g.rect(x, y, 1 + random() * 19, .8 + random()).fill({ color: random() > .45 ? 0xe7ad7f : 0x342d28, alpha: .06 + random() * .14 });
  }
  masonry(g, 1265, 657, 175, 4, [sand, dark, cliff]);
  masonry(g, 668, 676, 152, 2, [sand, dark, cliff]);
  temple(g);
  block(g, 720, 769, 48, 45, 28, dark);
  block(g, 753, 796, 35, 30, 30, cliff);
  block(g, 779, 773, 40, 22, 33, sand);
  block(g, 1295, 795, 57, 55, 53, dark);
  block(g, 1315, 756, 37, 32, 32, cliff);
  block(g, 1340, 839, 108, 64, 45, cliff);
  block(g, 1152, 865, 102, 27, 44, dark);
  block(g, 690, 871, 59, 24, 52, cliff);
  for (let i = 0; i < 26; i++) {
    const x = 535 + random() * 905;
    const y = 741 + random() * 154;
    block(g, x, y, 4 + random() * 17, 3 + random() * 7, 4 + random() * 12, random() > .6 ? sand : dark);
  }
  return g;
}

export function paintDust() {
  const g = new Graphics();
  const random = seeded(3525);
  for (let i = 0; i < 48; i++) {
    g.rect(310 + random() * 1095, 275 + random() * 560, 1 + random() * 2.1, .75 + random()).fill({ color: 0xffd197, alpha: .16 + random() * .38 });
  }
  return g;
}
