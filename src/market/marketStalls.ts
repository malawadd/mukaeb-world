import { placeBoxes, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { lantern, packedGoods, shadeCanopy } from '../free-roam/renderers/spineKit';
import { colors, craft, pottery } from '../free-roam/renderers/storybookKit';
import { marketDefinition } from './protocol';

const { pale, terra, salt, darkStone, grout, oldTimber, wood, glaze, deepGlaze, warmGlaze, lamp } = colors;
const { glasswind, windscar, stall, bank, rack, faucet } = marketDefinition.positions;
const mintCloth = 0x3c5367;
const mintCopper = 0xdca363;
const mintGlass = 0x76b8a7;
const mintSignX = faucet.x + 1.54;

function rug(x: number, z: number, w: number, d: number, cloth: number, trim: number): CubeArt[] {
  return [
    craft(x, .039, z, w, .02, d, shade(cloth, .63), 'cloth', 'dressed'),
    craft(x, .061, z, w - .17, .012, d - .18, cloth, 'cloth', 'dressed'),
    ...[-1, 1].flatMap((side) => [
      craft(x, .077, z + side * (d / 2 - .21), w - .26, .008, .061, trim, 'cloth'),
      craft(x + side * (w / 2 - .22), .077, z, .064, .013, d - .28, trim, 'cloth'),
    ]),
    ...[-1, 0, 1].map((i) => craft(x + i * w * .24, .084, z, .37, .014, .37, trim, 'cloth', 'dressed', Math.PI / 4)),
  ];
}

function sail(x: number, z: number, w: number, d: number, h: number, tone: number, trim: number) {
  const parts: CubeArt[] = [];
  for (let i = 0; i < 9; i++) {
    const offset = (i - 4) * w / 9;
    const stripe = i % 4 === 1 || i % 4 === 2;
    const base = stripe ? tone : trim;
    const sag = (1 - Math.abs(i - 4) / 4) * .14;
    parts.push({ ...craft(x + offset, h - sag, z, w / 9 + .012, .065, d, shade(base, .96 + i * .012), 'cloth'), riseZ: -.43 });
    parts.push(craft(x + offset, h - .39 - sag, z + d / 2 - .012, w / 9 + .023, i % 2 ? .20 : .245, .071, base,
      'cloth', 'dressed'));
  }
  for (const side of [-1, 1]) {
    const px = x + side * (w / 2 - .18);
    parts.push(craft(px, .02, z + d * .39, .14, h - .07, .15, oldTimber, 'timber'));
    parts.push(craft(px, .03, z + d * .39, .31, .32, .30, grout, 'stone', 'dressed'));
    parts.push(craft(px, h - .28, z + d * .39, .27, .28, .25, lamp, 'lamp', 'dressed'));
    parts.push(craft(px, .02, z - d * .43, .16, h + .19, .17, oldTimber, 'timber'));
  }
  return parts;
}

function shelf(x: number, z: number, w: number, tone: number) {
  return [
    craft(x, .12, z - .38, w, 1.94, .16, 0x4c413e, 'timber'),
    ...[-1, 1].map((side) => craft(x + side * (w * .5 - .06), .1, z, .16, 2.04, .71, tone, 'timber')),
    ...[.31, .91, 1.49, 2.10].flatMap((y) => [
      craft(x, y, z, w + .12, .11, .75, wood, 'timber'),
      craft(x, y - .012, z + .396, w, .16, .035, tone, 'timber'),
    ]),
  ];
}

function counter(x: number, z: number, w: number, tone: number, trim: number) {
  return [
    craft(x, 0, z, w, .76, .83, oldTimber, 'timber', 'dressed'),
    craft(x, .72, z, w + .16, .11, .99, wood, 'timber', 'dressed'),
    craft(x, .29, z + .439, w - .29, .46, .042, tone, 'cloth'),
    craft(x, .32, z + .473, w - .37, .047, .035, trim, 'tile'),
    ...[-1, 0, 1].map((i) => craft(x + i * w * .26, .49, z + .473, .20, .138, .039, trim, 'tile', 'dressed')),
  ];
}

function cutStone(x: number, y: number, z: number, c: number, w: number) {
  return craft(x, y, z, w, .34, w * .78, c, 'salt', 'outcrop');
}

function cargoBox(x: number, y: number, z: number, scale: number, tone: number) {
  const size = scale;
  return [
    craft(x, y, z, size, size * .91, size * .86, shade(wood, 1.02), 'timber', 'dressed'),
    craft(x, y + size * .90, z, size * 1.06, size * .12, size * .93, oldTimber, 'timber', 'dressed'),
    ...[.21, .67].map((lift) => craft(x, y + size * lift, z + size * .445, size, size * .115, size * .029, tone, 'tile')),
    craft(x, y + size * .28, z + size * .46, size * .20, size * .25, size * .04, pale, 'cloth', 'dressed'),
  ];
}

const outfitter = [
  ...rug(glasswind.x, glasswind.z + .17, 3.72, 2.22, 0x488e87, pale),
  ...sail(glasswind.x, glasswind.z - 2.23, 4.56, 2.72, 3.69, glaze, pale),
  ...shelf(glasswind.x - .11, glasswind.z - 2.39, 3.13, deepGlaze),
  ...pottery(glasswind.x - 1.25, 1.03, glasswind.z - 2.21, .43, warmGlaze),
  ...pottery(glasswind.x + 1.08, 1.60, glasswind.z - 2.44, .39, 0x7ba99a),
  ...pottery(glasswind.x + 1.99, .04, glasswind.z - 1.5, .68, 0x47948d),
  craft(glasswind.x, 2.75, glasswind.z - 1.02, 1.25, .59, .11, deepGlaze, 'tile', 'dressed'),
  craft(glasswind.x, 2.90, glasswind.z - .944, .35, .32, .043, 0x8dcbba, 'tile', 'dressed'),
  ...[-1, 1].map((side) => craft(glasswind.x + side * .33, 2.94, glasswind.z - .945, .13, .22, .041, pale, 'tile', 'dressed')),
];

const provisioner = [
  ...rug(windscar.x, windscar.z, 3.92, 2.07, 0xb56e4c, 0xebc788),
  ...sail(windscar.x, windscar.z - 2.16, 4.67, 2.89, 3.44, 0xc58050, 0xe0b479),
  ...counter(windscar.x, windscar.z - 1.87, 3.42, 0x995e42, pale),
  ...cargoBox(windscar.x - .83, .845, windscar.z - 1.91, .63, 0xc29150),
  ...cargoBox(windscar.x + 1.82, .025, windscar.z - 1.28, .55, terra),
  ...[-1, 0, 1].map((i) => cutStone(windscar.x + .49 + i * .29, .835 + (i % 2) * .06, windscar.z - 1.8 + i * .12, i % 2 ? salt : pale, .32)),
  craft(windscar.x, 2.65, windscar.z - .72, 1.33, .56, .12, 0x815039, 'timber', 'dressed'),
  ...[-1, 0, 1].map((i) => craft(windscar.x + i * .25, 2.82 + .08 * (1 - Math.abs(i)), windscar.z - .647, .17, .15, .042, lamp, 'tile', 'dressed')),
];

const bazaarStall = [
  ...rug(stall.x, stall.z - .48, 4.75, 3.39, 0x876788, pale),
  ...shadeCanopy(stall.x, .032, stall.z - 1.32, 4.87, 3.16, 0x9e789b, 3.36),
  ...counter(stall.x, stall.z - 1.61, 3.48, 0x6a526e, 0xd0acbf),
  ...pottery(stall.x - 1.23, .844, stall.z - 1.65, .50, 0xc999c5),
  ...pottery(stall.x + 1.26, .844, stall.z - 1.65, .53, terra),
  ...[-1, 0, 1].map((i) => craft(stall.x + .32 + i * .20, .84 + .04 * i, stall.z - 1.57, .42, .078, .51, 0xcfa7a4 + i * 0x06030a, 'cloth', 'dressed', .12 * i)),
  craft(stall.x + 1.6, 1.38, stall.z - .82, .13, .97, .13, oldTimber, 'timber'),
  craft(stall.x + 1.6, 1.94, stall.z - .726, .81, .53, .13, 0x664a66, 'tile', 'dressed'),
  craft(stall.x + 1.6, 2.014, stall.z - .635, .32, .24, .054, 0xe6bd8c, 'tile', 'dressed'),
];

const bankCounter = [
  ...rug(bank.x, bank.z - .35, 4.38, 2.55, deepGlaze, 0xe4bd77),
  craft(bank.x, .02, bank.z - 1.16, 3.18, .79, .64, shade(pale, .82), 'stone', 'dressed'),
  craft(bank.x, .79, bank.z - 1.16, 3.36, .14, .79, 0xe5bb8a, 'stone', 'dressed'),
  craft(bank.x, .37, bank.z - .823, 2.58, .25, .05, deepGlaze, 'tile', 'dressed'),
  ...[-1, 0, 1].map((i) => craft(bank.x + i * .65, .415, bank.z - .785, .29, .15, .045, 0xefb76c, 'tile', 'dressed')),
  ...[-1, 1].map((i) => craft(bank.x + i * 1.11, .924, bank.z - 1.16, .34, .07, .29, i > 0 ? 0x69b9ac : lamp, 'tile', 'dressed')),
];

const freightShed = [
  ...rug(rack.x, rack.z + 1.2, 4.9, 2.39, 0x826a56, 0xbca36b),
  ...sail(rack.x, rack.z + 1.69, 5.09, 2.38, 3.75, 0x85875d, 0xd4b97d),
  ...shelf(rack.x + .18, rack.z + 1.57, 3.41, 0x676444),
  ...cargoBox(rack.x + 1.17, .42, rack.z + 1.64, .69, 0xbc8c5b),
  ...cargoBox(rack.x - 1.09, 1.6, rack.z + 1.65, .52, 0xaaa276),
  ...packedGoods(rack.x - 2.21, .02, rack.z + 1.21, 0x919b75),
  ...lantern(rack.x + 2.09, .04, rack.z + .49, .80, true),
  craft(rack.x - 2.01, .21, rack.z - .15, .19, 2.34, .14, oldTimber, 'timber'),
  craft(rack.x - 2.01, 1.16, rack.z - .10, 1.03, .89, .15, darkStone, 'timber', 'dressed'),
  ...[1.29, 1.49, 1.70, 1.90].map((y, i) => craft(rack.x - 2.03 + .06 * (i % 2), y, rack.z, .69 - .056 * i, .044, .022, pale, 'tile', 'dressed')),
];

function coinSign(x: number, y: number, z: number, color: number, side: number) {
  return [
    ...[.52, .83, 1, .83, .52].map((width, row) => craft(x, y + row * .094, z,
      .46 * width, .096, .05, color, 'tile')),
    craft(x, y + .128, z + side * .034, .20, .20, .029, shade(color, .61), 'tile'),
    craft(x, y + .185, z + side * .053, .09, .09, .025, pale, 'tile'),
  ];
}

function coinPile(x: number, z: number, count: number, color: number) {
  return Array.from({ length: count }, (_, index) => craft(x + (index % 3 - 1) * .027, .836 + index * .045,
    z, .31, .040, .30, shade(color, .76 + (index % 2) * .22), 'tile', 'dressed'));
}

const mintStall = (() => {
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, { ...faucet, y: 0, yaw: -Math.PI / 2 }, [
    ...rug(0, .23, 3.71, 2.30, 0x547483, 0xe4bf82),
    ...sail(0, -1.80, 3.94, 1.94, 3.40, mintCloth, 0xdab984),
    ...counter(0, -1.64, 3.38, mintCloth, mintCopper),
    craft(0, .822, -1.60, 2.39, .026, .62, 0x333f4b, 'tile', 'dressed'),
    ...coinPile(-.84, -1.55, 5, mintCopper),
    ...coinPile(-.46, -1.71, 3, mintCopper),
    ...coinPile(.48, -1.54, 4, mintGlass),
    ...coinPile(.83, -1.68, 3, mintGlass),
    craft(0, .85, -1.77, .08, .57, .10, oldTimber, 'timber'),
    craft(0, 1.30, -1.75, .72, .033, .075, mintCopper, 'tile'),
    ...[-1, 1].flatMap((side) => [
      craft(side * .31, 1.20, -1.75, .029, .098, .033, mintCopper, 'tile'),
      craft(side * .31, 1.154, -1.75, .28, .06, .23, mintCopper, 'tile', 'dressed'),
    ]),
    ...pottery(-1.56, .034, -1.11, .53, 0x567c88),
  ]);
  placeBoxes(boxes, { x: mintSignX, y: 0, z: faucet.z, yaw: -.58 }, [
    ...[-1, 1].map((side) => craft(side * .53, 3.18, 0, .12, .98, .12, oldTimber, 'timber')),
    craft(0, 3.52, 0, 1.53, .73, .12, shade(mintCloth, .67), 'timber', 'dressed'),
    craft(0, 4.19, 0, .066, .28, .066, oldTimber, 'timber'),
    ...[-1, 1].flatMap((side) => [
      craft(0, 3.56, side * .072, 1.35, .64, .046, mintCloth, 'tile', 'dressed'),
      ...coinSign(-.30, 3.65, side * .104, mintCopper, side),
      ...coinSign(.30, 3.65, side * .104, mintGlass, side),
    ]),
  ]);
  return boxes;
})();

export function mintWeatherVane(seconds: number) {
  const boxes: CubeArt[] = [];
  const yaw = -.52 + Math.sin(seconds * 1.55) * .45;
  placeBoxes(boxes, { x: mintSignX, y: 4.39, z: faucet.z, yaw }, [
    ...coinSign(0, 0, 0, 0xf5bd65, 1),
    craft(0, .133, -.043, .20, .20, .031, shade(mintCopper, .64), 'tile'),
    craft(0, .190, -.064, .09, .09, .025, pale, 'tile'),
  ]);
  return boxes;
}

export const marketStalls = [
  { ...glasswind, z: glasswind.z -.83, boxes: outfitter },
  { ...windscar, z: windscar.z -.68, boxes: provisioner },
  { ...bank, z: bank.z -.60, boxes: bankCounter },
  { ...stall, z: stall.z -.59, boxes: bazaarStall },
  { ...rack, z: rack.z - .2, boxes: freightShed },
  { ...faucet, z: faucet.z -.24, boxes: mintStall },
];

export const supplyCrates = [
  ...cargoBox(glasswind.x - .26, .42, glasswind.z - 2.23, .68, 0x54a391),
  ...cargoBox(glasswind.x + .43, 1.02, glasswind.z - 2.19, .52, 0x54a391),
  ...cargoBox(rack.x -.21, .422, rack.z + 1.33, .70, 0x54a391),
];
