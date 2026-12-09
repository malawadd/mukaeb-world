import { hash, placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { SurfaceArt } from '../renderers/surfaceArt';
import { vaultGroup, vaultPalettes, type VaultRoom } from './vaultStone';

export const vaultMetal = { bronze: 0xc87e4f, brass: 0xf6ae66, slate: 0x394a50, jade: 0x53ded4, silver: 0xc8ccc0 };

const { bronze, brass, slate, jade, silver } = vaultMetal;

export function wheelArt(id: string, x: number, z: number, handle: number, color: number, scale = 1): PropGroup {
  const boxes: CubeArt[] = [craft(x, -.015, z, 1.86 * scale, .18, 1.44 * scale, slate, 'stone', 'dressed'),
    craft(x, .16, z, 1.39 * scale, .13, 1.12 * scale, bronze, 'tile', 'dressed'),
    craft(x, .268, z, .3 * scale, .97 * scale, .34 * scale, slate, 'stone', 'dressed')];
  const hub = 1.20 * scale, wheelZ = z + .26 * scale, radius = .64 * scale;
  for (let i = 0; i < 12; i++) {
    const t = i * Math.PI / 6;
    boxes.push(craft(x + Math.cos(t) * radius, hub + Math.sin(t) * radius - .11, wheelZ, .25 * scale, .23 * scale,
      .19 * scale, shade(color, .84 + .14 * Math.sin(t)), 'tile', 'outcrop'));
  }
  for (let i = 0; i < 4; i++) {
    const t = handle + i * Math.PI / 2;
    for (let span = .22; span <= .54; span += .14) {
      boxes.push(craft(x + Math.cos(t) * span * scale, hub + Math.sin(t) * span * scale - .07, wheelZ,
        .16 * scale, .16 * scale, .16 * scale, i === 0 ? brass : bronze, 'tile', 'dressed'));
    }
  }
  boxes.push(craft(x, hub - .12, wheelZ + .10, .28 * scale, .24 * scale, .26 * scale, silver, 'tile', 'dressed'));
  return vaultGroup(`wheel-${id}`, x, z, boxes);
}

function ringSurface(id: string, x: number, z: number, y: number, radius: number, width: number, color: number): SurfaceArt {
  const vertices = [], indices = [], faceColors = [];
  for (let i = 0; i < 48; i++) {
    const a = i * Math.PI / 24;
    for (const r of [radius - width * .5, radius + width * .5]) vertices.push({ x: x + Math.cos(a) * r, y, z: z + Math.sin(a) * r });
    const at = i * 2, next = ((i + 1) % 48) * 2;
    indices.push(at, next, next + 1, at, next + 1, at + 1);
    const tint = shade(color, i % 12 < 2 ? 1.27 : .86 + hash(i, 5, 111) * .17);
    faceColors.push(tint, tint);
  }
  return { id: `vault-ring-${id}`, vertices, indices, faceColors, castShadow: false, doubleSided: true, ground: true, sortAt: { x, y, z } };
}

function conduitArt(): PropGroup[] {
  const result: PropGroup[] = [];
  for (const sign of [-1, 1]) {
    const x = sign * 13.0, z = -6.45;
    const boxes: CubeArt[] = [craft(x, -.24, z, 3.98, .28, 7.8, 0x223542, 'stone', 'dressed'),
      craft(x, .007, z, 3.87, .28, 7.7, slate, 'stone', 'dressed'),
      craft(x, .26, z, 3.78, .08, 7.62, 0x408484, 'tile', 'dressed')];
    for (const side of [-1, 1]) {
      boxes.push(craft(x + side * 1.91, .28, z, .31, .34, 7.83, 0x79948e, 'brick', 'dressed'),
        craft(x, .28, z + side * 3.77, 3.74, .38, .31, 0x84a29d, 'brick', 'dressed'));
    }
    for (let notch = 0; notch < 5; notch++) {
      boxes.push(craft(x - sign * 1.84, .70 + notch * .45, z + 1.55, .18, .052, notch % 2 ? .27 : .46, silver, 'tile'));
    }
    boxes.push(craft(x - sign * 1.83, .62, z + 1.98, .22, 2.59, .16, slate, 'tile'),
      craft(x + sign * 1.29, .37, z - .85, .63, 4.1, .65, slate, 'stone', 'dressed'),
      craft(x + sign * 1.06, 3.31, z - 2.3, .67, .65, 3.39, slate, 'tile', 'outcrop'));
    for (const y of [.49, 1.85, 3.24, 4.15]) {
      boxes.push(craft(x + sign * 1.29, y, z - .85, .77, .15, .78, brass, 'tile', 'dressed'));
    }
    result.push(vaultGroup(`settlement-bank-${sign}`, x, z, boxes, .6));
  }
  const tower: CubeArt[] = [craft(0, .041, -12.65, 3.73, .43, 1.6, slate, 'stone', 'dressed'),
    craft(0, .451, -12.8, 2.49, 4.76, 1.25, 0x376b6c, 'tile', 'dressed'),
    craft(0, 1.3, -12.04, .43, 3.56, .34, jade, 'lamp', 'dressed'),
    craft(0, 5.06, -12.78, 2.70, .63, 1.48, slate, 'tile', 'outcrop')];
  for (const y of [.71, 1.21, 3.63, 4.77]) tower.push(craft(0, y, -12.7, 2.87, .16, 1.44, bronze, 'tile', 'dressed'));
  result.push(vaultGroup('reservoir-manifold', 0, -12.3, tower, 2.2));
  return result;
}

function terracePool(): PropGroup[] {
  const pool = [craft(0, -.002, 1, 9.95, .028, 7.98, 0x2c5269, 'water', 'dressed'),
    craft(-5.21, 0, 1, .37, .14, 8.13, 0x798294, 'stone', 'dressed'),
    craft(5.21, 0, 1, .37, .14, 8.13, 0x798294, 'stone', 'dressed')];
  return [vaultGroup('grotto-crossing', 0, 1, pool), ...([[8, 2], [-8, 2], [8, -5], [-8, -5]] as const).map(([x, z], i) => {
    const boxes = [craft(x, .018, z, 3.68, .11, 3.05, 0x84817c, 'stone', 'dressed'),
      craft(x, .13, z, 2.14, .017, 1.69, 0xcda889, 'cloth', 'dressed'),
      craft(x + Math.sign(x) * 1.52, 0, z, .45, 1.25, .44, 0x786485, 'stone', 'dressed'),
      craft(x + Math.sign(x) * 1.52, 1.18, z, .37, .26, .37, 0xf2bb90, 'lamp', 'outcrop')];
    return vaultGroup(`pup-cove-${i}`, x, z, boxes);
  })];
}

function crystalClusters(): PropGroup[] {
  const result: PropGroup[] = [];
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
    const x = side * (12.7 + hash(i, side, 938) * 1.8), z = -11 + i * 5.96;
    const boxes: CubeArt[] = [craft(x, -.07, z, 2.78, .62, 2.61, 0x5b4e67, 'stone', 'outcrop')];
    for (let j = 0; j < 5; j++) {
      const height = 1.0 + hash(i * j + i, j, 92) * 2.2, dx = (j - 2) * .41;
      const stem = { ...craft(x + dx, .51, z + .36 * Math.sin(j * 2), .41 + .22 * (j % 2), height, .46, 0x9e6dc9, 'tile', 'outcrop', j * 1.9),
        riseX: dx * .33 };
      boxes.push(stem, craft(stem.x, height + .31, stem.z, .31, .36, .34, 0xc798ec, 'lamp', 'outcrop', j * 1.9));
    }
    result.push(vaultGroup(`glow-crystal-${side}-${i}`, x, z, boxes, .45));
  }
  return result;
}

function bossRoofTools(): PropGroup[] {
  return ([-1, 1] as const).flatMap(side => ([-1, 1] as const).map(sign => {
    const x = side * 11.0, z = sign * 10.7, yaw = Math.atan2(-x, -z);
    const boxes: CubeArt[] = [];
    placeBoxes(boxes, { x, y: 0, z, yaw }, [craft(0, -.05, 0, 2.41, .37, 1.69, slate, 'stone', 'dressed'),
      craft(0, .27, 0, 1.75, .24, 1.30, bronze, 'tile', 'dressed'),
      craft(0, .50, 0, .94, 3.47, .91, shade(slate, 1.45), 'stone', 'dressed'),
      craft(0, 1.08, .48, .26, 2.75, .10, jade, 'lamp'),
      craft(0, 3.65, 0, 1.10, .53, 1.09, bronze, 'tile', 'outcrop'),
      craft(0, 3.70, .82, .46, .24, 1.16, brass, 'tile', 'dressed'),
    ]);
    return vaultGroup(`guardian-corner-${side}-${sign}`, x, z, boxes, .8);
  }));
}

export function vaultSet(room: VaultRoom) {
  if (room === 'water') return { art: conduitArt(), surfaces: [ringSurface('meter', 0, 8, .013, 1.93, .11, brass),
    ringSurface('west', -10, 1, .013, 1.75, .10, 0x80d7d5), ringSurface('east', 10, 1, .013, 1.75, .10, 0xa5b8ec)] };
  if (room === 'animal') {
    const hearth = vaultGroup('hearth', 0, -11, [craft(0, .01, -11, 4.47, .17, 2.49, 0x8985a2, 'stone', 'dressed'),
      craft(0, .18, -11.1, 2.26, .056, 1.13, 0xffc894, 'lamp', 'dressed'),
      craft(-2.24, .0, -11.17, .62, 1.78, .64, slate, 'stone', 'outcrop'),
      craft(2.24, .0, -11.17, .62, 1.78, .64, slate, 'stone', 'outcrop')]);
    return { art: [...terracePool(), ...crystalClusters(), hearth], surfaces: [ringSurface('roost', 0, -11, .018, 2.81, .16, 0xbda8da)] };
  }
  const theme = vaultPalettes.boss;
  return { art: bossRoofTools(), surfaces: [ringSurface('arena-out', 0, 0, .014, 11.31, .20, theme.trim),
    ringSurface('arena-in', 0, 0, .014, 7.5, .13, theme.lip), ringSurface('arena-core', 0, 0, .014, 3.1, .09, jade)] };
}
