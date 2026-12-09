import { solidOutline } from '../free-roam/renderers/cubeArt';
import { pottery, type PropGroup } from '../free-roam/renderers/storybookKit';
import { dressedWall, joinArchitecture, roofDeck, screen, shadeCloth, tiledFloor } from './stonework/domestic';
import { archedOpening, piece, pier, pigment, solid, type Architecture, type GroundHeight } from './stonework/masonry';

export const guesthouse = {
  entrance: { x: -15.55, z: 42.8 },
  court: { x: -23.4, z: 42.8 },
  reception: { x: -21.4, z: 37.2 },
  sittingRoom: { x: -30.55, z: 46 },
  southernDoor: { x: -20.65, z: 53.25 },
} as const;

function receptionWall(y: number): Architecture {
  const x = -22.4, z = 34.25, floor = y - .13, crest = y + 5.75, sand = 0xe1b687;
  const wings = [
    dressedWall({ id: 'guesthouse-north-bank-west', axis: 'x', x: -29.44, z,
      width: 10.46, depth: .86, floor, crest, color: sand }),
    dressedWall({ id: 'guesthouse-north-bank-east', axis: 'x', x: -18.08, z,
      width: 5.02, depth: .86, floor, crest, color: sand }),
  ];
  const backing = piece(x, floor, z - .19, 3.63, crest - floor, .49, 0xbb8c60, 'stone');
  const frame = archedOpening({ id: 'guesthouse-screen-recess', x, axis: 'x', z: z + .20,
    width: 3.62, depth: .45, spring: y + 3.11, rise: .99, top: crest, stones: 13, pointed: true });
  const sill = piece(x, floor, z + .20, 3.63, 1.31, .54, sand, 'brick');
  const trim = [backing, sill, piece(x, y + 1.12, z + .25, 3.82, .14, .65, pigment.cap, 'stone', 'dressed'),
    piece(x, y + 1.30, z + .07, 3.34, 2.37, .016, 0x967247, 'stone', 'dressed')];
  for (const side of [-1, 1]) {
    trim.push(piece(x + side * 1.79, y + 1.22, z + .38, .22, 1.92, .21, pigment.pale, 'stone', 'dressed'),
      piece(x + side * 1.55, y + 3.10, z + .51, .25, .17, .31, pigment.plank, 'timber', 'dressed'));
  }
  return joinArchitecture([...wings, frame, { art: [{ id: 'spring-guesthouse-screen-sill', x, y, z, boxes: trim }],
    solids: [solid('guesthouse-screen-backing', backing), solid('guesthouse-screen-sill', sill)] }]);
}

function shell(y: number): Architecture {
  const from = y - .13, rear = y + 5.75, fir = 0xdcb181, sand = 0xe1b687;
  const west = dressedWall({ id: 'guesthouse-west-bank', axis: 'z', x: -34.65, z: 43.74,
    width: 19.1, depth: .81, floor: from, crest: rear, color: fir });
  const north = receptionWall(y);
  const westRoom = dressedWall({ id: 'guesthouse-room', axis: 'z', x: -26.45, z: 45.94,
    width: 14.66, depth: .74, floor: from, crest: rear, color: fir,
    openings: [{ at: .06, width: 4.15, spring: y + 3.06, rise: 1.20, pointed: true }] });
  const reception = dressedWall({ id: 'guesthouse-reception', axis: 'x', x: -25.10, z: 39.45,
    width: 19.10, depth: .70, floor: from, crest: rear, color: sand,
    openings: [{ at: -5.8, width: 3.85, spring: y + 3.02, rise: 1.19, pointed: true },
      { at: 3.25, width: 4.22, spring: y + 3.06, rise: 1.23, pointed: true }] });
  const east = dressedWall({ id: 'guesthouse-entry', axis: 'z', ...guesthouse.entrance,
    width: 7.05, depth: 1.20, floor: from, crest: y + 5.59, color: sand,
    openings: [{ at: 0, width: 4.60, spring: y + 3.05, rise: 1.35, pointed: true }] });
  const eastShoulders = [[36.8375, 5.175], [49.7875, 6.925]].map(([z, width], index) => dressedWall({
    id: `guesthouse-east-bank-${index}`, axis: 'z', x: guesthouse.entrance.x, z, width, depth: .75,
    floor: from, crest: y + (index === 0 ? 3.51 : 2.85), color: sand,
  }));
  const south = dressedWall({ id: 'guesthouse-south-bank', axis: 'x', x: -21.02, z: guesthouse.southernDoor.z,
    width: 11.62, depth: .72, floor: from, crest: y + 4.86, color: fir,
    openings: [{ at: .37, width: 3.8, spring: y + 2.96, rise: 1.13, pointed: true }] });
  const southRoom = dressedWall({ id: 'guesthouse-south-room', axis: 'x', x: -30.57, z: guesthouse.southernDoor.z,
    width: 8.22, depth: .72, floor: from, crest: rear, color: sand });
  const lowerRoofs = [roofDeck({ id: 'guesthouse-north-roof', x: -25.08, y: rear - .025, z: 36.84, w: 19.1, d: 5.33 }),
    roofDeck({ id: 'guesthouse-sitting-roof', x: -30.55, y: rear - .02, z: 46.31, w: 8.24, d: 13.89 })];
  return joinArchitecture([west, north, westRoom, reception, east, ...eastShoulders, south, southRoom, ...lowerRoofs]);
}

function highLoomRoom(y: number): Architecture {
  const x = -31.9, z = 36.73, floor = y + 6.04, high = y + 9.32;
  const walls = [
    dressedWall({ id: 'guesthouse-loom-north', axis: 'x', x, z: z - 1.9, width: 4.5, depth: .57, floor, crest: high }),
    dressedWall({ id: 'guesthouse-loom-west', axis: 'z', x: x - 2.02, z, width: 3.79, depth: .60, floor, crest: high }),
    dressedWall({ id: 'guesthouse-loom-east', axis: 'z', x: x + 2.02, z, width: 3.79, depth: .60, floor, crest: high }),
    dressedWall({ id: 'guesthouse-loom-court', axis: 'x', x, z: z + 1.9, width: 4.5, depth: .61, floor, crest: high,
      openings: [{ at: -1.05, width: 1.40, spring: floor + 1.73, rise: .7, pointed: true },
        { at: 1.05, width: 1.40, spring: floor + 1.73, rise: .7, pointed: true }] }),
  ];
  const wovenScreens = [-1.05, 1.05].flatMap((dx) => [piece(x + dx, floor, z + 1.9, 1.40, .57, .62, pigment.body, 'brick'),
    ...screen(x + dx, floor + .54, z + 2.235, 1.40, 1.31, 'x', false)]);
  const balcony = piece(x, floor - .13, z + 2.42, 4.67, .23, 1.27, pigment.pale, 'stone', 'dressed');
  const balconyBoxes = [balcony, piece(x, floor + .10, z + 2.99, 4.67, .65, .185, pigment.body, 'brick'),
    piece(x, floor + .72, z + 2.99, 4.76, .121, .28, pigment.cap, 'stone'),
    ...[-1.63, 0, 1.63].map((dx) => piece(x + dx, floor - .42, z + 2.11, .22, .53, .88, pigment.plank, 'timber'))];
  return joinArchitecture([...walls, roofDeck({ id: 'guesthouse-loom-roof', x, y: high, z, w: 4.62, d: 4.12 }),
    { art: [{ id: 'spring-guesthouse-loom-screens', x, y: floor, z: z + 2.45, boxes: [...wovenScreens, ...balconyBoxes] }],
      solids: [solid('guesthouse-loom-balcony', balcony, 'roof')] }]);
}

function courtyard(ground: GroundHeight): Architecture {
  const y = ground(guesthouse.court.x, guesthouse.court.z), x = -20.40, z = 45.15;
  const basin = piece(x, y, z, 2.78, .60, 2.41, pigment.ash, 'brick', 'dressed');
  const water = [basin, piece(x, y + .59, z, 2.60, .022, 2.25, 0x3f9481, 'water', 'dressed'),
    piece(x, y + .617, z, 1.60, .015, .046, 0x93bdab, 'water'),
    piece(x, y + .617, z + .53, .87, .015, .041, 0xa0cabb, 'water'),
    piece(x, y + 2.50, z + .44, 2.47, .24, .23, pigment.plank, 'timber', 'dressed'),
    piece(x, y + 1.36, z + .44, .047, 1.22, .046, pigment.ash, 'cloth'),
    ...[-1, 1].map((side) => piece(x + side * .91, y + .55, z + .44, .24, 2.02, .24, pigment.plank, 'timber')),
    ...pottery(x, y + .97, z + .44, .52, 0xb78654), ...pottery(x + 1.64, y, z + 1.03, .91, 0xa76449)];
  const ring = solidOutline('dressed');
  for (const [index, at] of ring.entries()) {
    const next = ring[(index + 1) % ring.length];
    const dx = (next[0] - at[0]) * 2.68, dz = (next[1] - at[1]) * 2.40;
    const px = x + (at[0] + next[0]) * 1.34, pz = z + (at[1] + next[1]) * 1.2;
    const yaw = Math.atan2(dx, dz), chord = Math.hypot(dx, dz);
    water.push(piece(px, y + .415, pz, .20, .29, chord + .095, index % 2 ? pigment.jade : pigment.body, 'tile', undefined, yaw),
      piece(px, y + .691, pz, .31, .125, chord + .12, pigment.cap, 'stone', 'dressed', yaw));
  }
  const porchY = y + 4.77;
  const porch = [43.55, 48.72].map((pz, index) => pier(`guesthouse-porch-post-${index}`, -24.32, pz, ground, porchY, .57, .62));
  const receptionPiers = [-24.93, -17.9].map((px, index) => pier(`guesthouse-reception-post-${index}`, px, 41.35, ground, porchY, .57, .62));
  const decoration: PropGroup = { id: 'spring-guesthouse-courtyard-bowl', x, y, z, boxes: water };
  return joinArchitecture([...porch, ...receptionPiers, { art: [
    tiledFloor('guesthouse-patio', -20.8, 46.24, 10.29, 13.21, ground),
    tiledFloor('guesthouse-reception-floor', -25.11, 36.79, 18.27, 4.43, ground, true),
    tiledFloor('guesthouse-sitting-floor', -30.57, 46.34, 7.37, 12.86, ground, true),
    shadeCloth('guesthouse-porch-cloth', -25.33, porchY + .01, 46.135, 2.59, 5.49),
    shadeCloth('guesthouse-reception-cloth', -21.42, porchY + .01, 40.38, 7.4, 2.44), decoration],
    solids: [solid('guesthouse-courtyard-bowl', basin)] }]);
}

function openDoors(y: number): Architecture {
  const { x, z } = guesthouse.entrance;
  const art = [-1, 1].map((side) => {
    const zSide = z + side * 2.14;
    const leaf = piece(x - 1.32, y + .12, zSide, 2.23, 3.23, .157, pigment.glaze, 'timber');
    const boards = [-2, -1, 0, 1, 2].map((column) => piece(x - 1.32 + column * .432, y + .22,
      zSide - side * .095, .419, 3.02, .076, column % 2 ? pigment.glaze : pigment.jade, 'timber'));
    const straps = [1.02, 2.38].map((height) => piece(x - 1.32, y + height, zSide - side * .151,
      2.23, .16, .092, pigment.plank, 'timber', 'dressed'));
    const glass = piece(x - .12, y + 2.13, zSide - side * .29, .32, .37, .29, 0xf3bf72, 'lamp', 'dressed');
    return { id: `spring-guesthouse-door-leaf-${side}`, x: leaf.x, y, z: zSide,
      boxes: [leaf, ...boards, ...straps, glass,
        piece(x - 2.15, y + 1.39, zSide - side * .155, .18, .27, .108, 0xc9995b, 'tile', 'dressed'),
        piece(x - .12, y + 2.468, zSide - side * .29, .46, .15, .45, pigment.glaze, 'tile', 'outcrop'),
        piece(x - .12, y + 2.09, zSide - side * .29, .39, .085, .37, pigment.glaze, 'tile', 'dressed')] };
  });
  return { art, solids: art.map((doors) => solid(doors.id.replace('spring-', ''), doors.boxes[0])) };
}

function furnishings(ground: GroundHeight): Architecture {
  const room = guesthouse.sittingRoom, reception = guesthouse.reception, y = ground(room.x, room.z);
  const longSeat = piece(-33.24, y + .015, 46.8, .97, .64, 4.21, pigment.plank, 'timber', 'dressed');
  const shortSeat = piece(-30.24, y + .015, 49.7, 4.71, .64, 1.03, pigment.plank, 'timber', 'dressed');
  const longCloth = Array.from({ length: 5 }, (_, index) => piece(-33.21, y + .636, 45.20 + index * .81,
    .87, .22, .71, index % 2 ? 0xb36952 : pigment.glaze, 'cloth', 'dressed'));
  const shortCloth = Array.from({ length: 6 }, (_, index) => piece(-32.20 + index * .77, y + .634, 49.72,
    .67, .21, .90, index % 2 ? 0xb36952 : 0xc98f51, 'cloth', 'dressed'));
  const roomRug = [piece(-30.72, y + .067, 46.85, 3.40, .018, 3.31, 0x7d6253, 'cloth'),
    piece(-30.72, y + .090, 46.85, 2.71, .014, 2.62, 0xbe7955, 'cloth', 'dressed'),
    ...[-1, 1].map((side) => piece(-30.72, y + .106, 46.85 + side * 1.08, 2.40, .015, .115, pigment.pale, 'cloth'))];
  const roomArt: PropGroup = { id: 'spring-guesthouse-sitting-furnishings', ...room, y,
    boxes: [longSeat, shortSeat, ...longCloth, ...shortCloth, ...roomRug,
      ...pottery(-32.92, y, 44.14, 1.11, pigment.jade), ...pottery(-28.45, y, 50.67, .89, 0xbd8052)] };
  const py = ground(reception.x, reception.z);
  const desk = piece(-18.8, py + .025, 37.03, 1.06, 1.19, 2.23, pigment.plank, 'timber', 'dressed');
  const counter = [desk, piece(-18.8, py + 1.17, 37.03, 1.38, .142, 2.41, pigment.ash, 'timber', 'dressed'),
    piece(-19.12, py + 1.312, 37.43, .41, .03, .56, pigment.cap, 'cloth'),
    ...pottery(-18.45, py + 1.31, 36.36, .37, pigment.glaze), ...pottery(-17.28, py, 35.55, 1.14, pigment.jade)];
  const facade = Array.from({ length: 5 }, (_, index) => piece(-14.9, py + 4.78, guesthouse.entrance.z + (index - 2) * .19,
    .08, .19, .077, index % 2 ? pigment.glaze : pigment.jade, 'tile'));
  return { art: [roomArt, { id: 'spring-guesthouse-reception-furnishings', ...reception, y: py, boxes: counter },
    { id: 'spring-guesthouse-entry-inlay', ...guesthouse.entrance, y: py, boxes: facade }],
    solids: [solid('guesthouse-long-seat', longSeat), solid('guesthouse-short-seat', shortSeat), solid('guesthouse-desk', desk)] };
}

function sleepNiche(ground: GroundHeight): Architecture {
  const x = -26.17, z = 35.86, y = ground(x, z);
  const bed = piece(x, y + .035, z, 3.44, .41, 1.69, pigment.plank, 'timber', 'dressed');
  const trunk = piece(x + 1.88, y, z + .75, .72, .57, .68, 0x95603d, 'timber', 'dressed');
  const blanket = 0xa35d47;
  const boxes = [bed, trunk,
    piece(x, y + .46, z, 3.34, .216, 1.61, 0xe6c998, 'cloth', 'dressed'),
    piece(x - 1.12, y + .659, z, .79, .28, 1.18, 0xf8dfae, 'cloth', 'outcrop'),
    piece(x - 1.13, y + .708, z, .60, .16, .95, 0xe7c594, 'cloth', 'dressed'),
    piece(x + .42, y + .678, z, 2.24, .068, 1.64, pigment.glaze, 'cloth', 'dressed'),
    piece(x + .44, y + .483, z + .833, 2.21, .235, .067, pigment.glaze, 'cloth'),
    piece(x + 1.07, y + .732, z, .87, .118, 1.64, blanket, 'cloth', 'dressed'),
    piece(x + 1.07, y + .538, z + .844, .89, .242, .063, blanket, 'cloth'),
    piece(x + 1.88, y + .54, z + .75, .79, .14, .75, 0xaa7549, 'timber', 'dressed'),
    piece(x + 1.88, y + .32, z + 1.109, .15, .19, .073, 0xdbac64, 'tile', 'dressed'),
    piece(x + 1.94, y + .683, z + .71, .38, .23, .43, 0xa66547, 'cloth', 'outcrop'),
    ...pottery(x - 2.02, y, z + .48, .69, pigment.jade)];
  for (const offset of [.77, 1.35]) {
    boxes.push(piece(x + offset, y + .862, z, .059, .016, 1.43, pigment.pale, 'cloth'),
      piece(x + offset, y + .563, z + .881, .04, .216, .014, pigment.pale, 'cloth'));
  }
  return { art: [{ id: 'spring-guesthouse-sleep-niche', x, y, z, boxes }],
    solids: [solid('guesthouse-bedroll', bed), solid('guesthouse-guest-trunk', trunk)] };
}

export function buildLivingArchitecture(ground: GroundHeight): Architecture {
  const floor = ground(guesthouse.entrance.x, guesthouse.entrance.z);
  return joinArchitecture([shell(floor), highLoomRoom(floor), courtyard(ground), furnishings(ground), sleepNiche(ground), openDoors(floor)]);
}
