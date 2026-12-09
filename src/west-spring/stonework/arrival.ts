import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { archedOpening, piece, pier, pigment, solid, type Architecture, type GroundHeight, type MasonrySolid, type PropGroup } from './masonry';

const entranceZ = 24;
const archWidth = 6.92;
const springLevel = 3.12;
const archRise = 3.14;

function archRings(y: number, z: number): CubeArt[] {
  const boxes: CubeArt[] = [];
  const stones = 19, spacing = archWidth / stones;
  const rings = [
    { setback: 1.59, step: .04, depth: .29, height: .43, color: 0xebbb83 },
    { setback: 1.59, step: .46, depth: .18, height: .18, color: 0xc3865a },
    { setback: 1.50, step: .635, depth: .16, height: .12, color: 0xe8bc85 },
    { setback: .54, step: -.19, depth: .29, height: .34, color: 0xbc8058 },
    { setback: .06, step: -.26, depth: .26, height: .32, color: 0xac724e },
  ] as const;
  const underside = (step: number) => y + springLevel + archRise * Math.sqrt(1 - (step / stones * 2 - 1) ** 2);
  for (let index = 0; index < stones; index++) {
    const a = underside(index), b = underside(index + 1), x = (index + .5) * spacing - archWidth / 2;
    const tone = .94 + Math.floor(hash(index, 187) * 6) * .022;
    for (const side of [-1, 1]) for (const { setback, step, depth, height, color } of rings) {
      if (side === -1 && setback === .06) continue;
      boxes.push({ ...piece(x, (a + b) * .5 + step, z + side * setback, spacing - .011, height, depth,
        shade(color, tone), 'stone'), riseX: b - a });
    }
  }
  const lamp = y + springLevel + archRise - .95;
  boxes.push(piece(0, lamp + .53, z, .060, .60, .061, pigment.plank, 'timber'),
    piece(0, lamp, z, .32, .46, .32, 0xedaa4c, 'lamp', 'dressed'),
    piece(0, lamp - .085, z, .47, .1, .47, pigment.glaze, 'tile', 'dressed'),
    piece(0, lamp + .43, z, .49, .18, .49, pigment.glaze, 'tile', 'outcrop'));
  for (const x of [-.17, .17]) for (const side of [-1, 1]) {
    boxes.push(piece(x, lamp, z + side * .17, .061, .44, .060, pigment.plank, 'timber'));
  }
  return boxes;
}

function facingMasonry(y: number, z: number): CubeArt[] {
  const boxes: CubeArt[] = [];
  for (let row = 0; row < 8; row++) {
    const base = y + 3.21 + row * .548;
    const rise = Math.min(1, Math.max(0, (base - y - springLevel - .65) / archRise));
    const opening = archWidth / 2 * Math.sqrt(1 - rise ** 2);
    const span = 4.69 - opening;
    const columns = Math.ceil(span / .81);
    for (let index = 0; index < columns; index++) for (const side of [-1, 1]) {
      const dx = side * (opening + (index + .5) * span / columns);
      const color = shade(0xd5a170, .955 + Math.floor(hash(row, index, 219) * 7) * .016);
      for (const face of [-1, 1]) boxes.push(piece(dx, base, z + face * 1.503, span / columns - .018,
        .53, .069, color, 'stone', 'dressed'));
    }
  }
  return boxes;
}

function beaconTower(side: number, z: number, ground: GroundHeight): Architecture {
  const x = side * 5.40, y = ground(x, z), top = y + 8.28;
  const clay = 0xce9765, stem = piece(x, y - .16, z, 2.47, top - y + .16, 2.93, clay, 'brick');
  const crown = piece(x, top + 1.24, z, 2.54, .27, 2.91, pigment.cap, 'stone', 'dressed');
  const boxes = [stem, piece(x, y -.11, z, 2.72, .38, 3.17, pigment.ash, 'stone', 'dressed'),
    piece(x, y + .27, z, 2.64, .33, 3.09, pigment.body, 'stone', 'dressed'),
    piece(x, y + 4.79, z, 2.57, .21, 3.00, pigment.glaze, 'tile'),
    piece(x, y + 5.0, z, 2.66, .15, 3.13, pigment.cap, 'stone', 'dressed'),
    piece(x, top - .46, z, 2.64, .18, 3.13, pigment.cap, 'stone', 'dressed'),
    piece(x, top - .26, z, 2.67, .27, 3.17, pigment.ash, 'brick', 'dressed'),
    piece(x, top + .023, z, 2.79, .16, 3.25, pigment.cap, 'stone', 'dressed'), crown,
    piece(x, top + 1.50, z, 2.78, .18, 3.13, pigment.glaze, 'tile', 'dressed'),
    piece(x, top + 1.66, z, 2.27, .49, 2.59, pigment.jade, 'tile', 'outcrop'),
    piece(x, top + 2.10, z, .68, .19, .77, pigment.glaze, 'tile', 'dressed'),
    piece(x, top + .31, z, 1.53, .83, 1.72, 0xf2b65c, 'lamp', 'dressed')];
  for (const abutment of [-1, 1]) {
    for (const corner of [-1, 1]) {
      boxes.push(piece(x + abutment * .95, top + .13, z + corner * 1.09, .42, 1.20, .43, pigment.glaze, 'tile'),
        piece(x + abutment * .95, top + .17, z + corner * 1.09, .49, .13, .49, pigment.pale, 'stone', 'dressed'),
        piece(x + abutment * .95, top + 1.14, z + corner * 1.09, .49, .12, .49, pigment.pale, 'stone', 'dressed'));
    }
    const face = z + abutment * 1.488;
    for (let row = 0; row < 11; row++) {
      const base = y + .60 + row * .656;
      if (base < y + 5.12 && base + .62 > y + 4.75) continue;
      const edges = row % 2 ? [-1.24, -.68, .22, 1.24] : [-1.24, -.43, .53, 1.24];
      for (let block = 1; block < edges.length; block++) {
        const lo = edges[block - 1], hi = edges[block];
        const color = shade(clay, .955 + Math.floor(hash(row, block, 673) * 7) * .019);
        boxes.push(piece(x + (lo + hi) * .5, base, face, hi - lo - .022, .634, .056, color, 'stone', 'dressed'));
      }
    }
    boxes.push(piece(x, y + 5.53, face, .26, 1.77, .051, pigment.dark, 'brick'),
      piece(x, y + 5.43, face + abutment * .059, .57, .11, .16, pigment.pale, 'stone'),
      piece(x, y + 7.29, face + abutment * .059, .61, .12, .17, pigment.cap, 'stone'),
      piece(x, top + .38, z + abutment * .98, 1.74, .089, .13, pigment.glaze, 'tile'),
      piece(x, top + 1.08, z + abutment * .98, 1.74, .087, .13, pigment.glaze, 'tile'));
    for (const [dx, dy] of [[-1,0],[0,-1],[0,0],[0,1],[1,0]]) {
      boxes.push(piece(x + dx * .206, y + 3.72 + dy * .206, face, .195, .195, .06,
        dx || dy ? pigment.glaze : pigment.cap, 'tile'));
    }
    for (const mullion of [-.42, 0, .42]) boxes.push(piece(x + mullion, top + .39, z + abutment * .99,
      .091, .72, .095, pigment.glaze, 'tile'));
  }
  const id = `arrival-beacon-${side}`;
  return { art: [{ id: `spring-${id}`, x, y, z, boxes }], solids: [solid(id, stem), solid(`${id}-cap`, crown, 'roof')] };
}

export function arrivalArch(ground: GroundHeight): Architecture {
  const x = 0, z = entranceZ, y = ground(x, z), top = y + 8.22;
  const shoulders = [-1, 1].flatMap((side) => [
    pier(`arrival-pier-${side}`, side * 4.08, z, ground, top, 1.44, 3.16), beaconTower(side, z, ground),
  ]);
  const arch = archedOpening({ id: 'arrival', axis: 'x', x, z, width: archWidth, depth: 2.91,
    spring: y + springLevel, rise: archRise, top, stones: 19 });
  const boxes = [
    piece(x, top - .40, z, 8.56, .16, 3.16, pigment.ash, 'brick'),
    piece(x, top - .23, z, 8.76, .20, 3.29, pigment.pale, 'stone', 'dressed'),
    piece(x, top - .035, z, 8.98, .20, 3.40, pigment.cap, 'stone', 'dressed'),
    piece(x, top + .16, z, 8.38, .30, 3.06, pigment.body, 'brick', 'dressed'),
    piece(x, top + .255, z, 2.41, .76, 2.84, pigment.pale, 'stone', 'dressed'),
    piece(x, top + .98, z, 2.64, .14, 2.99, pigment.cap, 'stone', 'dressed'),
  ];
  for (const side of [-1, 1]) {
    const face = z + side * 1.596;
    boxes.push(piece(x, top - 1.66, face + side * .08, .73, .57, .24, pigment.cap, 'stone', 'dressed'),
      piece(x, top - 1.52, face + side * .19, .26, .24, .059, 0xad7849, 'tile', 'dressed'),
      piece(x, top - .57, face + side * .013, 7.89, .158, .11, pigment.glaze, 'tile'),
      ...Array.from({ length: 13 }, (_, index) => piece((index - 6) * .56, top - .559, face + side * .074,
        .32, .126, .041, index % 2 ? pigment.jade : 0x43827a, 'tile')));
    for (const panel of [-4.08, 4.08]) {
      boxes.push(piece(panel, y + 1.04, face, .53, 1.95, .087, pigment.cap, 'stone'),
        piece(panel, y + 1.16, face + side * .06, .30, 1.55, .035, pigment.glaze, 'tile'),
        ...[0, 1, 2].map((tile) => piece(panel, y + 1.28 + tile * .55, face + side * .081,
          .115, .115, .022, tile === 1 ? pigment.pale : pigment.jade, 'tile')));
    }
  }
  const threshold = Array.from({ length: 8 }, (_, index) => {
    const tileX = (index - 3.5) * .82;
    const color = index % 2 ? 0xae805b : 0xba8b62;
    return piece(tileX, ground(tileX, z) + .037, z, .797, .043, 2.65, color, 'stone', 'dressed');
  });
  const ringArt = arch.art.map((group) => ({ ...group, boxes: [...group.boxes, ...facingMasonry(y, z), ...archRings(y, z)] }));
  return {
    art: [...shoulders.flatMap(({ art }) => art), ...ringArt,
      { id: 'spring-arrival-cornice', x, y: top, z, boxes, cutaway: { width: 9, depth: 3.4, bottom: y + springLevel } },
      { id: 'spring-arrival-threshold', x, y, z, boxes: threshold }],
    solids: [...shoulders.flatMap(({ solids }) => solids), ...arch.solids],
  };
}

type Point = { x: number; z: number };
type Wing = { id: string; points: readonly Point[]; height: number };

const wings = [
  { id: 'west', height: .88, points: [{ x: -4.78, z: 24 }, { x: -8.2, z: 24.05 }, { x: -11.1, z: 23.5 },
    { x: -14.25, z: 22.35 }, { x: -17.5, z: 20.55 }, { x: -20.45, z: 17.75 }] },
  { id: 'east', height: .82, points: [{ x: 4.78, z: 24 }, { x: 7.95, z: 23.91 }, { x: 10.85, z: 22.79 },
    { x: 12.6, z: 21.4 }, { x: 13.8, z: 19.35 }] },
] satisfies Wing[];

function masonryWall({ id, points, height }: Wing, ground: GroundHeight): Architecture {
  const art: PropGroup[] = [], solids: MasonrySolid[] = [];
  for (let segment = 1; segment < points.length; segment++) {
    const from = points[segment - 1], to = points[segment];
    const dx = to.x - from.x, dz = to.z - from.z, length = Math.hypot(dx, dz);
    const stones = Math.ceil(length / .99), yaw = Math.atan2(dx, dz), boxes: CubeArt[] = [];
    for (let index = 0; index < stones; index++) {
      const t = (index + .5) / stones, x = from.x + dx * t, z = from.z + dz * t;
      const y = ground(x, z) - .16, width = .64, depth = length / stones;
      const row = height + (segment < 3 ? .15 : 0), tone = .93 + Math.floor(hash(segment, index, 24) * 7) * .024;
      boxes.push(piece(x, y, z, width, row, depth + .13, shade(pigment.body, tone), 'brick', undefined, yaw),
        piece(x, y + row * .53, z, width + .038, .047, depth + .075, pigment.ash, 'stone', undefined, yaw),
        piece(x, y + row - .055, z, width + .16, .18, depth + .082, shade(pigment.pale, tone), 'stone', 'dressed', yaw));
      const ax = Math.abs(Math.sin(yaw)), az = Math.abs(Math.cos(yaw));
      solids.push(solid(`parapet-${id}-${segment}-${index}`, piece(x, y, z, width * az + depth * ax,
        row + .125, width * ax + depth * az, pigment.body, 'brick')));
    }
    const x = (from.x + to.x) / 2, z = (from.z + to.z) / 2;
    art.push({ id: `spring-parapet-${id}-${segment}`, x, y: ground(x, z), z, boxes });
  }
  for (const [index, point] of points.entries()) {
    if (index !== 1 && index !== points.length - 1) continue;
    const { x, z } = point, y = ground(x, z), crest = y + 1.22;
    const cap = pier(`parapet-${id}-lantern-${index}`, x, z, ground, crest, .67, .7);
    const lamp = [piece(x, crest - .012, z, .69, .09, .70, pigment.glaze, 'tile', 'dressed'),
      piece(x, crest + .069, z, .43, .29, .43, 0xf5c376, 'lamp'),
      ...[-1, 1].flatMap((first) => [-1, 1].map((second) => piece(x + first * .22, crest + .05, z + second * .22,
        .083, .36, .083, pigment.glaze, 'tile'))),
      piece(x, crest + .35, z, .73, .18, .74, pigment.glaze, 'tile', 'outcrop')];
    art.push(...cap.art, { id: `spring-parapet-${id}-glow-${index}`, x, y: crest, z, boxes: lamp });
    solids.push(...cap.solids);
  }
  return { art, solids };
}

export function arrivalParapets(ground: GroundHeight): Architecture {
  const boundaries = wings.map((wing) => masonryWall(wing, ground));
  return { art: boundaries.flatMap(({ art }) => art), solids: boundaries.flatMap(({ solids }) => solids) };
}
