import { hash, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { pottery, type PropGroup } from '../free-roam/renderers/storybookKit';
import { dressedWall, joinArchitecture, screen, shadeCloth, tiledFloor } from './stonework/domestic';
import { piece, pier, pigment, solid, type Architecture, type GroundHeight } from './stonework/masonry';

type Work = 'provisions' | 'saddlery' | 'kitchen' | 'jars';
type Front = 'east' | 'north' | 'west';
type Bay = { id: Work; x: number; z: number; w: number; d: number; front: Front; opening: number; shift?: number; color: number };

const bays: readonly Bay[] = [
  { id: 'provisions', x: -10.53, z: 67.05, w: 6.5, d: 5.82, front: 'east', opening: 4.63, shift: .06, color: 0xd3a26d },
  { id: 'saddlery', x: -10.49, z: 73.68, w: 6.52, d: 6.53, front: 'east', opening: 5.43, shift: -.34, color: 0xc89163 },
  { id: 'kitchen', x: 16.66, z: 75.31, w: 6.53, d: 6.33, front: 'north', opening: 4.85, shift: .08, color: 0xe1ad73 },
  { id: 'jars', x: 23.45, z: 69.45, w: 6.51, d: 8.10, front: 'west', opening: 7.73, shift: -.03, color: 0xcf9e70 },
];

function workbay(bay: Bay, ground: GroundHeight): Architecture {
  const { id, x, z, w, d, front, opening, shift = 0, color } = bay;
  const y = ground(x, z), floor = y - .13, crest = y + 5.59;
  const outer = (key: string, px: number, pz: number, width: number, axis: 'x' | 'z', openings = false) => dressedWall({
    id: `terrace-${id}-${key}`, x: px, z: pz, width, axis, floor, crest, depth: .59, color,
    openings: openings ? [{ at: shift, width: opening, spring: y + 3.26, rise: 1.39, pointed: id === 'saddlery' || id === 'jars' }] : [],
  });
  const sides = front === 'north' ? [outer('front', x, z - d / 2, w, 'x', true), outer('back', x, z + d / 2, w, 'x')]
    : [outer('front', x + (front === 'east' ? 1 : -1) * w / 2, z, d, 'z', true),
      outer('back', x - (front === 'east' ? 1 : -1) * w / 2, z, d, 'z')];
  // A single side return braces the bay while leaving a secondary route at the open end.
  if (id === 'provisions') sides.push(outer('return', x - 2.14, z - d / 2, 2.15, 'x'));
  if (id === 'saddlery') sides.push(outer('return', x - .62, z + d / 2, w - 1.24, 'x'));
  if (id === 'kitchen') sides.push(outer('return', x - w / 2, z + .66, d - 1.32, 'z'));
  if (id === 'jars') sides.push(outer('return', x + .45, z + d / 2, w - .90, 'x'));

  const ruler = Math.min(w, d), awning = shadeCloth(`terrace-${id}-cloth`, x, crest + .015, z, w + .30, d + .34);
  const gutter = piece(x, crest + .14, z, .31, .24, d + .33, pigment.ash, 'timber');
  const yoke: PropGroup = { id: `spring-terrace-${id}-crossbeams`, x, y: crest, z, boxes: [gutter,
    ...[-.31, .31].map((step) => piece(x, crest + .14, z + step * d, w + .28, .20, .20, pigment.plank, 'timber')),
    piece(x, crest + .31, z - d / 2 + .02, w + .65, .16, .25, pigment.glaze, 'tile', 'dressed'),
    piece(x, crest - .063, z + d / 2 - .14, ruler - .38, .081, .145, pigment.cap, 'stone')],
    cutaway: awning.cutaway };
  const placed = { art: [awning, yoke, tiledFloor(`terrace-${id}-floor`, x, z, w - .57, d - .54, ground, true)], solids: [] };
  return joinArchitecture([...sides, placed]);
}

function placeSet(id: string, x: number, z: number, ground: GroundHeight, boxes: CubeArt[], blocks: CubeArt[] = []): Architecture {
  return { art: [{ id: `spring-terrace-${id}`, x, y: ground(x, z), z, boxes }],
    solids: blocks.map((body, index) => solid(`terrace-${id}-${index}`, body)) };
}

function provisionRack(ground: GroundHeight): Architecture {
  const x = -12.42, z = 66.29, y = ground(x, z);
  const frame = piece(x, y + .012, z, .91, 1.01, 2.55, pigment.plank, 'timber', 'dressed');
  const shelf = piece(x, y + .976, z, 1.09, .148, 2.78, pigment.ash, 'timber', 'dressed');
  const boxes = [frame, shelf, piece(x + .568, y + .69, z, .063, .285, 2.32, pigment.glaze, 'cloth'),
    ...pottery(-12.77, y, 67.92, .71, 0xbc845d)];
  for (const [index, dz] of [-.78, .03, .83].entries()) {
    const basket = z + dz;
    boxes.push(piece(x + .07, y + 1.12, basket, .67, .26, .65, 0xa97a47, 'cloth', 'dressed'));
    for (let i = 0; i < 6; i++) boxes.push(piece(x - .13 + i % 3 * .18, y + 1.35 + (i & 1) * .017,
      basket + (Math.floor(i / 3) - .5) * .22, .18, .15, .18, [0xcaa550, 0xc97546, 0x7c8747][index], 'cloth', 'outcrop'));
  }
  return placeSet('provision-sorting-rack', x, z, ground, boxes, [frame]);
}

function saddleBench(ground: GroundHeight): Architecture {
  const x = -12.49, z = 74.08, y = ground(x, z);
  const frame = piece(x, y + .022, z, 1.14, .86, 2.89, pigment.plank, 'timber', 'dressed');
  const boxes = [frame, piece(x, y + .804, z, 1.34, .172, 3.13, pigment.ash, 'timber', 'dressed'),
    piece(x + .12, y + .97, z + .50, 1.0, .19, 1.17, 0x815442, 'cloth', 'outcrop'),
    piece(x + .13, y + 1.13, z + .53, .82, .38, .66, 0x9a6b4a, 'cloth', 'outcrop'),
    piece(x - .072, y + 1.36, z + .58, .28, .22, .29, pigment.plank, 'timber', 'dressed'),
    piece(x + .61, y + .62, z + .57, .141, .45, .20, 0x845e41, 'cloth', 'dressed')];
  for (const offset of [-.65, -.24, .20, .63]) {
    boxes.push(piece(x - .55, y + 1.73, z + offset, .62, .16, .18, pigment.plank, 'timber'),
      piece(x - .36, y + 1.14, z + offset, .083, .61, .15, 0xb08453, 'cloth'));
  }
  return placeSet('saddlery-fitting-bench', x, z, ground, boxes, [frame]);
}

function trailKitchen(ground: GroundHeight): Architecture {
  const x = 15.70, z = 77.02, y = ground(x, z);
  const bench = piece(x, y, z, 3.06, 1.12, 1.01, pigment.ash, 'brick', 'dressed');
  const firebox = piece(x + 2.42, y, z + .1, 1.56, .84, 1.37, 0xa96f50, 'brick', 'dressed');
  const boxes = [bench, firebox, piece(x, y + 1.07, z, 3.22, .148, 1.18, pigment.cap, 'stone', 'dressed'),
    piece(x - .24, y + 1.21, z + .17, 1.32, .046, .59, 0xeaac6b, 'cloth'),
    piece(x + .40, y + 1.27, z + .22, .29, .138, .25, 0x8c984d, 'cloth', 'outcrop'),
    piece(x + 2.42, y + .822, z + .1, 1.46, .13, 1.36, 0x855b40, 'stone', 'dressed'),
    piece(x + 2.42, y + .949, z + .1, .87, .071, .77, 0xf0a453, 'lamp', 'dressed'),
    ...pottery(x + 2.43, y + .982, z + .11, .86, 0x4d4e45),
    ...pottery(x - 1.0, y + 1.202, z, .51, pigment.glaze), ...pottery(x + 1.11, y + 1.202, z - .07, .65, 0x9f6252)];
  return placeSet('trail-kitchen-hearth', x, z, ground, boxes, [bench, firebox]);
}

function jarWorks(ground: GroundHeight): Architecture {
  const x = 25.82, z = 69.39, y = ground(x, z);
  const rack = piece(x, y, z, .93, .57, 4.54, pigment.ash, 'brick', 'dressed');
  const trough = piece(x - .72, y, z + 1.28, 1.15, .56, 1.61, pigment.body, 'brick', 'dressed');
  const boxes = [rack, trough, piece(x, y + .553, z, 1.12, .13, 4.72, pigment.pale, 'stone', 'dressed'),
    piece(x - .72, y + .548, z + 1.28, .86, .036, 1.32, 0x4a9c8c, 'water', 'dressed'),
    ...screen(x + .52, y + 1.27, z - .40, 2.33, 2.17, 'z')];
  for (const [index, offset] of [-1.63, -.7, .33, 1.59].entries()) {
    boxes.push(...pottery(x - .035, y + .678, z + offset, 1.07 + index * .052, index % 2 ? 0xaf6c50 : pigment.glaze));
  }
  return placeSet('jar-sealing-bench', x, z, ground, boxes, [rack, trough]);
}

function publicYard(ground: GroundHeight): Architecture {
  const x = 14.85, z = 68.91, y = ground(x, z);
  const floor = tiledFloor('terrace-public-yard', x, z, 19.87, 13, ground);
  const paving = { ...floor, boxes: floor.boxes.map((box) => ({ ...box, y: box.y - .045 })) };
  const walls = [
    { x: 4.55, z: 64.75, width: 3.8, axis: 'z' as const },
    { x: 4.47, z: 74.14, width: 3.24, axis: 'z' as const },
    { x: 8.12, z: 62.29, width: 6.63, axis: 'x' as const },
    { x: 22.42, z: 62.29, width: 6.41, axis: 'x' as const },
  ].map((span, i) => dressedWall({ ...span, id: `terrace-yard-parapet-${i}`, depth: .59,
    floor: ground(span.x, span.z) - .15, crest: ground(span.x, span.z) + .88, color: 0xc99464 }));
  const wayposts = [[4.56, 66.65], [4.47, 72.52], [11.44, 62.29], [19.22, 62.29]].map(([px, pz], i) => {
    const high = ground(px, pz) + 1.48;
    const support = pier(`terrace-yard-beacon-${i}`, px, pz, ground, high, .71, .73);
    const lantern = [piece(px, high - .006, pz, .63, .08, .63, pigment.glaze, 'tile', 'dressed'),
      piece(px, high + .068, pz, .41, .31, .42, 0xffd28c, 'lamp', 'dressed'),
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => piece(px + sx * .216, high + .069, pz + sz * .217, .069, .36, .069, pigment.glaze, 'tile'))),
      piece(px, high + .38, pz, .73, .23, .73, pigment.glaze, 'tile', 'outcrop')];
    return joinArchitecture([support, placeSet(`yard-light-${i}`, px, pz, ground, lantern)]);
  });
  const rest = piece(7.16, y, 74.14, 3.78, .52, .80, pigment.ash, 'brick', 'dressed');
  const seating = [rest, piece(7.16, y + .497, 74.14, 3.85, .128, .92, pigment.pale, 'stone', 'dressed'),
    ...[-1, 0, 1].map((index) => piece(7.16 + index * 1.17, y + .613, 74.14, .97, .12, .67,
      shade(index === 0 ? pigment.jade : 0x846c54, .92 + hash(index, 62) * .13), 'cloth', 'dressed'))];
  return joinArchitecture([{ art: [paving], solids: [] }, ...walls, ...wayposts,
    placeSet('yard-resting-bench', 7.16, 74.14, ground, seating, [rest])]);
}

export function buildCaravanTerrace(ground: GroundHeight): Architecture {
  return joinArchitecture([publicYard(ground), ...bays.map((bay) => workbay(bay, ground)),
    provisionRack(ground), saddleBench(ground), trailKitchen(ground), jarWorks(ground)]);
}
