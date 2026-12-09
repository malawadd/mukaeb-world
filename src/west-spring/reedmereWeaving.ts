import { hash, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { pottery } from '../free-roam/renderers/storybookKit';
import { joinArchitecture, tiledFloor } from './stonework/domestic';
import { piece, solid, type Architecture, type GroundHeight, type MasonrySolid } from './stonework/masonry';

const oak = 0x8c5e3e, dark = 0x574333, honey = 0xc49561, linen = 0xf0d599;
const indigo = 0x515079, aubergine = 0x835783, clayRed = 0xb45f48, saffron = 0xe1a33b, jade = 0x428479;

function textile(x: number, y: number, z: number, w: number, h: number, base: number, accent: number): CubeArt[] {
  const boxes = [piece(x, y, z, w, h, .094, base, 'cloth'),
    piece(x, y + h * .087, z + .055, w, h * .081, .027, accent, 'cloth'),
    piece(x, y + h * .765, z + .055, w, h * .105, .027, accent, 'cloth')];
  for (const side of [-1, 1]) {
    const px = x + side * w * .408;
    boxes.push(piece(px, y + .04, z + .054, w * .053, h - .08, .027, accent, 'cloth'),
      piece(px - side * w * .075, y + .035, z + .056, w * .016, h - .065, .027, linen, 'cloth'));
  }
  for (let row = -3; row <= 3; row++) {
    const half = 3 - Math.abs(row), py = y + h * (.47 + row * .060);
    for (const side of (half === 0 ? [0] : [-1, 1])) {
      boxes.push(piece(x + side * half * w * .068, py, z + .068, w * .069, h * .060, .034, accent, 'cloth'));
    }
  }
  for (let i = 0; i < 11; i++) {
    boxes.push(piece(x + w * ((i + .5) / 11 - .5), y - .083, z + .018, w * .046, .088 + (i % 3) * .022, .044, linen, 'cloth'));
  }
  return boxes;
}

function reeds(x: number, y: number, z: number, length: number, fresh = false): CubeArt[] {
  const color = fresh ? 0x929950 : 0xd3b477, boxes: CubeArt[] = [];
  for (let i = 0; i < 8; i++) {
    const px = x + (hash(i, 129) - .5) * .28, pz = z + (i % 4 - 1.5) * .11;
    const riseX = fresh ? (i % 3 - 1) * .17 : (i % 3 - 1) * .035;
    boxes.push({ ...piece(px, y + (i > 3 ? .112 : .058), pz, length + (hash(i, 98) - .5) * .27,
      .073, .071, shade(color, .86 + .23 * hash(i, 55)), 'timber', 'dressed'), riseX });
  }
  for (const offset of [-.31, .27]) {
    boxes.push(piece(x + length * offset, y + .092, z, .072, .133, .52, fresh ? 0x79764d : 0xb07855, 'cloth'));
  }
  return boxes;
}

function bench(id: string, x: number, z: number, ground: GroundHeight, stock: 'grade' | 'bend' | 'offcut'): Architecture {
  const y = ground(x, z), w = stock === 'grade' ? 4.08 : 3.16;
  const top = piece(x, y + 1.08, z, w, .16, 1.24, oak, 'timber', 'dressed');
  const boxes = [top, piece(x, y + .38, z, w - .18, .10, 1.09, dark, 'timber')];
  for (const dx of [-.45, .45]) for (const dz of [-.52, .52]) {
    boxes.push(piece(x + dx * w, y + .004, z + dz, .18, 1.11, .19, oak, 'timber'));
  }
  if (stock === 'grade') {
    boxes.push(...reeds(x - .99, y + 1.24, z - .13, 1.53), ...reeds(x + 1.0, y + 1.24, z + .15, 1.58, true),
      ...pottery(x + .24, y + 1.24, z - .38, .48, jade));
  }
  if (stock === 'bend') {
    for (const side of [-1, 1]) {
      boxes.push(piece(x + side * 1.18, y + 1.23, z + .05, .24, 1.66, .26, honey, 'timber', 'dressed'));
      boxes.push(...reeds(x + side * .38, y + 1.34, z - .32, .69, side > 0));
    }
    const bound = piece(x, y + 2.18, z + .06, 2.37, .065, .073, 0xe4bf7e, 'cloth');
    boxes.push({ ...bound, riseX: .16 }, { ...piece(x, y + 2.32, z + .12, 2.37, .066, .071, 0x9e9e57, 'timber'), riseX: -.14 });
  }
  if (stock === 'offcut') {
    boxes.push(...reeds(x + .51, y + 1.25, z + .19, 1.53),
      piece(x - .81, y + 1.24, z - .06, 1.12, .31, .83, 0xad7c51, 'timber', 'dressed'),
      piece(x - .81, y + 1.515, z - .06, .97, .026, .67, dark, 'timber'),
      ...reeds(x - .81, y + 1.51, z - .06, .86));
  }
  return { art: [{ id: `spring-reedmere-${id}`, x, y, z, boxes }],
    solids: [solid(`reedmere-${id}`, piece(x, y, z, w, 1.27, 1.23, oak, 'timber'))] };
}

function loom(id: string, x: number, z: number, ground: GroundHeight, base: number): Architecture {
  const y = ground(x, z), w = 2.67, h = 2.85;
  const body: CubeArt[] = [piece(x, y + h - .15, z, w + .36, .22, .22, oak, 'timber', 'dressed'),
    piece(x, y + .73, z + .17, w + .14, .21, .23, honey, 'timber', 'dressed'),
    piece(x, y + 1.56, z + .06, w, .16, .20, dark, 'timber'),
    piece(x, y + .52, z + .63, 1.16, .14, .65, honey, 'timber', 'dressed')];
  for (const side of [-1, 1]) {
    const px = x + side * w / 2;
    body.push(piece(px, y, z, .22, h + .03, .24, oak, 'timber'),
      piece(px, y + .08, z, .29, .18, 1.01, dark, 'timber', 'dressed'),
      { ...piece(px, y + .27, z -.30, .17, .18, .85, honey, 'timber'), riseZ: .70 });
  }
  body.push(...textile(x, y + .93, z + .195, w - .34, .76, base, saffron));
  for (let i = 0; i < 18; i++) {
    body.push(piece(x + (i - 8.5) * .128, y + 1.63, z + .086, .044, 1.09, .054, i % 4 ? linen : saffron, 'cloth'));
  }
  return { art: [{ id: `spring-reedmere-${id}`, x, y, z, boxes: body }],
    solids: [solid(`reedmere-${id}`, piece(x, y, z, w + .32, h, .77, oak, 'timber'))] };
}

function rack(id: string, x: number, z: number, ground: GroundHeight, colors: readonly number[]): Architecture {
  const y = ground(x, z), span = 6.0, h = 3.8;
  const braces: CubeArt[] = [piece(x, y + h - .18, z, span + .36, .18, .265, oak, 'timber', 'dressed'),
    piece(x, y + h - .45, z - .024, span, .09, .12, honey, 'timber')];
  const solids: MasonrySolid[] = [];
  for (const side of [-1, 1]) {
    const px = x + side * span / 2;
    const post = piece(px, y, z, .25, h, .28, oak, 'timber', 'dressed');
    braces.push(post, piece(px, y + h - .36, z, .31, .104, .32, linen, 'cloth'),
      piece(px, y + h - .53, z, .31, .098, .32, saffron, 'cloth'),
      piece(px, y + .084, z, .39, .17, .96, dark, 'timber', 'dressed'));
    solids.push(solid(`reedmere-${id}-${side}`, post));
  }
  for (const [i, color] of colors.entries()) {
    const px = x + (i - (colors.length - 1) / 2) * 1.66, height = 1.64 + (i % 2) * .38;
    braces.push(...textile(px, y + h - .37 - height, z + i % 2 * .15, 1.37, height, color, i % 2 ? linen : saffron),
      piece(px, y + h - .44, z, 1.42, .115, .24, honey, 'timber', 'dressed'));
  }
  return { art: [{ id: `spring-reedmere-${id}`, x, y, z, boxes: braces }], solids };
}

export function reedRoof(id: string, x: number, z: number, w: number, d: number, ground: GroundHeight, tone: number): Architecture {
  const y = Math.max(ground(x, z), ...[-1, 1].flatMap(i => [-1, 1].map(j => ground(x + i * w / 2, z + j * d / 2))));
  const top = y + 3.92, posts: CubeArt[] = [], solids: MasonrySolid[] = [];
  const roof: CubeArt[] = [piece(x, top - .10, z - d * .48, w + .38, .22, .21, oak, 'timber'),
    piece(x, top - .24, z + d * .48, w + .38, .22, .24, oak, 'timber')];
  for (const side of [-1, 1]) {
    const px = x + side * w * .472;
    roof.push({ ...piece(px, top - .14, z, .19, .22, d + .30, oak, 'timber'), riseZ: -.16 });
    for (const end of [-1, 1]) {
      const pz = z + end * d * .475, above = ground(px, pz) - .055;
      const post = piece(px, above, pz, .25, top - above + .09, .27, dark, 'timber', 'dressed');
      posts.push(post, piece(px, above, pz, .55, .32, .54, honey, 'stone', 'dressed'),
        piece(px, top - .37, pz, .32, .115, .32, linen, 'cloth'));
      solids.push(solid(`reedmere-${id}-${side}-${end}`, post));
    }
  }
  const stripes = Math.ceil(w / .54);
  for (let i = 0; i < stripes; i++) {
    const px = x + w * ((i + .5) / stripes - .5), color = i % 5 < 2 ? tone : linen;
    roof.push({ ...piece(px, top - .082, z - d * .25, w / stripes + .009, .066, d * .505,
      shade(color, .94 + hash(i, 50) * .10), 'cloth'), riseZ: -.27 },
    { ...piece(px, top - .158, z + d * .25, w / stripes + .009, .065, d * .505, color, 'cloth'), riseZ: .116 },
    piece(px, top - .41, z + d * .49, w / stripes - .013, .19 + hash(i, 86) * .09, .041, color, 'cloth'));
  }
  solids.push(solid(`reedmere-${id}-roof`, piece(x, top - .24, z, w, .35, d, linen, 'cloth'), 'roof'));
  return { art: [{ id: `spring-reedmere-${id}-pavilion`, x, y, z, boxes: posts },
    { id: `spring-reedmere-${id}-roof`, x, y: top, z, boxes: roof, roof: true,
      cutaway: { width: w, depth: d, bottom: top - .34 } }], solids };
}

export function buildReedmereWeaving(ground: GroundHeight): Architecture {
  const perch = tiledFloor('reedmere-drying-perch', -77.4, 68.5, 7.8, 5.76, ground, true);
  return joinArchitecture([
    reedRoof('grading-canopy', -56.2, 50.7, 7.35, 3.73, ground, saffron),
    reedRoof('low-loom-shade', -82.0, 61.90, 9.4, 4.8, ground, clayRed),
    reedRoof('offcut-canopy', -57.54, 68.4, 7.10, 4.51, ground, aubergine),
    bench('grading-bench', -57, 52.79, ground, 'grade'),
    bench('bending-block', -68.91, 60.62, ground, 'bend'),
    bench('offcut-bench', -59.37, 67.38, ground, 'offcut'),
    loom('first-loom', -83.76, 61.01, ground, indigo),
    loom('second-loom', -79.66, 61.03, ground, clayRed),
    loom('mending-loom', -52.42, 70.1, ground, jade),
    rack('dye-court-rack', -81.08, 50.29, ground, [indigo, saffron, clayRed]),
    rack('drying-perch-rack', -77.05, 70.28, ground, [saffron, aubergine, jade]),
    rack('offcut-rack', -55.67, 72.46, ground, [indigo, clayRed, jade]),
    { art: [perch], solids: [] },
  ]);
}
