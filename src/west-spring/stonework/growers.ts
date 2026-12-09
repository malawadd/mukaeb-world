import { pottery, type PropGroup } from '../../free-roam/renderers/storybookKit';
import { dressedWall, joinArchitecture, roofDeck, screen, shadeCloth, tiledFloor } from './domestic';
import { piece, pigment, solid, type Architecture, type GroundHeight } from './masonry';

const workHall = { west: 21.75, east: 29.65, north: 10.25, south: 19.45, x: 25.70, z: 14.85 };
const awning = { x: 17.88, z: 14.68, w: 6.98, d: 7.47 };
const warmerBrick = 0xc79668;

function hall(y: number): Architecture {
  const { west, east, north, south, x, z } = workHall;
  const floor = y - .13, crest = y + 5.76, highWall = 0xd8ab79;
  const westDoor = dressedWall({ id: 'growers-court-door', axis: 'z', x: west, z, width: 9.20, depth: .79,
    floor, crest, color: highWall, openings: [{ at: -.3, width: 4.32, spring: y + 3.05, rise: 1.33 }] });
  const northWall = dressedWall({ id: 'growers-north', axis: 'x', x, z: north, width: 8.66, depth: .74,
    floor, crest, color: highWall });
  const eastWall = dressedWall({ id: 'growers-east', axis: 'z', x: east, z, width: 9.2, depth: .74,
    floor, crest, color: warmerBrick });
  const southDoor = dressedWall({ id: 'growers-service-door', axis: 'x', x, z: south, width: 8.65, depth: .72,
    floor, crest, color: warmerBrick, openings: [{ at: -.1, width: 4.13, spring: y + 3.00, rise: 1.28, pointed: true }] });
  const roof = roofDeck({ id: 'growers-hall-roof', x, y: crest, z, w: 8.76, d: 9.97 });
  const boxes = [
    ...screen(west - .421, y + 2.45, 11.37, 1.09, 1.43, 'z'),
    ...screen(west - .421, y + 2.45, 17.90, 1.09, 1.43, 'z'),
    ...[-2.51, 2.51].map((offset) => piece(west - .41, y + .92, 14.55 + offset, .11, 2.12, .28, pigment.glaze, 'tile', 'dressed')),
    piece(x, y + 4.70, north - .413, 6.6, .19, .16, pigment.pale, 'stone'),
    ...screen(24.21, y + 2.4, north - .413, 1.46, 1.61, 'x'),
    ...screen(27.47, y + 2.4, north - .413, 1.43, 1.61, 'x'),
    piece(x, y + 4.72, south + .39, 5.43, .095, .17, pigment.glaze, 'tile'),
  ];
  return joinArchitecture([westDoor, northWall, eastWall, southDoor, roof,
    { art: [{ id: 'spring-growers-facade-joinery', x, y, z, boxes }], solids: [] }]);
}

function hayLoft(y: number): Architecture {
  const x = 27.05, z = 13.57, floor = y + 6.18, crest = y + 9.34;
  const walls = [
    dressedWall({ id: 'growers-loft-closed-end', axis: 'z', x: x + 2.23, z, width: 5.45, depth: .62, floor, crest }),
    dressedWall({ id: 'growers-loft-north', axis: 'x', x, z: z - 2.64, width: 4.90, depth: .59, floor, crest }),
    dressedWall({ id: 'growers-loft-back', axis: 'x', x, z: z + 2.64, width: 4.90, depth: .59, floor, crest }),
    dressedWall({ id: 'growers-loft-court', axis: 'z', x: x - 2.23, z, width: 5.45, depth: .61, floor, crest,
      openings: [{ at: -1.15, width: 1.62, spring: floor + 1.81, rise: .65 },
        { at: 1.15, width: 1.52, spring: floor + 1.81, rise: .65, pointed: true }] }),
  ];
  const screens = [-1.15, 1.15].flatMap((offset) => [piece(x - 2.23, floor, z + offset, .65, .54, 1.65, pigment.body, 'brick'),
    ...screen(x - 2.548, floor + .48, z + offset, 1.51, 1.51, 'z', false)]);
  const tray = piece(x - 2.56, floor - .18, z, 1.23, .24, 5.18, pigment.cap, 'stone', 'dressed');
  const roof = roofDeck({ id: 'growers-loft-roof', x, y: crest, z, w: 4.88, d: 5.67 });
  return joinArchitecture([...walls, roof,
    { art: [{ id: 'spring-growers-loft-tray', x: x - 2.5, y: floor, z, boxes: [tray, ...screens,
      piece(x - 3.15, floor + .052, z, .23, .58, 5.19, pigment.body, 'brick'),
      piece(x - 3.15, floor + .59, z, .29, .12, 5.27, pigment.cap, 'stone'),
      ...[-1.8, 0, 1.8].map((offset) => piece(x - 2.54, floor - .48, z + offset, .78, .48, .24, pigment.plank, 'timber'))] }],
    solids: [solid('growers-loft-tray', tray, 'roof')] }]);
}

function packingAwning(ground: GroundHeight): Architecture {
  const { x, z, w, d } = awning;
  const roof = ground(x, z) + 4.81;
  const supportArt: PropGroup[] = [], supports: ReturnType<typeof solid>[] = [];
  for (const px of [14.73, 21.03]) for (const pz of [11.35, 18.06]) {
    const y = ground(px, pz) - .11;
    const body = piece(px, y, pz, .43, roof - y, .43, pigment.plank, 'timber');
    const base = piece(px, y, pz, .69, .66, .68, pigment.body, 'brick', 'dressed');
    const id = `growers-awning-support-${px}-${pz}`;
    supportArt.push({ id: `spring-${id}`, x: px, y, z: pz, boxes: [body, base,
      piece(px, y + .56, pz, .73, .19, .72, pigment.cap, 'stone', 'dressed'),
      piece(px, roof - .51, pz, .61, .22, .62, pigment.dark, 'timber', 'dressed')] });
    supports.push(solid(id, body));
  }
  return { art: [...supportArt, shadeCloth('growers-packing-canopy', x, roof, z, w, d),
    tiledFloor('growers-packing-floor', x, z, w + .3, d + .25, ground, true)], solids: supports };
}

function benches(ground: GroundHeight): Architecture {
  const x = 27.83, z = 15.11, y = ground(x, z);
  const bench = piece(x, y + .05, z, .83, 1.17, 3.04, pigment.plank, 'timber', 'dressed');
  const rack = piece(27.0, y + .04, 11.44, 3.16, 1.83, .90, pigment.plank, 'timber', 'dressed');
  const boxes = [bench, piece(x, y + 1.19, z, 1.11, .14, 3.27, pigment.ash, 'timber', 'dressed'),
    piece(x + .08, y + 1.338, z + .33, .71, .039, 1.09, 0xdab283, 'cloth'),
    ...pottery(x + .07, y + 1.34, z - .95, .54, pigment.jade),
    ...pottery(x - .1, y + 1.34, z + 1.19, .48, warmerBrick), rack,
    ...[-.86, .13, .88].map((offset) => piece(27.0 + offset, y + 1.9, 11.44, .59, .45, .58, pigment.ash, 'timber', 'dressed')),
    ...pottery(22.84, y, 11.47, 1.07, 0x537e66), ...pottery(23.65, y, 11.98, .92, warmerBrick)];
  return { art: [{ id: 'spring-growers-counters', x, y, z, boxes },
    tiledFloor('growers-workroom-floor', workHall.x, workHall.z, 7.29, 8.62, ground, true)],
  solids: [solid('growers-workbench', bench), solid('growers-store-rack', rack)] };
}

export function buildGrowersRooms(ground: GroundHeight) {
  const floor = ground(workHall.x, workHall.z);
  return joinArchitecture([hall(floor), hayLoft(floor), packingAwning(ground), benches(ground)]);
}
