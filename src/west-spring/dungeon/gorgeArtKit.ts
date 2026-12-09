import { hash, placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';

export const gorgeColors = {
  sand: 0xcb956b, wall: 0xad7252, cut: 0xc48c68, shadow: 0x78574c, cap: 0xe7bb84, purple: 0x775669,
  shale: 0x8c625c, red: 0xa65849, night: 0x344750, timber: 0x765039, reed: 0xd7aa65, brass: 0xb2804c,
  linen: 0xffedc3, amber: 0xf3bf58, saffron: 0xdb8959, peril: 0xe36d51,
  teal: 0x317d79, jade: 0x7bb999, ice: 0xa8e4e2, blue: 0x4d88b2, sky: 0x78bdd2, grass: 0x7d8663,
};

export function gorgeGroup(id: string, at: Position, boxes: readonly CubeArt[], raisedMarker = false): PropGroup {
  return { id: `gorge-${id}`, ...at, boxes: raisedMarker ? boxes.map(piece => ({ ...piece, y: piece.y + .106 })) : boxes };
}

export function fitted(at: Position, boxes: readonly CubeArt[], yaw = 0): CubeArt[] {
  const result: CubeArt[] = [];
  placeBoxes(result, { ...at, yaw }, boxes);
  return result;
}

export function laid(from: Point, to: Point, y: number, width: number, color: number) {
  return beam({ ...from, y }, { ...to, y }, width, .036, color, 'tile');
}

export function diamond(at: Position, radius: number, tint: number, width = .12, yaw = 0) {
  const local = [{ x: -radius, z: 0 }, { x: 0, z: radius }, { x: radius, z: 0 }, { x: 0, z: -radius }];
  return fitted(at, local.map((point, i) => laid(point, local[(i + 1) % 4], .055, width, tint)), yaw);
}

export function arrow(at: Position, size: number, tint: number, yaw: number, width = .12) {
  const tip = { x: 0, z: size * .54 };
  const lines = [-1, 1].map(side => laid({ x: side * size * .43, z: -size * .21 }, tip, .060, width, tint));
  return fitted(at, lines, yaw);
}

export function stoneFins(at: Position, width: number, depth: number, height: number, seed: number, yaw = 0) {
  const layers: CubeArt[] = [], p = gorgeColors;
  const seams = height > 27 ? 8 : 5, step = height / seams;
  for (let i = 0; i < seams; i++) {
    const sway = (hash(i, seed, 13) - .5) * .20, q = i / seams;
    const drift = (i > 3 ? .12 : 0) + sway * q;
    const span = width * (1 - q * .35) * (1 + sway), length = depth * (1 - q * .53) * (1 - sway * .30);
    const tone = shade(i % 3 === 0 ? (i < 4 ? p.shale : p.cap) : p.wall, .91 + hash(i, seed, 16) * .16);
    layers.push({ ...craft(width * drift, i * step, depth * sway * .34, span, step + .21,
      length, tone, 'stone', 'outcrop', sway * .45), riseX: step * sway * 1.64 });
    if (i % 2 === 0) layers.push(craft(width * drift, i * step + step * .75, depth * sway * .34, span * 1.04,
      .20 + step * .023, length * 1.03, shade(p.cap, .84 + q * .16), 'stone', 'dressed', sway * .45));
  }
  return fitted(at, layers, yaw);
}

export function tussock(at: Position, size: number, seed: number) {
  const p = gorgeColors, boxes: CubeArt[] = [];
  for (let i = 0; i < 5; i++) {
    const angle = hash(i, seed, 72) * Math.PI * 2, width = size * (.25 + hash(i, seed, 31) * .30);
    const tip = { x: at.x + Math.sin(angle) * width, y: at.y + size * (.38 + width * .31),
      z: at.z + Math.cos(angle) * width };
    boxes.push(beam(at, tip, size * .11, .065, shade(p.grass, .84 + hash(i, seed, 122) * .35), 'cloth'));
  }
  return boxes;
}
