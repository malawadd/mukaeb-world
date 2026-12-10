import { LEVEL } from '../world';

export type Stone = {
  x: number; y: number; z: number;
  w: number; h: number; d: number; color: number; glow?: boolean;
};
export type Cut = { x: number; z: number; width: number; depth: number; stones: Stone[] };
export type GroundMark = { x: number; z: number; w: number; d: number; color: number; angle?: number };

export const sand = 0xd6a779;
export const teal = 0x0d5876;
export const inlay = 0x119994;
export const ochre = 0x8f533b;
export const amber = 0xffcb68;
export const pale = 0xf1d0a1;

const stone = (x: number, y: number, z: number, w: number, h: number, d: number, color: number, glow = false): Stone =>
  ({ x, y, z, w, h, d, color, glow });

function cut(x: number, z: number, width: number, depth: number, pieces: Stone[]): Cut {
  return { x, z, width, depth, stones: pieces.map((shape) => ({ ...shape, x: shape.x + x, z: shape.z + z })) };
}

export const pedestal = cut(LEVEL.pickup.x, LEVEL.pickup.z, 2.24, 1.97, [
  stone(0, 0, 0, 2.24, .21, 1.97, 0xad755e),
  stone(0, .21, 0, 1.67, .19, 1.55, pale),
  stone(0, .40, 0, 1.08, .52, 1.07, 0xb37b5d),
  stone(0, .48, .53, .59, .26, .03, teal),
  stone(0, .92, 0, 1.40, .11, 1.38, teal),
  stone(0, 1.03, 0, 1.20, .07, 1.18, amber),
  stone(0, 1.10, 0, .98, .04, .96, 0x50382f),
]);

export const receiver = cut(LEVEL.socket.x, LEVEL.socket.z, 1.76, 1.66, [
  stone(0, 0, 0, 1.76, .18, 1.66, 0xa96946),
  stone(0, .18, 0, 1.38, .28, 1.29, inlay),
  stone(0, .46, 0, 1.22, .11, 1.20, teal),
  stone(-.46, .57, 0, .13, .15, 1.1, pale),
  stone(.46, .57, 0, .13, .15, 1.1, pale),
  stone(0, .57, -.49, 1.01, .15, .13, pale),
  stone(0, .29, .65, .54, .10, .035, amber),
]);

const { x: gateX, z: gateZ, width: gateWidth } = LEVEL.gate;
export const entrance = cut(gateX, gateZ, gateWidth + 1.9, 1.54, [
  stone(-2.40, 0, 0, .73, 3.78, 1.4, 0xa36d50), stone(2.40, 0, 0, .73, 3.78, 1.4, 0xa36d50),
  stone(-2.40, 0, 0, .95, .24, 1.54, 0xbc8061), stone(2.40, 0, 0, .95, .24, 1.54, 0xbc8061),
  stone(-2.40, .62, .72, .26, 2.87, .07, teal), stone(2.40, .62, .72, .26, 2.87, .07, teal),
  stone(-2.03, 2.86, 0, .78, .72, 1.44, 0xc48c65), stone(2.03, 2.86, 0, .78, .72, 1.44, 0xc48c65),
  stone(0, 3.63, 0, 5.85, .27, 1.41, pale),
  stone(0, 3.9, 0, 5.34, .29, 1.29, teal),
  stone(0, 4.19, 0, 5.67, .26, 1.46, 0xe5bc86),
  stone(0, 4.45, 0, 2.85, .32, 1.1, 0xc28a60),
  stone(0, 4.77, 0, 1.92, .2, 1.04, pale),
  stone(0, 4.1, .73, .67, .67, .16, teal),
]);

export const gate = cut(gateX, gateZ, gateWidth, .57, [
  stone(-.98, .1, 0, 1.94, 3.55, .50, 0x108d94),
  stone(.98, .1, 0, 1.94, 3.55, .50, 0x11778c),
  stone(0, .27, .26, 3.83, .09, .035, 0x5b8580),
  stone(0, 3.35, .26, 3.83, .09, .035, 0x5b8580),
  stone(0, .37, .28, .065, 2.95, .025, 0x123d3c),
  stone(-1.58, .33, .27, .08, 2.99, .035, 0x438182),
  stone(1.58, .33, .27, .08, 2.99, .035, 0x438182),
]);

export const overlook = cut(LEVEL.overlook.x, LEVEL.overlook.z, 4.9, 2.17, [
  stone(0, -.02, 0, 4.9, .10, 2.17, 0xc6996c),
  stone(0, .08, 0, 3.88, .12, 1.63, pale),
  stone(0, .18, -.80, 3.88, .10, .06, inlay),
  stone(-1.9, .18, 0, .08, .1, 1.62, inlay),
  stone(1.9, .18, 0, .08, .1, 1.62, inlay),
]);

function pennant(color: number) {
  return [
    stone(0, 2.41, .77, 1.35, .08, .09, amber),
    stone(0, .97, .76, 1.04, 1.45, .06, color),
    stone(0, .79, .76, .72, .18, .06, color),
    stone(0, .64, .76, .34, .15, .06, color),
    stone(0, 2.14, .80, 1.04, .075, .03, pale),
    stone(0, 1.34, .80, .13, .53, .03, amber),
    stone(0, 1.48, .81, .44, .22, .03, amber),
  ];
}

const walls = LEVEL.blocks.filter((block) => block.kind === 'wall').flatMap(({ x, z, width, depth, height }) => {
  const count = Math.ceil(width / 2.8);
  const unit = width / count;
  return Array.from({ length: count }, (_, i) => cut(x - width / 2 + unit * (i + .5), z, unit, depth, [
    stone(0, 0, 0, unit, height, depth, i % 2 === 0 ? 0xba805d : 0xc68c66),
    stone(0, 0, .01, unit, .27, depth + .1, 0xa66c50),
    stone(0, 2.15, .04, unit, .12, depth + .09, inlay),
    stone(0, 2.58, .05, unit, .18, depth + .15, 0xe6b982),
    stone(0, 2.76, .01, unit - .045, .15, depth + .10, pale),
    stone(i % 2 ? -.73 : .41, .7, .601, .07, 1.29, .027, 0xa56e50),
    stone(0, 1.11, .61, unit - .10, .055, .025, 0xb27c58),
    ...(i % 2 ? pennant(Math.abs(x - width / 2 + unit * (i + .5) - gateX) < 6 ? 0x117889 : 0xb53e3d) : []),
  ]));
});

function terrace(x: number, z: number, w: number, d: number, h: number, variant: number): Cut {
  const offset = (variant - .5) * w * .29;
  return cut(x, z, w, d, [
    stone(0, 0, 0, w, h * .25, d, 0xa86d50),
    stone(0, h * .25, 0, w, h * .31, d, 0xb87854),
    stone(offset * .12, h * .56, 0, w * .96, h * .08, d * .98, 0xd3986a),
    stone(offset, h * .64, -d * .065, w * .71, h * .22, d * .83, 0xc2825a),
    stone(offset, h * .86, -d * .10, w * .67, h * .14, d * .72, 0xe0ac7b),
    stone(-w * .23, h * .04, d * .497, w * .035, h * .45, .035, 0xa46b4e),
    stone(w * .26, h * .07, d * .499, w * .018, h * .26, .021, 0x985c43),
  ]);
}

const cliffs = LEVEL.blocks.filter((block) => block.kind === 'cliff').map(({ x, z, width, depth, height }, i) =>
  terrace(x, z, width, depth, height, i % 2));
const pillars = LEVEL.blocks.filter((block) => block.kind === 'pillar').map(({ x, z, width, depth, height }) =>
  cut(x, z, width, depth, [
    stone(0, 0, 0, width + .19, .17, depth + .19, 0xa46c50),
    stone(0, .17, 0, width, height - .17, depth, 0xbd8965),
    stone(0, height * .54, depth * .50, width * .54, height * .27, .045, teal),
    stone(0, height * .59, depth * .524, width * .12, height * .17, .035, amber),
    stone(0, height, 0, width + .105, .13, depth + .1, pale),
    stone(0, height + .13, 0, width * .68, .11, depth * .66, inlay),
  ]));

const guideDais = cut(LEVEL.guide.x, LEVEL.guide.z, 2.9, 2.6, [
  stone(0, -.04, 0, 2.9, .1, 2.6, 0xc0976e),
  stone(0, .04, 0, 2.54, .05, 2.28, 0xe1b888),
  stone(0, .077, 1.12, 2.27, .031, .10, inlay),
  stone(-1.17, .077, 0, .10, .031, 2.15, inlay),
  stone(1.17, .077, 0, .10, .031, 2.15, inlay),
]);

function scrub(x: number, z: number, size: number): Cut {
  return cut(x, z, size * 1.5, size, [
    stone(0, 0, 0, size, size * .36, size * .7, 0x358461),
    stone(size * .12, size * .36, 0, size * .52, size * .38, size * .6, 0x63ac54),
    stone(-size * .55, 0, size * .12, size * .42, size * .20, size * .43, 0x97bb5c),
    stone(-size * .37, size * .16, 0, size * .25, size * .42, size * .28, 0x479a61),
    stone(size * .48, .01, size * .15, size * .38, size * .29, size * .52, 0xa6c644),
    stone(size * .48, size * .31, size * .15, size * .18, size * .14, size * .18, amber),
    stone(0, size * .72, -.025, size * .24, size * .20, size * .24, 0xff6160),
  ]);
}

const brush = [
  scrub(-9.5, 7.6, .66), scrub(-11.4, 9, .47), scrub(-8.8, 10.4, .41), scrub(-8.12, 12.7, .6),
  scrub(7.7, 8.7, .67), scrub(9.9, 7.1, .46), scrub(12, 5.92, .4), scrub(8.8, 0, .55),
  scrub(-8.5, .8, .48), scrub(-9.1, -3.4, .69), scrub(-10.5, -10, .53), scrub(9.4, -10.2, .51),
];

export const terrain = [...walls, ...cliffs, ...pillars, guideDais, pedestal, receiver, overlook, ...brush];

export const horizon = [
  terrace(-18, -20, 14, 6, 5.2, 1), terrace(18, -19, 15, 5, 4.1, 0),
  terrace(-11, -27, 14, 9, 8, 1), terrace(2, -31, 17, 9, 4.1, 0),
  terrace(21, -28, 15, 7, 9.3, 1), terrace(34, -29, 19, 8, 6.6, 0),
  terrace(-32, -18, 16, 11, 7.3, 1), terrace(25, -8, 14, 10, 4.4, 0),
  terrace(-23, 2, 14, 10, 5.8, 1), terrace(25, 9, 15, 9, 3.2, 0),
];

export const saltbeds = [
  cut(2.4, -19.3, 11.6, 4.3, [
    stone(0, -.21, 0, 11.6, .09, 3.9, 0xb7916d),
    stone(-1.65, -.12, .25, 7.6, .05, 2.75, 0xafaaa0),
    stone(2.0, -.115, -.72, 7.1, .046, 2.23, 0xb2b5a5),
    stone(1.78, -.063, -.51, 5.1, .025, 1.91, 0xb7bfb4),
    stone(-2.85, -.065, .13, 4.6, .026, 1.32, 0xaab7ac),
    stone(-1.93, -.035, -.77, 3.12, .032, .56, 0xc9c8b7),
    stone(3.31, -.035, -.42, 1.55, .035, 1.4, 0xc4ccb9),
    stone(.08, -.056, .92, 2.69, .035, .46, 0xc9c9b2),
  ]),
  cut(3.2, -24.1, 10.8, 4.2, [
    stone(0, -.24, 0, 10.8, .075, 4.04, 0xbe9a7b),
    stone(-.7, -.16, .07, 8.22, .032, 3.03, 0xc3b6a1),
    stone(.43, -.125, .49, 7.45, .022, 1.17, 0xc8c3af),
    stone(-1.44, -.127, -.76, 5.54, .022, 1.2, 0xbdbfad),
    stone(-1.85, -.10, -.68, 3.35, .019, .58, 0xc9c4af),
  ]),
  terrace(-6.5, -17.1, 3.62, 2.66, 1.98, 1),
  terrace(9.7, -17.34, 4.48, 2.82, 2.25, 0),
];

export const groundMarks: GroundMark[] = [];
let seed = 48271;
const grain = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

for (let i = 0; i < 286; i++) {
  const width = .025 + grain() ** 3 * .4;
  groundMarks.push({
    x: (grain() - .5) * 25.8, z: (grain() - .5) * 27.8, w: width,
    d: .025 + grain() * width * .56, color: [0xd0a277, 0xcca075, 0xdfb387, 0xc8956b, 0xe4b88c][i % 5],
  });
}

for (const [x, z, w, d] of [[-3.2, 8.1, 3.9, .65], [-.8, 5.3, 3.1, .4], [.2, 2.7, 3.2, .5],
  [1.58, -.1, 4.1, .46], [1, -2.4, 2.8, .55], [.81, -4.5, 3.38, .59]]) {
  groundMarks.push({ x, z, w, d, angle: -.14, color: 0xe3b98d });
  groundMarks.push({ x: x - .15, z: z + .36, w: w * .76, d: .11, angle: -.14, color: 0xe7bf97 });
}

for (const [x, z] of [[5.8, 4.67], [-6.6, 6.6], [3.94, -4.33], [1, -5.5], [1, -8.6], [1, -10.5]]) {
  groundMarks.push({ x: x - .57, z, w: .18, d: .18, angle: .7854, color: inlay });
  groundMarks.push({ x: x + .57, z, w: .18, d: .18, angle: .7854, color: inlay });
  groundMarks.push({ x, z, w: .29, d: .29, angle: .7854, color: 0x977c5b });
}

export function groundCanvas() {
  const surface = document.createElement('canvas');
  surface.width = surface.height = 1024;
  const context = surface.getContext('2d');
  if (!context) throw new Error('Canvas 2D unavailable');
  context.fillStyle = colorCss(sand);
  context.fillRect(0, 0, surface.width, surface.height);
  context.scale(surface.width / LEVEL.ground.width, surface.height / LEVEL.ground.depth);
  context.translate(LEVEL.ground.width / 2, LEVEL.ground.depth / 2);
  for (const { x, z, w, d, color, angle } of groundMarks) {
    context.save();
    context.translate(x, z);
    if (angle) context.rotate(angle);
    context.fillStyle = colorCss(color);
    context.fillRect(-w / 2, -d / 2, w, d);
    context.restore();
  }
  return surface;
}

function colorCss(value: number) {
  return `#${value.toString(16).padStart(6, '0')}`;
}
