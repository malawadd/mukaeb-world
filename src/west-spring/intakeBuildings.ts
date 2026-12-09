import { pottery, type PropGroup } from '../free-roam/renderers/storybookKit';
import { dressedWall, joinArchitecture, roofDeck, screen, shadeCloth, tiledFloor } from './stonework/domestic';
import { piece, pier, pigment, solid, type Architecture, type GroundHeight } from './stonework/masonry';

type Workroom = { id: string; x: number; z: number; w: number; d: number; faces: 'west' | 'east' | 'south'; color: number };

const rooms: readonly Workroom[] = [
  { id: 'register', x: -35.55, z: .07, w: 4.35, d: 5.28, faces: 'south', color: 0xd9ad7f },
  { id: 'balance', x: -40.55, z: -5.78, w: 3.36, d: 4.53, faces: 'west', color: 0xc88c61 },
  { id: 'gauge', x: -44.15, z: -21.94, w: 4.10, d: 6.36, faces: 'west', color: 0xe0b287 },
  { id: 'refuge', x: -75.32, z: -15.61, w: 5.95, d: 6.89, faces: 'east', color: 0xd3a070 },
];

function refugeFabric(cloth: PropGroup): PropGroup {
  return { ...cloth, boxes: cloth.boxes.map((box) => box.finish !== 'cloth' ? box : {
    ...box, color: box.color === 0x92a771 ? 0xf0cc8e : box.color === 0x306858 ? 0xb86147 : 0xca8553,
  }) };
}

function workroom({ id, x, z, w, d, faces, color }: Workroom, ground: GroundHeight): Architecture {
  const y = ground(x, z), floor = y - .17, crest = y + (id === 'balance' ? 5.13 : 5.73);
  const wall = (side: string, px: number, pz: number, width: number, axis: 'x' | 'z', open = false) => dressedWall({
    id: `intake-${id}-${side}`, x: px, z: pz, width, axis, floor, crest, depth: .67, color,
    openings: open ? [{ at: 0, width: width - .98, spring: y + 3.12, rise: 1.12, pointed: id === 'refuge' }] : [],
  });
  const front = faces === 'south' ? z + d / 2 : x + (faces === 'west' ? -1 : 1) * w / 2;
  const perimeter = [
    wall('north', x, z - d / 2, w, 'x'),
    wall('south', x, z + d / 2, w, 'x', faces === 'south'),
    wall('west', x - w / 2, z, d, 'z', faces === 'west'),
    wall('east', x + w / 2, z, d, 'z', faces === 'east'),
  ];
  const roof = roofDeck({ id: `intake-${id}-roof`, x, y: crest - .04, z, w: w + .54, d: d + .44 });
  const awning = faces === 'south' ? shadeCloth(`intake-${id}-cloth`, x, y + 4.53, front + .67, w + .12, 1.65)
    : shadeCloth(`intake-${id}-cloth`, front + (faces === 'west' ? -.65 : .65), y + 4.55, z, 1.65, d + .08);
  const canopy = id === 'refuge' ? refugeFabric(awning) : awning;
  const cornice = faces === 'south' ? piece(x, y + 5.01, front + .39, w + .05, .13, .15, pigment.glaze, 'tile')
    : piece(front + (faces === 'west' ? -.39 : .39), y + 5.02, z, .15, .13, d + .08, pigment.glaze, 'tile');
  const lattice = faces === 'south' ? screen(x + .52, y + 2.27, z - d / 2 + .394, 1.57, 1.42, 'x')
    : screen(x + (faces === 'west' ? w / 2 - .391 : -w / 2 + .391), y + 2.21, z, 1.97, 1.52, 'z');
  const refugeMark = id === 'refuge' ? [piece(front + .44, y + 2.83, z + d * .34, .11, .94, .63, 0x954b3d, 'cloth'),
    piece(front + .512, y + 3.09, z + d * .34, .044, .065, .51, pigment.cap, 'cloth'),
    piece(front + .514, y + 3.27, z + d * .34, .046, .229, .191, pigment.cap, 'cloth', 'dressed')] : [];
  return joinArchitecture([...perimeter, roof, { art: [canopy,
    tiledFloor(`intake-${id}-floor`, x, z, w - .75, d - .72, ground, true),
    { id: `spring-intake-${id}-joinery`, x, y, z, boxes: [cornice, ...lattice, ...refugeMark] }], solids: [] }]);
}

function refugeVeranda(ground: GroundHeight): Architecture {
  const x = -67.10, z = -15.77, y = ground(x, z), cap = y + 4.43;
  const supports = [-70.58, -63.63].flatMap((px, col) => [-17.72, -13.82].map((pz, i) => {
    const floor = ground(px, pz) - .11, id = `intake-refuge-veranda-post-${col}-${i}`;
    const trunk = piece(px, floor, pz, .30, cap - floor, .31, pigment.plank, 'timber');
    const boxes = [trunk, piece(px, floor, pz, .57, .37, .59, pigment.body, 'brick', 'dressed'),
      piece(px, floor + .33, pz, .61, .12, .63, pigment.cap, 'stone', 'dressed')];
    return { art: [{ id: `spring-${id}`, x: px, y: floor, z: pz, boxes }], solids: [solid(id, trunk)] };
  }));
  const roof = refugeFabric(shadeCloth('intake-refuge-veranda-cloth', x, cap, z, 7.16, 4.13));
  const cache = [piece(-68.55, y + .028, -14.31, .71, .41, .86, pigment.ash, 'timber', 'dressed'),
    piece(-68.55, y + .428, -14.31, .75, .14, .89, 0xdfbe91, 'cloth', 'dressed'),
    piece(-68.52, y + .535, -14.32, .63, .18, .67, 0xaf684e, 'cloth', 'dressed')];
  return joinArchitecture([...supports, { art: [roof, { id: 'spring-intake-refuge-linen-cache', x: -68.55, y, z: -14.31, boxes: cache }],
    solids: [] }]);
}

function siteFurnishings(ground: GroundHeight): Architecture {
  const posts: PropGroup[] = [], fixed: ReturnType<typeof solid>[] = [];
  const counters = [
    { id: 'register-ledger', x: -35.25, z: -.67, w: 2.41, d: .94, color: 0x977050 },
    { id: 'water-log-table', x: -43.60, z: 7.15, w: 1.54, d: .77, color: 0x977050 },
    { id: 'gauge-reader', x: -43.3, z: -23.59, w: .96, d: 1.98, color: pigment.ash },
    { id: 'refuge-couch', x: -76.86, z: -14.8, w: .98, d: 3.81, color: pigment.plank },
    { id: 'counterweight-chock', x: -40.9, z: -6.5, w: .94, d: 1.30, color: pigment.ash },
  ];
  for (const { id, x, z, w, d, color } of counters) {
    const y = ground(x, z), seat = id.includes('couch');
    const body = piece(x, y, z, w, seat ? .48 : 1.0, d, color, 'timber', 'dressed');
    const capY = y + body.h - .017;
    const boxes = [body, piece(x, capY, z, w + .19, .127, d + .18, pigment.pale, 'stone', 'dressed')];
    if (seat) {
      boxes.push(...[-1, 0, 1].map((i) => piece(x, capY + .12, z + i * 1.04, .86, .23, .99,
        i === 0 ? 0xb87152 : pigment.glaze, 'cloth', 'dressed')),
      ...pottery(x + .17, y, z - 2.24, 1.14, pigment.jade),
      piece(x + 1.7, y, z + 1.35, .87, .39, .89, pigment.plank, 'timber', 'dressed'),
      piece(x + 1.7, y + .34, z + 1.35, 1.03, .20, .98, 0xe3c893, 'cloth', 'dressed'),
      piece(x + 1.71, y + .52, z + 1.35, .81, .18, .79, 0xbc6c4f, 'cloth', 'dressed'));
    } else {
      boxes.push(piece(x, capY + .132, z, Math.min(.68, w * .7), .031, Math.min(.54, d * .7), 0xf5d9a3, 'cloth'),
        ...pottery(x + w * .24, capY + .134, z - d * .27, .48, pigment.glaze));
    }
    posts.push({ id: `spring-intake-${id}`, x, y, z, boxes });
    fixed.push(solid(`intake-${id}`, body));
  }
  return { art: posts, solids: fixed };
}

function serviceEntry(ground: GroundHeight): Architecture {
  const x = -37.87, z = 8.0, y = ground(x, z), crest = y + 6.25;
  const gate = dressedWall({ id: 'intake-entry', x, z, axis: 'x', width: 9.65, depth: 1.16, floor: y - 1.4,
    crest, color: 0xc99568, openings: [{ at: 0, width: 8.33, spring: y + 3.37, rise: 1.65 }] });
  const beacons = [-1, 1].map((side) => pier(`intake-entry-shoulder-${side}`, x + side * 4.62, z, ground, crest + .62, 1.08, 1.54));
  const boxes = [piece(x, crest - .12, z, 10.28, .226, 1.65, pigment.cap, 'stone', 'dressed'),
    piece(x, crest - .395, z + .68, 6.69, .119, .15, pigment.glaze, 'tile')];
  for (const side of [-1, 1]) {
    const px = x + side * 4.62;
    boxes.push(piece(px, crest + .61, z, 1.27, .099, 1.73, pigment.glaze, 'tile', 'dressed'),
      piece(px, crest + .709, z, .70, .39, .80, 0xffcf7c, 'lamp', 'dressed'),
      piece(px, crest + 1.06, z, 1.30, .29, 1.73, pigment.glaze, 'tile', 'outcrop'));
  }
  return joinArchitecture([gate, ...beacons, { art: [{ id: 'spring-intake-entry-beacons', x, y: crest, z, boxes }], solids: [] }]);
}

export function buildIntakeBuildings(ground: GroundHeight): Architecture {
  return joinArchitecture([serviceEntry(ground), ...rooms.map((room) => workroom(room, ground)),
    siteFurnishings(ground), refugeVeranda(ground)]);
}
