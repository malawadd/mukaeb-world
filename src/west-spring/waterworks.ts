import { box, hash, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../free-roam/renderers/storybookKit';
import type { Monument } from '../free-roam/sim/types';
import { fallingWater, sandstoneFin } from './cliffArt';
import { springPool } from './basinWater';
import { lakeEdge, springHeightAt, springLake } from './terrain';

const pale = 0xe0b186, sunstone = 0xc78e63, shaded = 0x8d5941;
const green = 0x237d76, water = 0x32aeaa, foam = 0xb8e7cd;
const middle = { x: 0, z: -14.2, w: 17.5, d: 8.3, y: 9.55 };
const head = { x: -1.3, z: -22.1, w: 10.2, d: 6.9, y: 20.25 };
const lowerDrop = { x: .25, z: -9.89, low: springLake.level + .05, high: middle.y + .06, width: 7.45 };
const upperDrop = { x: -1.15, z: -18.55, low: middle.y + .08, high: head.y + .06, width: 5.5 };
const drops = [lowerDrop, upperDrop];

function lakeLip(): PropGroup[] {
  return lakeEdge.map((a, i) => {
    const b = lakeEdge[(i + 1) % lakeEdge.length], dx = b.x - a.x, dz = b.z - a.z;
    const span = Math.hypot(dx, dz), steps = Math.ceil(span / 1.48), yaw = Math.atan2(dx, dz);
    const clip = i === 0;
    const boxes: CubeArt[] = [];
    const x = (a.x + b.x) * .5, z = (a.z + b.z) * .5;
    for (let j = 0; j < steps; j++) {
      const t = (j + .5) / steps, px = a.x + dx * t, pz = a.z + dz * t;
      if (clip && Math.abs(px - lowerDrop.x) < lowerDrop.width * .59) continue;
      const tone = shade(j % 3 === 0 ? shaded : sunstone, .96 + .14 * hash(i, j, 831));
      boxes.push(craft(px, -.52, pz, .79, .66, span / steps + .047, tone, 'brick', undefined, yaw));
      boxes.push(craft(px, .115, pz, .82, .17, span / steps -.024, pale, 'stone', 'dressed', yaw));
      boxes.push(craft(px + dz / span * .24, .075, pz - dx / span * .24,
        .17, .101, span / steps - .02, green, 'tile', undefined, yaw));
    }
    return { id: `spring-lake-edge-${i}`, x, z, y: .05, boxes };
  });
}

function terrace(pool: typeof middle, outlet: typeof lowerDrop): PropGroup[] {
  const { x, y, z, w, d } = pool;
  const front = z + d / 2;
  const rocks: CubeArt[] = [];
  const bottom = outlet.low;
  const faceH = y - bottom;
  for (let layer = 0; layer < 6; layer++) {
    const elevation = bottom + layer * faceH / 6;
    rocks.push(craft(x, elevation, z - .25, w + (5 - layer) * .36, faceH / 6 + .09, d + (5 - layer) * .18,
      shade(layer % 2 ? sunstone : 0xb78058, .91 + layer * .018), 'stone', 'outcrop'));
  }
  const bank = (side: number): CubeArt[] => {
    const wing = side * (w * .41) + x;
    const frontY = bottom + faceH * .1, roofH = y - .15;
    return [
      craft(wing, frontY, front + .025, 3.07, roofH - frontY, .93, sunstone, 'brick', 'dressed'),
      craft(wing, frontY + .58, front + .515, 2.09, faceH * .61, .073, 0x664533, 'brick', 'dressed'),
      craft(wing, roofH - 1.05, front + .39, 3.45, .19, 1.1, pale, 'stone', 'dressed'),
      craft(wing, roofH - .51, front + .52, 2.41, .15, .14, green, 'tile'),
      ...[-.88, .88].map((rib) => craft(wing + rib, frontY + .40, front + .63, .27, faceH * .56,
        .23, shade(sunstone, 1.17), 'brick')),
    ];
  };
  const upper: CubeArt[] = [
    craft(x, y - .26, z, w + 1.1, .31, d + .55, pale, 'stone', 'dressed'),
    { ...box(x, y + .055, z, w - .73, .041, d - .36, green), shape: 'dressed' },
    { ...box(x + .17, y + .103, z + .09, w - 1.48, .03, d - 1.12, water), shape: 'dressed' },
    craft(x, y + .03, z - d * .477, w + .47, .48, .42, pale, 'stone', 'dressed'),
  ];
  for (const side of [-1, 1]) {
    upper.push(craft(x + side * w * .482, y + .025, z, .47, .43, d, pale, 'stone', 'dressed'),
      craft(x + side * w * .482, y + .416, z, .51, .115, d + .24, green, 'tile', 'dressed'));
  }
  return [
    { id: `spring-spillway-mass-${y}`, x, y: y - faceH / 2, z, boxes: [...rocks, ...bank(-1), ...bank(1)] },
    { id: `spring-spillway-pool-${y}`, x, y, z, boxes: upper },
  ];
}

function rockFoot(x: number, z: number, w: number, d: number, tilt: number) {
  let floor = springHeightAt(x, z);
  const cos = Math.cos(tilt), sin = Math.sin(tilt);
  for (const u of [-.52, 0, .52]) for (const v of [-.52, 0, .52]) {
    const dx = u * w * cos + v * d * sin, dz = -u * w * sin + v * d * cos;
    floor = Math.min(floor, springHeightAt(x + dx, z + dz));
  }
  return floor - .9;
}

const cliffs = [
  [-18.8, -17.3, 12.7, 13, 17.3, -.37], [-26.4, -17.9, 9, 12, 18.2, .32],
  [-16.2, -25.2, 12.8, 15, 21.4, .22], [-7.9, -28.6, 7.2, 10.9, 16.1, -.47],
  [12.6, -20.7, 9.85, 12, 17.2, .31], [17.6, -24.7, 9.4, 12.2, 20.3, -.16],
  [4.8, -30.7, 12.7, 10.1, 15.9, -.46], [-31.2, -11.3, 9.6, 10.1, 12.3, -.34],
] as const;

export const springWaterworks: readonly PropGroup[] = [
  ...lakeLip(), ...terrace(middle, lowerDrop), ...terrace(head, upperDrop),
];

export const springWaterSurfaces = [
  ...cliffs.map(([x, z, w, d, h, yaw], i) => {
    const floor = rockFoot(x, z, w, d, yaw);
    return sandstoneFin(`spring-cliff-face-${i}`, x, floor, z, w, springHeightAt(x, z) + h - 3.2 - floor, d, yaw, i);
  }),
  springPool(),
  ...drops.map(fallingWater),
];

const solid = (id: string, x: number, y: number, z: number, w: number, h: number, d: number): Monument =>
  ({ id, x, y, z, w, h, d, color: shaded, kind: 'rock' });

export const springWorksSolids: readonly Monument[] = [
  solid('upper-terrace', head.x, 10, head.z, head.w + .3, 11.3, head.d),
  solid('lower-terrace', middle.x, -.3, middle.z, middle.w + .4, 10.15, middle.d),
  ...cliffs.map(([x, z, w, d, h, tilt], index) => {
    const bottom = rockFoot(x, z, w, d, tilt);
    return solid(`spring-cliff-${index}`, x, bottom, z, w * .65, springHeightAt(x, z) + h - bottom - 3.5, d * .64);
  }),
];

export function waterMotion(seconds: number): PropGroup[] {
  const streams = drops.map(({ x, z, low, high, width }, index) => ({ id: `spring-moving-fall-${index}`,
    x, y: (low + high) * .49, z, boxes: Array.from({ length: 15 }, (_, j) => {
      const flow = (seconds * (index ? .53 : .61) + hash(j, index, 21)) % 1;
      return craft(x + (hash(j, index, 81) - .5) * width * .82, high - flow * (high - low), z + .3 + flow ** 4 * .58,
        width * (.018 + .014 * hash(j, 6)), .18 + .52 * flow, .027, j % 2 ? foam : 0x77d7c7, 'water');
    }),
  }));
  const eddies = drops.map(({ x, z, low, width }, index) => ({ id: `spring-splash-${index}`, x, y: low + .12, z: z + .75,
    boxes: Array.from({ length: 32 }, (_, j) => {
      const flow = (seconds * .44 + hash(j, index, 231)) % 1;
      const dx = (hash(j, index, 20) - .5) * width * (1 + flow * .3);
      const color = flow < .25 ? 0xc8edda : flow < .48 ? 0x9fdfce : 0x6ccabd;
      return craft(x + dx, low + .108 + (1 - flow) ** 5 * hash(j, 8) * .6, z + .5 + flow * 1.65,
        .11 + .89 * hash(j, 74), .024, .063 + (1 - flow) * .078, color, 'water', 'dressed', .12 * Math.sin(j));
    }) }));
  const sparkle = Array.from({ length: 72 }, (_, i) => {
    const px = (hash(i, 2, 53) - .5) * 25, pz = -7.9 + hash(i, 4, 81) * 19.0;
    const shift = Math.sin(seconds * 1.9 + i * 1.3), scale = .7 + shift * .29;
    return craft(px + shift * .35, springLake.level + .042, pz, (.35 + hash(i, 6) * 1.3) * scale, .01,
      .034, i % 9 === 0 ? foam : i % 2 ? 0x6dcebb : 0x42b4a6, 'water', undefined, .11 * Math.sin(i));
  });
  return [...streams, ...eddies, { id: 'spring-lake-shimmer', x: 0, y: springLake.level + .08, z: 1.6, boxes: sparkle }];
}
