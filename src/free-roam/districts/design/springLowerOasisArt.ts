import { hash, shade, type CubeArt } from '../../renderers/cubeArt';
import { lantern, shadeCanopy } from '../../renderers/spineKit';
import { colors as c, craft, pottery, type PropGroup } from '../../renderers/storybookKit';
import { groundHeight } from '../../sim/terrain';
import {
  lowerOasisBanks, lowerOasisCourt, lowerOasisGate, lowerOasisGatePiers, lowerOasisHalls,
  lowerOasisPalms, lowerOasisPath, lowerOasisPavilion, lowerOasisPavilionPiers, lowerOasisPool, lowerOasisSpillwayLink, lowerOasisWaterInlet,
} from '../../sim/springLowerOasisLayout';
import type { Monument, Point } from '../../sim/types';

const limestone = 0xe3c69e, ochre = 0xc39a70, clay = 0xa56e53;
const moss = 0x5a774b, olive = 0x75944e, fresh = 0x9ab664;
const deep = 0x246a71, clear = 0x4eaaa1, foam = 0xb9e3cb;

function basinPool(): PropGroup {
  const { x, y, z, w, d, rim } = lowerOasisPool;
  const boxes = [craft(x, y, z, w, rim - y - .28, d, ochre, 'brick', 'dressed'),
    craft(x, rim - .32, z, w + .08, .13, d + .08, c.grout, 'stone', 'dressed'),
    craft(x, rim - .19, z, w - .04, .11, d - .06, limestone, 'stone', 'dressed'),
    craft(x, rim -.077, z, w - .5, .025, d - .49, clear, 'water', 'dressed'),
    craft(x + .68, rim -.049, z - .21, w - 2.75, .022, d - 2.54, deep, 'water', 'outcrop')];
  for (const side of [-1, 1]) {
    boxes.push(craft(x, rim - .070, z + side * (d / 2 - .16), w * .80, .125, .27, limestone, 'stone', 'dressed'),
      craft(x + side * (w / 2 - .15), rim - .068, z, .269, .125, d * .8, limestone, 'stone', 'dressed'));
    for (const end of [-1, 1]) {
      boxes.push(craft(x + side * w * .445, rim -.064, z + end * d * .445, 1.22, .127, .265, limestone, 'stone', 'dressed', side * end * Math.PI / 5));
    }
  }
  for (let mark = 0; mark < 12; mark++) {
    const offsetX = (hash(mark, 27) - .5) * 8.85, offsetZ = (hash(mark, 41) - .5) * 5.6;
    boxes.push(craft(x + offsetX, rim -.023, z + offsetZ, .82 + hash(mark, 71) * 1.8, .013, .048 + hash(mark, 33) * .033,
      mark % 3 ? 0x81c3b0 : foam, 'water', 'dressed', .14));
  }
  const source = lowerOasisWaterInlet;
  boxes.push(craft(source.x - .58, source.y - .18, source.z, 1.91, .23, 1.35, c.grout, 'stone', 'dressed'),
    craft(source.x - .49, source.y + .054, source.z, 1.78, .045, .75, clear, 'water', 'dressed'),
    craft(source.x + .47, rim - .004, source.z, 1.24, .025, 1.21, foam, 'water', 'dressed'));
  return { id: 'lower-oasis-public-basin', x, y: rim, z, boxes };
}

function bankWall(bank: Monument): PropGroup {
  const { id, x, y, z, w, d, h, color } = bank;
  const top = y + h;
  const planter = id.includes('terrace');
  const boxes = [craft(x, y, z, w, h - .13, d, color, 'brick', 'dressed'),
    craft(x, top - .56, z, w + .045, .108, d + .06, clay, 'brick', 'dressed'),
    craft(x, top - .17, z, w + .08, .165, d + .083, limestone, 'stone', 'dressed')];
  if (planter) {
    boxes.push(craft(x, top + .011, z, w - .25, .07, d - .23, 0x786b48, 'stone', 'dressed'));
    for (const sign of [-1, 1]) {
      boxes.push(craft(x + sign * w * .23, top + .115, z + sign * d * .16,
        w * .43, .53, d * .55, sign > 0 ? olive : moss, 'cloth', 'outcrop', sign * .34));
    }
  }
  return { id, x, y, z, boxes };
}

export function paintSpringPalm(tree: Monument, index: number): PropGroup {
  const { id, x, y, z, h, color } = tree, top = y + h;
  const boxes = [craft(x, y, z, .44, h - .85, .45, color, 'timber', 'outcrop'),
    craft(x + .036, top - .91, z, .5, .99, .48, shade(color, 1.14), 'timber', 'outcrop'),
    craft(x + .021, top - .07, z, .86, .42, .75, olive, 'cloth', 'outcrop')];
  const scale = h * .19;
  for (let branch = 0; branch < 7; branch++) {
    const angle = branch * .8976 + hash(index, 9) * .68;
    const dx = Math.sin(angle), dz = Math.cos(angle);
    const low = top + .14 + .09 * (branch % 3);
    const length = (1.25 + hash(branch, index, 15) * .56) * scale;
    boxes.push({ ...craft(x + dx * length * .43, low, z + dz * length * .43, .46 * scale, .165, length,
      branch % 2 ? olive : moss, 'cloth', 'dressed', angle), riseZ: -.16 });
    boxes.push({ ...craft(x + dx * length * .95, low - .24, z + dz * length * .95, .29 * scale, .13, length * .48,
      branch % 2 ? fresh : olive, 'cloth', 'outcrop', angle + .075), riseZ: -.43 });
  }
  return { id, x, y: top - .85, z, boxes };
}

function inletHouse(hall: Monument): PropGroup {
  const { id, x, y, z, w, d, h, color } = hall;
  const top = y + h, tower = id.includes('tower');
  const cap = tower ? c.glaze : 0x9d8751;
  const front = z + d / 2;
  return { id, x, y, z, boxes: [
    ...bankWall(hall).boxes,
    craft(x, top, z, w + .49, .28, d + .42, c.deepGlaze, 'tile', 'dressed'),
    craft(x, top + .23, z, w * .82, .235, d * .83, cap, 'tile', 'dressed'),
    craft(x, tower ? top - 2.2 : y + .39, front + .02, tower ? 1.69 : 1.18, tower ? 1.46 : 1.94, .059, c.lintel, 'brick', 'dressed'),
    ...[-1, 1].map((side) => craft(x + side * (tower ? .52 : .68), tower ? top - 2.25 : y + .33, front + .064,
      .17, tower ? 1.61 : 2.09, .197, limestone, 'stone', 'dressed')),
    craft(x + w * .3, top + .464, z - d * .26, .32, tower ? .83 : .42, .37, c.deepGlaze, 'tile', 'dressed'),
  ] };
}

function arrivalGate(): PropGroup {
  const { x, y, z, opening } = lowerOasisGate;
  const top = Math.max(...lowerOasisGatePiers.map((pier) => pier.y + pier.h));
  return { id: 'lower-oasis-road-gate', x, y, z, boxes: [
    ...lowerOasisGatePiers.flatMap((pier) => bankWall(pier).boxes),
    craft(x, top - .29, z, 1.47, .61, opening + 1.36, c.sandstone, 'brick', 'dressed'),
    craft(x, top + .27, z, 1.61, .16, opening + 1.49, limestone, 'stone', 'dressed'),
    craft(x - .75, top - .19, z, .072, .34, opening - .81, c.deepGlaze, 'tile', 'dressed'),
    ...[-1, 1].map((side) => craft(x - .79, top - .106, z + side * 1.06, .046, .125, .45, c.warmGlaze, 'tile')),
  ] };
}

function shadeCourt(): PropGroup {
  const { x, z, w, d, roof } = lowerOasisPavilion;
  const base = groundHeight(x, z);
  const boxes = lowerOasisPavilionPiers.flatMap((pier) => [craft(pier.x, pier.y, pier.z, pier.w, pier.h, pier.d, pier.color, 'brick', 'dressed'),
    craft(pier.x, roof - .29, pier.z, .61, .28, .68, clay, 'brick', 'dressed')]);
  boxes.push(...shadeCanopy(x, roof - 3.2, z, w + .34, d + .39, moss, 3.35).filter(({ finish }) => finish === 'cloth'),
    craft(x, roof - .20, z - d * .42, w + .21, .25, .19, c.oldTimber, 'timber'),
    craft(x, roof - .20, z + d * .42, w + .21, .25, .19, c.oldTimber, 'timber'),
    craft(x + 1.71, base + .018, z + .52, 2.29, .36, .44, c.oldTimber, 'timber', 'dressed'),
    ...pottery(x - 2.72, groundHeight(x - 2.72, z - .72), z - .72, .83, c.warmGlaze));
  return { id: 'lower-oasis-shade-court', x, y: base, z, cutaway: { width: w, depth: d, bottom: roof }, boxes };
}

function pathPaving(id: string, path: readonly Point[], broadSteps: number): PropGroup[] {
  return path.slice(1).map((to, index) => {
    const from = path[index];
    const dx = to.x - from.x, dz = to.z - from.z, distance = Math.hypot(dx, dz), tiles = Math.ceil(distance / 1.12);
    const yaw = Math.atan2(dx, dz);
    const cx = (from.x + to.x) * .5, cz = (from.z + to.z) * .5;
    const broad = index < broadSteps;
    return { id: `${id}-${index}`, x: cx, y: groundHeight(cx, cz), z: cz,
      boxes: Array.from({ length: tiles }, (_, tile) => {
        const px = from.x + (tile + .5) / tiles * dx, pz = from.z + (tile + .5) / tiles * dz;
        return craft(px, groundHeight(px, pz) + .056, pz, broad ? 2.16 : 1.38, .058, distance / tiles - .058,
          shade(broad ? ochre : limestone, .9 + hash(index, tile, 75) * .14), 'stone', 'dressed', yaw);
      }) };
  });
}

function pavedCourt(): PropGroup {
  const { x, z, w, d } = lowerOasisCourt;
  const boxes: CubeArt[] = [];
  for (let row = 0; row < 4; row++) for (let col = 0; col < 8; col++) {
    const tx = x + (col - 3.5) * w / 8, tz = z + (row - 1.5) * d / 4;
    const border = row === 0 || row === 3 || col === 0 || col === 7;
    boxes.push(craft(tx, groundHeight(tx, tz) + .028, tz, w / 8 - .059, .055, d / 4 - .07,
      shade(border ? ochre : limestone, .89 + hash(col, row, 19) * .19), 'stone', 'dressed'));
  }
  return { id: 'lower-oasis-court-paving', x, y: groundHeight(x, z), z, boxes };
}

const pathLanterns = [[-103.3, 92.25], [-104.15, 99.2], [-102.4, 108.8], [-99.1, 111.7]] as const;

export const springLowerOasisArt: readonly PropGroup[] = [basinPool(), arrivalGate(), shadeCourt(), pavedCourt(),
  ...lowerOasisBanks.map(bankWall), ...lowerOasisHalls.map(inletHouse), ...lowerOasisPalms.map(paintSpringPalm),
  ...pathPaving('lower-oasis-public-path', lowerOasisPath, 2), ...pathPaving('lower-oasis-spillway-link', lowerOasisSpillwayLink, 0),
  ...pathLanterns.map(([x, z], index) => {
    const y = groundHeight(x, z);
    return { id: `lower-oasis-lane-lamp-${index}`, x, y, z, boxes: lantern(x, y, z, .86 + hash(index, 22) * .25) };
  }),
];
