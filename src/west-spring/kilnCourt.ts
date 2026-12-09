import { hash, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { pottery, type PropGroup } from '../free-roam/renderers/storybookKit';
import type { Monument } from '../free-roam/sim/types';
import { citrusSurface, flowerSpray, palmSurface, plantMesh } from './foliage';
import { kilnMesh } from './kilnMesh';
import type { SurfaceArt } from './renderers/surfaceArt';
import { dressedWall, shadeCloth, tiledFloor } from './stonework/domestic';
import { archedOpening, piece, pier, solid } from './stonework/masonry';
import { springHeightAt as ground } from './terrain';

const sand = 0xdca573, cream = 0xf2be87, jade = 0x398b83, blue = 0x384f81, orange = 0xd98943, cedar = 0x724834;
const art: PropGroup[] = [], solids: Monument[] = [], surfaces: SurfaceArt[] = [];

function group(id: string, x: number, z: number, boxes: CubeArt[], blocks: CubeArt[] = []) {
  art.push({ id, x, y: ground(x, z), z, boxes });
  solids.push(...blocks.map((body, i) => solid(`${id}-${i}`, body)));
}

function kiln(id: string, x: number, z: number, scale: number) {
  const y = ground(x, z), face = x - 3.75 * scale;
  surfaces.push(kilnMesh(id, x, y, z, scale));
  const base = piece(x, y, z, 5.7 * scale, 5.1 * scale, 6.2 * scale, sand, 'brick');
  solids.push(solid(`${id}-body`, base));
  const outline = archedOpening({ x: face - .04, z, axis: 'z', id: `${id}-mouth`, width: 4.18 * scale,
    depth: .64, top: y + 4.15 * scale, spring: y + 2.07 * scale, rise: 1.24 * scale, stones: 16 });
  art.push(...outline.art);
  const mouth = [piece(x, y - .24, z, 7.95 * scale, .39, 7.95 * scale, sand, 'stone', 'dressed'),
    piece(face + .08, y + .18, z, .19, 3.27 * scale, 4.18 * scale, 0x52302b, 'brick', 'dressed'),
    piece(face - .27, y + .03, z, 1.37, .34, 4.42 * scale, sand, 'stone', 'dressed'),
    piece(face - .156, y + .76, z, .24, .24, 2.74 * scale, 0xf08031, 'lamp', 'dressed')];
  for (let i = 0; i < 7; i++) {
    const pz = z + (i - 3) * .42;
    mouth.push(piece(face - .2, y + .43, pz, .37, .38 + hash(x, i, 47) * 1.02, .48,
      i % 3 ? 0xffae52 : 0xed7041, 'lamp', 'dressed'),
    piece(face - .37, y + .11, pz, .66, .21, .26, cedar, 'timber', 'outcrop', hash(i, x, 550)));
  }
  group(`${id}-hearth`, face, z, mouth);
}

function pavilion(id: string, x: number, z: number, width: number, depth: number, color: number) {
  const y = ground(x, z), height = y + 5.65;
  const roof = shadeCloth(`${id}-roof`, x, height, z, width + .32, depth + .35);
  art.push({ ...roof, boxes: roof.boxes.map(entry => entry.finish === 'cloth' ? { ...entry, color: shade(color, .91 + hash(entry.x, entry.z, 40) * .22) } : entry) });
  solids.push(solid(`${id}-canopy`, piece(x, height - .19, z, width + .32, .42, depth + .35, color, 'cloth'), 'roof'));
  for (const dx of [-width / 2, width / 2]) for (const dz of [-depth / 2, depth / 2]) {
    const column = pier(`${id}-${dx}-${dz}`, x + dx, z + dz, ground, height, .68, .71);
    art.push(...column.art);
    solids.push(...column.solids);
  }
  art.push(tiledFloor(`${id}-floor`, x, z, width + .62, depth + .68, ground, true));
}

function workshop(id: string, x: number, z: number, tone: number, type: 'pots' | 'trays' | 'brass') {
  const y = ground(x, z), bench = piece(x, y, z, 3.36, 1.06, 1.06, cedar, 'timber', 'dressed');
  const boxes = [bench, piece(x, y + 1, z, 3.62, .145, 1.24, cream, 'timber', 'dressed'),
    piece(x, y + .37, z + .55, 2.8, .40, .08, tone, 'cloth')];
  for (let i = 0; i < 4; i++) {
    const dx = (i - 1.5) * .73;
    if (type === 'pots') boxes.push(...pottery(x + dx, y + 1.14, z, .61 + i * .109, i % 2 ? jade : tone));
    else boxes.push(piece(x + dx, y + 1.14, z, .51, .12, .65, sand, 'tile'),
      piece(x + dx, y + 1.22, z, .37, .21 + i * .067, .42, i % 2 ? tone : jade, 'tile', 'dressed'));
  }
  group(id, x, z, boxes, [bench]);
}

function scaleHouse(x: number, z: number) {
  const y = ground(x, z), footing = piece(x, y, z, 1.71, .52, 1.45, cream, 'stone', 'dressed');
  const boxes = [footing, piece(x, y + .52, z, .36, 3.75, .35, cedar, 'timber', 'dressed'),
    piece(x, y + 3.79, z, 4.53, .174, .21, 0xc48742, 'tile', 'dressed')];
  for (const dir of [-1, 1]) {
    boxes.push(piece(x + dir * 1.92, y + 1.99, z, .045, 1.90, .047, cedar, 'cloth'),
      piece(x + dir * 1.92, y + 1.78, z, 1.22, .26, .97, 0xb17c46, 'tile', 'outcrop'));
  }
  boxes.push(piece(x + 1.92, y + 2.04, z, .41, .33, .48, 0x56616d, 'stone', 'dressed'));
  group('spring-kiln-scale', x, z, boxes, [footing]);
}

function bed(id: string, x: number, z: number, scale: number, seed: number, type: 'date' | 'lime') {
  const y = ground(x, z), w = 4.2 * scale, d = 3.2 * scale;
  const body = piece(x, y -.09, z, w, .53, d, sand, 'brick', 'dressed');
  group(id, x, z, [body, piece(x, y + .36, z, w + .19, .18, d + .19, cream, 'stone', 'dressed'),
    piece(x, y + .54, z, w - .48, .035, d - .47, 0x716842, 'stone', 'dressed')], [body]);
  const at = { id, x, y: y + .56, z, h: (type === 'date' ? 6.1 : 4.3) * scale };
  surfaces.push(type === 'date' ? palmSurface(at, seed) : citrusSurface(at, seed));
  const skirts = plantMesh(`${id}-flowers`);
  for (let i = 0; i < 8; i++) {
    const px = x + (i % 4 - 1.5) * .67 * scale, pz = z + (i > 3 ? .83 : -.83) * scale;
    flowerSpray(skirts, { x: px, y: y + .55, z: pz }, .35 * scale, .26 * scale, seed + i * 7);
  }
  surfaces.push(skirts.finish({ x, y: y + .53, z }, false));
}

function arcade() {
  const x = 89.5, z = 17.8, y = ground(x, z), crest = y + 6.32;
  const wall = dressedWall({ id: 'kiln-orchard-arcade', x, z, axis: 'x', depth: 1.06, width: 18.1, floor: y - .10, crest, color: sand,
    openings: [-5.8, 0, 5.8].map(at => ({ at, width: 4.65, spring: y + 3.08, rise: 1.8 })) });
  art.push(...wall.art);
  solids.push(...wall.solids);
  const trim = [piece(x, crest + .03, z, 18.5, .18, 1.39, jade, 'tile', 'dressed')];
  for (let i = 0; i < 17; i++) trim.push(piece(x + i - 8, y + 5.26, z + .64, .36, .36, .087, i % 2 ? blue : orange, 'tile', 'dressed'));
  group('spring-kiln-arcade-inlay', x, z, trim);
}

art.push(tiledFloor('kiln-court', 89.3, 39.7, 25.7, 26.7, ground));
art.push(tiledFloor('kiln-solarium', 77.3, 31.65, 15.7, 14.4, ground, true));
arcade();
kiln('spring-west-kiln', 102.4, 41.5, 1.13);
kiln('spring-east-kiln', 103.25, 52.35, .96);
pavilion('spring-sorting-gallery', 76.8, 35.9, 10, 6.6, jade);
pavilion('spring-stamping-gallery', 91.1, 48.1, 8.5, 6.8, blue);
pavilion('spring-jar-and-spice-hall', 83, 60.6, 9.3, 6.65, orange);
workshop('spring-root-samples', 74.1, 33.11, 0x6f9b59, 'trays');
workshop('spring-oasis-seed-jars', 82.67, 30.7, 0x548863, 'trays');
workshop('spring-kiln-stamps', 89.4, 47.36, 0xb77d35, 'brass');
workshop('spring-cooking-crocks', 82.65, 61.15, 0x579690, 'pots');
workshop('spring-fired-glaze-rack', 99.5, 58.5, 0xb66447, 'pots');
scaleHouse(93.23, 54.5);

for (const [i, [x, z]] of [[62, 22], [64, 32], [70, 22], [70, 44], [77, 49], [83, 54], [94.8, 30.5], [99, 29], [93, 66], [77, 67], [100, 68], [98, 16.7]].entries()) {
  bed(`spring-kiln-plant-${i}`, x, z, .83 + (i % 4) * .12, i + 71, i % 3 ? 'lime' : 'date');
}

export const kilnCourtArt = art;
export const kilnCourtSolids = solids;
export const kilnCourtSurfaces = surfaces;

export function kilnSmoke(seconds: number): PropGroup[] {
  return [{ x: 102.4, z: 41.5, scale: 1.13 }, { x: 103.25, z: 52.35, scale: .96 }].map(({ x, z, scale }, index) => {
    const y = ground(x, z) + 8.8 * scale;
    return { id: `spring-kiln-smoke-${index}`, x, y, z, boxes: Array.from({ length: 7 }, (_, i) => {
      const t = (seconds * .22 + i / 7) % 1;
      return { ...piece(x + t * 2.4 + .32, y + t * 5.0, z + t * 1.2, .63 + t * 1.4, .50 + t * .78,
        .68 + t * 1.18, t < .36 ? 0x90816f : 0xac9880, 'stone', 'outcrop'), alpha: .81 - t * .67 };
    }) };
  });
}
