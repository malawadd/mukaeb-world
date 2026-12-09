import { hash, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { pottery } from '../free-roam/renderers/storybookKit';
import { flowerSpray, palmSurface, plantMesh, rosette, shrubby } from './foliage';
import type { SurfaceArt, GroundShade } from './renderers/surfaceArt';
import { reedsBankLook } from './reedmerePlanting';
import { dressedWall, joinArchitecture, roofDeck, tiledFloor } from './stonework/domestic';
import { piece, pier, solid, type Architecture, type GroundHeight, type MasonrySolid, type PropGroup } from './stonework/masonry';

const jade = 0x438475, deepJade = 0x35615a, ochre = 0xdbad76, terra = 0xb87555;
const pale = 0xe9c494, brick = 0xd49a70, dark = 0x795743;

function paving(id: string, x: number, z: number, w: number, d: number, ground: GroundHeight, layer = .009): PropGroup {
  const cols = Math.ceil(w / 1.27), rows = Math.ceil(d / 1.29), boxes: CubeArt[] = [];
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const px = x + w * ((col + .5) / cols - .5), pz = z + d * ((row + .5) / rows - .5);
    const side = w > d ? row === 0 || row === rows - 1 : col === 0 || col === cols - 1;
    const y = ground(px, pz), seed = hash(col + Math.floor(x), row, 14);
    const tint = seed < .12 ? 0xcb9974 : seed > .63 ? pale : 0xdcb284;
    const slope = ground(px, pz + d / rows / 2) - ground(px, pz - d / rows / 2);
    boxes.push({ ...piece(px, y + layer, pz, w / cols - .021, .022, d / rows - .027,
      shade(tint, .95 + hash(col, row, 32) * .10), 'stone', 'dressed'), riseZ: slope });
    if (!side || (row + col) % 3 === 2) continue;
    const shiftX = w > d ? 0 : (col ? 1 : -1) * w / cols * .35;
    const shiftZ = w > d ? (row ? 1 : -1) * d / rows * .35 : 0;
    boxes.push({ ...piece(px + shiftX, y + layer + .023, pz + shiftZ, w > d ? w / cols * .73 : .12, .012,
      w > d ? .12 : d / rows * .73, (row + col) % 3 ? 0x64968a : 0xa78665, 'tile', 'dressed'), riseZ: w > d ? 0 : slope * .73 });
  }
  return { id: `spring-reedmere-${id}`, x, z, y: ground(x, z), boxes };
}

function archFacing(x: number, y: number, z: number, width: number): CubeArt[] {
  const boxes: CubeArt[] = [], count = 15, step = width / count;
  const profile = (i: number) => 3.28 + Math.sqrt(Math.max(0, 1 - Math.abs(i * 2 / count - 1))) * 2.12;
  for (let i = 0; i < count; i++) {
    const from = profile(i), to = profile(i + 1), pz = z + (i + .5) * step - width / 2;
    boxes.push({ ...piece(x, y + (from + to) * .5 - .01, pz, .14, .26, step + .022,
      i === Math.floor(count / 2) ? pale : i % 4 === 0 ? deepJade : jade, 'tile', 'dressed'), riseZ: to - from });
  }
  for (const side of [-1, 1]) {
    boxes.push(piece(x, y + 1.4, z + side * (width / 2 - .06), .19, 1.95, .18, jade, 'tile', 'dressed'));
  }
  return boxes;
}

function gateway(ground: GroundHeight): Architecture {
  const x = -47.15, z = 56.54, y = ground(x, z), wide = 7.64;
  const sides = [-1, 1].map(side => pier(`reedmere-east-arch-pier-${side}`, x, z + side * 4.92, ground, y + 6.92, 1.57, 1.45));
  const face = dressedWall({ id: 'reedmere-east-arch', x, z, axis: 'z', width: 10.61, depth: 1.03, floor: y - .06,
    crest: y + 6.45, openings: [{ at: 0, width: wide, spring: y + 3.28, rise: 2.12, pointed: true }], color: brick });
  const cornice = [piece(x, y + 6.42, z, 1.60, .15, 11.01, deepJade, 'tile', 'dressed'),
    piece(x, y + 6.55, z, 1.68, .19, 11.13, pale, 'stone', 'dressed'),
    ...archFacing(x + .579, y, z, wide), ...archFacing(x - .579, y, z, wide)];
  for (let i = 0; i < 11; i++) {
    const pz = z + (i - 5) * .81;
    cornice.push(piece(x + .572, y + 5.72, pz, .102, .42, .43, i % 2 ? jade : terra, 'tile', 'dressed'),
      piece(x + .636, y + 5.83, pz, .074, .16, .152, pale, 'tile', 'dressed'));
  }
  return joinArchitecture([...sides, face, { art: [{ id: 'spring-reedmere-gallery-approach', x, y, z, boxes: cornice,
    cutaway: { width: 2.88, depth: 8.75, bottom: y + 3.25 } }], solids: [] }]);
}

function dyeHall(ground: GroundHeight): Architecture {
  const x = -80.6, z = 44.52, y = ground(x, z), w = 10.96, d = 9.08, top = y + 5.75;
  const style = { floor: y - .075, crest: top, depth: .71, color: brick };
  const openings = [-3.05, 0, 3.05].map(at => ({ at, width: 2.53, spring: y + 2.15, rise: 1.25, pointed: true }));
  const front = dressedWall({ ...style, id: 'reedmere-dye-front', x, z: z + d / 2, axis: 'x', width: w, openings });
  const back = dressedWall({ ...style, id: 'reedmere-dye-back', x, z: z - d / 2, axis: 'x', width: w });
  const ends = [-1, 1].map(side => dressedWall({ ...style, id: `reedmere-dye-end-${side}`, x: x + side * w * .469, z,
    axis: 'z', width: d, openings: [{ at: .08, width: 2.87, spring: y + 2.36, rise: 1.02 }] }));
  const crest: CubeArt[] = [piece(x, top - .62, z + d / 2 + .399, w + .22, .15, .075, jade, 'tile', 'dressed'),
    piece(x, top - .393, z + d / 2 + .399, w + .25, .12, .07, deepJade, 'tile', 'dressed')];
  for (let i = 0; i < 13; i++) {
    const px = x + (i - 6) * .782;
    crest.push(piece(px, top - .93, z + d / 2 + .378, .39, .244, .068, i % 2 ? jade : terra, 'tile', 'dressed'),
      piece(px, top - .876, z + d / 2 + .421, .168, .10, .07, pale, 'tile', 'dressed'));
  }
  const centers = [-3.04, 0, 3.04];
  for (const [i, dx] of centers.entries()) {
    const px = x + dx + .82;
    crest.push(...pottery(px, y, z + 2.71, .84 + i * .09, i % 2 ? terra : jade),
      piece(px - .35, y + 2.07, z + 3.61, .28, .37, .29, 0xefb65b, 'lamp', 'dressed'),
      piece(px - .35, y + 2.44, z + 3.61, .052, .53, .059, dark, 'timber'));
  }
  const roof = roofDeck({ id: 'reedmere-dye-roof', x, y: top - .07, z, w: w + .45, d: d + .34 });
  const floor = tiledFloor('reedmere-dye-floor', x, z, w - .75, d - .68, ground, true);
  return joinArchitecture([front, back, ...ends, { ...roof, art: roof.art.map(group => ({ ...group, roof: true })) },
    { art: [floor, { id: 'spring-reedmere-gallery-dye-court', x, y, z, boxes: crest }], solids: [] }]);
}

function serviceRoom(id: string, x: number, z: number, w: number, d: number, ground: GroundHeight, color: number): Architecture {
  const y = ground(x, z), crest = y + 4.82;
  const style = { id: `reedmere-${id}`, floor: y - .14, crest, depth: .53, color };
  const walls = [dressedWall({ ...style, x, z: z + d * .5, axis: 'x', width: w,
    openings: [{ at: .30, width: 3.0, spring: y + 2.17, rise: 1.05, pointed: true }] }),
  dressedWall({ ...style, id: `${style.id}-rear`, x, z: z - d * .5, axis: 'x', width: w }),
  ...[-1, 1].map(side => dressedWall({ ...style, id: `${style.id}-wall-${side}`, x: x + side * w * .47, z, width: d, axis: 'z' }))];
  const roof = roofDeck({ id: `${style.id}-roof`, x, y: crest - .043, z, w: w + .29, d: d + .38 });
  const lip = [piece(x, crest - .62, z + d / 2 + .275, w + .12, .125, .115, jade, 'tile'),
    piece(x, crest - .381, z + d / 2 + .275, w + .12, .088, .09, deepJade, 'tile')];
  for (const side of [-1, 1]) {
    const px = x + side * (w / 2 - .74), pz = z + d / 2 + .55;
    lip.push(...pottery(px, y - .02, pz, .93, side > 0 ? deepJade : terra),
      ...pottery(px - side * .72, y - .02, pz + .52, .63, side > 0 ? terra : ochre));
  }
  return joinArchitecture([...walls, { ...roof, art: roof.art.map(group => ({ ...group, roof: true })) },
    { art: [{ id: `spring-reedmere-gallery-${id}`, x, y, z, boxes: lip }], solids: [] }]);
}

function plants(ground: GroundHeight) {
  const art: PropGroup[] = [], solids: MasonrySolid[] = [], surfaces: SurfaceArt[] = [];
  const palms = [[-49.45, 62.8, 8.65], [-55.62, 45.95, 9.37], [-59.4, 61.5, 8.92],
    [-71.75, 50.82, 9.9], [-73.42, 65.45, 8.14], [-84.45, 69.4, 9.62], [-52.5, 79.42, 9.42], [-73.2, 81.64, 8.29], [-86.1, 38.63, 9.73]];
  for (const [i, [x, z, h]] of palms.entries()) {
    const y = ground(x, z), id = `spring-reedmere-date-palm-${i}`;
    surfaces.push(palmSurface({ id, x, y, z, h }, 141 + i * 29));
    solids.push(solid(`reedmere-palm-${i}`, piece(x, y - .04, z, .59, h - .43, .57, dark, 'timber')));
  }
  const bedShapes = [[-52.8, 62.12, 3.6, 2.68], [-73.7, 50.1, 3.56, 2.2], [-69.6, 64.6, 2.58, 4.42],
    [-83.3, 65.93, 3.14, 2.36], [-56.34, 76.65, 4.67, 2.64], [-71.12, 79.40, 3.71, 2.17], [-52.67, 47.8, 2.71, 2.11]];
  for (const [i, [x, z, w, d]] of bedShapes.entries()) {
    const y = ground(x, z), id = `spring-reedmere-planter-${i}`;
    const support = piece(x, y - .09, z, w, .49, d, terra, 'brick', 'dressed');
    art.push({ id, x, y, z, boxes: [support,
      piece(x, y + .31, z, w + .1, .129, d + .11, ochre, 'stone', 'dressed'),
      piece(x, y + .45, z, w - .30, .035, d - .29, 0x746343, 'stone', 'dressed'),
      piece(x, y + .114, z + d / 2 - .02, w - .23, .14, .055, jade, 'tile')] });
    solids.push(solid(`reedmere-planter-${i}`, support));
    const hedge = plantMesh(`${id}-foliage`);
    for (let j = 0; j < 3; j++) {
      const point = { x: x + (j - 1) * w * .27, y: y + .49, z: z + (hash(i, j, 35) - .5) * d * .35 };
      shrubby(hedge, point, w * .43, d * .59, .65 + hash(i, j, 61) * .47, 13 * i + j);
      flowerSpray(hedge, { ...point, y: point.y + .39 }, .57, .54, 7 * i + j);
    }
    if (i % 2 === 1) rosette(hedge, { x, z, y: y + .48 }, 1.33, 1.08, 27 + i, true);
    surfaces.push(hedge.finish({ x, z, y: y + .50 }));
  }
  return { art, solids, surfaces: [...surfaces, ...reedsBankLook(ground)] };
}

export function buildReedmereLandscape(ground: GroundHeight) {
  const planting = plants(ground);
  const roads = [paving('east-approach-paving', -47.62, 56.61, 8.44, 7.17, ground, .037),
    paving('east-market-paving', -57.10, 55.52, 9.91, 7.21, ground, .035),
    paving('west-market-paving', -76.18, 55.52, 18.05, 7.21, ground, .033),
    paving('east-bank-promenade', -58.24, 62.53, 7.10, 21.39, ground),
    paving('west-reed-lane', -71.62, 67.99, 7.13, 17.75, ground),
    paving('garden-crossing-east', -57.8, 42.76, 8.10, 6.9, ground, .019),
    paving('garden-crossing-west', -71.37, 42.76, 9.23, 6.9, ground, .020),
    paving('south-crossing-east', -57.21, 74.75, 9.6, 6.7, ground, .023),
    paving('south-crossing-west', -73.09, 74.75, 12.42, 6.7, ground, .021)];
  const stores = [serviceRoom('dry-goods-store', -84.65, 78.6, 7.77, 6.89, ground, 0xbf8b68),
    serviceRoom('reed-water-house', -54.4, 37.91, 7.94, 5.83, ground, 0xd7a179),
    serviceRoom('dye-pantry', -48.83, 74.15, 7.51, 8.01, ground, 0xc9916b)];
  const scene = joinArchitecture([gateway(ground), dyeHall(ground), ...stores, planting, { art: roads, solids: [] }]);
  const shades: GroundShade[] = [
    { x: -55.91, z: 51.15, rx: 3.57, rz: 1.74, opacity: .23, height: 3.40 },
    { x: -81.98, z: 61.96, rx: 4.52, rz: 2.11, opacity: .23, height: 3.53 },
    { x: -57.54, z: 68.25, rx: 3.27, rz: 2.04, opacity: .22, height: 3.49 },
  ];
  return { ...scene, surfaces: planting.surfaces, shades };
}
