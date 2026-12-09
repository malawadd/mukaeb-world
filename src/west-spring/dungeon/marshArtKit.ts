import { hash, placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';

export const marshPigments = {
  chalk: 0xe2cfac, limewash: 0xf0dfb6, oyster: 0xc4ba9d, peat: 0x74695c, mud: 0x8d8266,
  sand: 0xc7a77f, timber: 0x826448, rattan: 0xb69b69, flax: 0xdcca91, copper: 0x9b7855,
  aged: 0x526867, teal: 0x387573, glaze: 0x64a79a, blue: 0x5393aa, water: 0x4faaa6,
  shadeWater: 0x4e8084, foam: 0xb9e4c7, light: 0xcdeac2, celadon: 0x9cbd8d,
  olive: 0x7d8e5c, reed: 0x92a26a, grass: 0x62865e, burgundy: 0x985a66,
  gold: 0xe5bb73, flame: 0xffd48b, peril: 0xdf7961, mist: 0xbddee0, ink: 0x394b52,
};

export function marshGroup(id: string, at: Position, boxes: readonly CubeArt[], groundEffect = false): PropGroup {
  return { id: `marsh-${id}`, ...at, boxes, groundEffect };
}

export function fittedMarsh(at: Position, boxes: readonly CubeArt[], yaw = 0): CubeArt[] {
  const fitted: CubeArt[] = [];
  placeBoxes(fitted, { ...at, yaw }, boxes);
  return fitted;
}

export function marshChevron(at: Position, yaw: number, width: number, tint: number, stroke = .086 + width * .037) {
  const q = [-1, 1].map(side => beam({ x: side * .44 * width, z: -.31 * width, y: .038 },
    { x: 0, z: .48 * width, y: .038 }, stroke, .044, tint, 'lamp'));
  return fittedMarsh(at, q, yaw);
}

export function marshRing(at: Position, rx: number, rz: number, tint: number, width: number, count = 12, atYaw = 0) {
  const orbit = (p: number): Position => ({ x: Math.cos(p + atYaw) * rx, z: Math.sin(p + atYaw) * rz, y: .03 });
  return fittedMarsh(at, Array.from({ length: count }, (_, i) => beam(orbit(i * Math.PI * 2 / count),
    orbit((i + 1) * Math.PI * 2 / count), width, .030, tint, 'lamp')));
}

export function marshReeds(at: Position, size: number, seed: number, heads = false) {
  const p = marshPigments, boxes: CubeArt[] = [];
  for (let i = 0; i < 6; i++) {
    const yaw = hash(i, seed, 61) * Math.PI * 2, offset = (i === 0 ? .14 : .31 + hash(i, seed, 56) * .16) * size;
    const x = at.x + Math.sin(yaw) * offset, z = at.z + Math.cos(yaw) * offset;
    const height = (.49 + hash(i, seed, 53) * .78) * size, vx = Math.cos(yaw), vz = Math.sin(yaw);
    const base = { x, y: at.y, z }, stalk = { x: x + vx * height * .102, y: at.y + height, z: z + vz * height * .102 };
    boxes.push(beam(base, stalk, .053 + size * .022, .048, shade(p.reed, .76 + hash(i, seed, 18) * .37), 'cloth'));
    for (const side of [-1, 1]) {
      const foot = { x: x + vx * height * .057, y: at.y + height * (.42 + side * .078), z: z + vz * height * .057 };
      const end = { x: foot.x + vx * side * height * .34, y: foot.y + height * .24, z: foot.z + vz * side * height * .34 };
      boxes.push({ ...beam(foot, end, .136 + size * .026, .046, i % 2 ? p.reed : p.grass, 'cloth'), shape: 'outcrop' });
    }
    if (heads && i % 2 === 0) boxes.push(craft(stalk.x, stalk.y - size * .13, stalk.z, .120 * size, .31 * size,
      .13 * size, i % 3 ? p.copper : p.gold, 'cloth', 'outcrop', yaw));
  }
  return boxes;
}

export function marshLilies(at: Position, seed: number, blooming: boolean) {
  const p = marshPigments, boxes: CubeArt[] = [];
  for (let i = 0; i < 3; i++) {
    const x = at.x + (i - 1) * .69, z = at.z + (hash(i, seed, 21) - .5) * .88;
    const w = .55 + hash(i, seed, 18) * .37;
    boxes.push(craft(x, at.y + .014, z, w, .039, w * .83, shade(p.grass, .86 + hash(i, seed, 12) * .31), 'cloth', 'outcrop', i * 1.07),
      craft(x + .05, at.y + .052, z - .03, w * .51, .020, .049, p.reed, 'cloth', 'dressed', i * 1.07));
    if (blooming && i % 2 === 0) {
      for (const side of [-1, 1]) boxes.push({ ...craft(x + side * .10, at.y + .067, z, .27, .052, .23,
        i ? 0xe2b2bf : p.limewash, 'cloth', 'outcrop', side * .35), riseX: side * .092 });
      boxes.push(craft(x, at.y + .112, z, .108, .071, .089, p.gold, 'lamp', 'outcrop'));
    }
  }
  return boxes;
}

export function marshPost(at: Position, tint: number, scale = 1) {
  const p = marshPigments;
  return fittedMarsh(at, [craft(0, 0, 0, .71 * scale, .15 * scale, .70 * scale, p.peat, 'stone', 'dressed'),
    craft(0, .15 * scale, 0, .212 * scale, 1.31 * scale, .22 * scale, p.timber, 'timber', 'dressed'),
    craft(0, 1.42 * scale, 0, .64 * scale, .19 * scale, .58 * scale, p.teal, 'tile', 'dressed'),
    craft(0, 1.60 * scale, 0, .44 * scale, .35 * scale, .46 * scale, tint, 'lamp', 'dressed'),
    craft(0, 1.93 * scale, 0, .61 * scale, .101 * scale, .54 * scale, p.glaze, 'tile', 'dressed')]);
}

export const flat = (point: Point, y: number): Position => ({ ...point, y });
