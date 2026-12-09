import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { fittedMarsh, marshChevron, marshGroup, marshPigments as p, marshRing } from './marshArtKit';
import { marshWaterLevel } from './marshArtReserve';
import { weightTint } from './marshArtStations';
import { marshLayout as layout } from './marshLayout';
import { marshTiedAtSlip } from './marshRaft';
import type { MarshRaft, MarshShoal, MarshState } from './marshState';

function hull(raft: MarshRaft, tick: number, reduced: boolean) {
  const braced = raft.brake, stalled = raft.status === 'stalled', scrape = raft.impactUntil > tick;
  const boxes: CubeArt[] = [craft(0, -.48, 0, 1.67, .32, 2.36, p.rattan, 'timber', 'outcrop')];
  for (let i = 0; i < 8; i++) {
    const z = (i - 3.5) * .286, far = Math.abs(z) * .176;
    boxes.push(craft(0, -.17, z, 1.47 - far, .16, .271,
      shade(stalled ? p.peat : p.timber, .93 + hash(i, 17, 17) * .25), 'timber', 'dressed'));
  }
  for (const side of [-1, 1]) {
    const xx = side * .77;
    boxes.push(craft(xx, -.283, 0, .22, .215, 2.09, p.flax, 'cloth', 'dressed'),
      craft(xx, -.044, -.87, .22, .12, .30, p.copper, 'timber', 'dressed'));
    for (let i = 0; i < 6; i++) {
      const z = (i - 2.5) * .36, tint = i === 1 || i === 4 ? (stalled ? p.peril : p.glaze) : p.flax;
      boxes.push(craft(xx, -.281, z, .30, .263, .08, tint, 'cloth', 'dressed'));
    }
  }
  for (const tip of [-1, 1]) {
    const z = tip * 1.12;
    boxes.push(craft(0, -.201, z, 1.33, .249, .22, p.rattan, 'timber', 'dressed'),
      craft(0, -.042, z + tip * .09, .87, .101, .143, p.glaze, 'tile', 'dressed'));
  }
  const water = marshWaterLevel - raft.y, speed = Math.hypot(raft.vx, raft.vz);
  const stroke = reduced || !raft.rider || braced ? 0 : Math.sin(tick * (.16 + speed * .027)) * Math.min(.62, speed * .16);
  const steer = Math.max(-.28, Math.min(.28, raft.vx * .11));
  const stick = { x: .61 + steer * .16, y: raft.rider ? .39 : .16, z: -.63 + stroke * .49 };
  const blade = { x: (braced ? 1.13 : 1.34) + steer * .47, z: braced ? -1.16 : -1.53 + stroke,
    y: water + .083 + Math.max(0, stroke - .28) * .63 };
  boxes.push(beam(stick, blade, .116, .111, p.timber, 'timber'),
    { ...craft(blade.x, blade.y - .07, blade.z, .38, .17, .41, braced ? p.copper : p.rattan,
      'timber', 'dressed', .67), riseZ: -.19 });
  if (scrape || stalled) boxes.push(craft(0, -.21, -.967, .41, .142, .17, p.peril, 'lamp', 'outcrop'));
  for (let i = 0; i < 4; i++) boxes.push(craft((i - 1.5) * .19, .023, -1.06, .129, .085, .085,
    i < raft.integrity ? p.light : p.peril, 'lamp', 'dressed'));
  return boxes;
}

function seeds(wet: boolean, tick: number, reduced: boolean, restored: boolean) {
  const tint = restored ? p.celadon : wet ? p.olive : p.grass;
  const boxes: CubeArt[] = [craft(0, .015, .61, 1.22, .16, 1.13, p.peat, 'stone', 'dressed'),
    craft(0, .173, .618, 1.11, .09, 1.013, p.mud, 'stone', 'dressed')];
  for (const side of [-1, 1]) {
    boxes.push(craft(side * .56, .118, .618, .178, .163, 1.086, p.timber, 'timber', 'dressed'),
      craft(0, .124, .618 + side * .555, 1.26, .16, .14, p.copper, 'timber', 'dressed'));
  }
  for (let i = 0; i < 12; i++) {
    const x = (i % 4 - 1.5) * .246, z = .60 + (Math.floor(i / 4) - 1) * .264;
    const h = (wet ? .49 : .32) + hash(i, 19, 22) * .29;
    const wind = reduced ? 0 : Math.sin(tick * .134 + i * 1.21) * .09;
    const base = { x, z, y: .233 }, end = { x: x + .122 + wind, z: z + .11, y: .233 + h };
    boxes.push({ ...beam(base, end, .086, .064, shade(tint, .93 + hash(i, 96, 193) * .29), 'cloth'), shape: 'outcrop' });
    if (i % 2 === 0) boxes.push(beam({ ...base, y: .31 }, { x: x - .14 + wind * .31, z: z + .043, y: .38 + h * .48 },
      .083, .061, p.reed, 'cloth'));
  }
  return boxes;
}

function waterWake(raft: MarshRaft, tick: number, reduced: boolean) {
  const speed = Math.hypot(raft.vx, raft.vz);
  const at = { x: raft.x, z: raft.z, y: marshWaterLevel + .06 }, boxes: CubeArt[] = [];
  if (raft.brake && !marshTiedAtSlip(raft)) return [marshGroup('raft-held-anchor', at,
    marshRing(at, 1.11, 1.51, p.flax, .066, 16))];
  if (speed < .1) return [];
  const yaw = speed > .11 ? Math.atan2(raft.vx, raft.vz) : raft.yaw;
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const q = reduced ? (i + .66) / 3.4 : ((tick * .027 + i * .33) % 1);
    const start = { x: side * (.78 + q * .60), z: -.66 - q * 1.65, y: 0 };
    const end = { x: side * (.87 + q * .81), z: -1.10 - q * 1.99, y: 0 };
    boxes.push({ ...beam(start, end, .079 + q * .032, .033, p.foam, 'lamp'), alpha: .74 - q * .48 });
  }
  return [marshGroup('raft-moving-wake', { ...at, z: at.z + .63 }, fittedMarsh(at, boxes, yaw))];
}

export function marshRaftArt(state: MarshState, reduced: boolean) {
  const { raft, tick } = state, wet = state.phase !== 'intake';
  const boxes = [...hull(raft, tick, reduced), ...seeds(wet, tick, reduced, raft.status === 'docked')];
  if (state.phase === 'crossing') {
    for (const [i, tint] of Object.values(weightTint).entries()) boxes.push(craft((i - 1) * .188, .03, -.71, .16,
      .148 + i * .031, .28, tint, i === 2 ? 'stone' : 'tile', 'dressed'));
    boxes.push(craft(0, .146, -.62, .57, .050, .071, p.flax, 'cloth', 'dressed'));
  }
  const tied = state.phase === 'crossing' && (raft.status === 'moored' || marshTiedAtSlip(raft));
  const cleat = { x: -.9, y: .18, z: 10.36 };
  const mooring = tied ? [marshGroup('south-slip-mooring', cleat, [craft(cleat.x, .01, cleat.z, .24, .36, .25, p.copper, 'timber'),
    beam(cleat, { x: -.59, y: raft.y + .06, z: raft.z + .82 }, .104, .103, p.flax, 'cloth')])] : [];
  return [marshGroup('seed-raft', { ...raft, y: raft.y + .12 }, fittedMarsh(raft, boxes, raft.yaw)), ...mooring, ...waterWake(raft, tick, reduced)];
}

function shoalFish(shoal: MarshShoal, tick: number, reduced: boolean) {
  const moving = shoal.status === 'swimming', scatter = shoal.status === 'scattered', settled = shoal.status === 'settled';
  const yaw = moving ? Math.atan2(shoal.vx, shoal.vz) : settled ? 1.14 : Math.PI * .22;
  const tint = [0xe9c472, 0xebad82, 0xf2df9d][shoal.id % 3];
  const at = { ...shoal, y: marshWaterLevel + .033 };
  const models: CubeArt[] = [];
  for (let i = 0; i < 6; i++) {
    const k = i * 2.4 + shoal.id * 1.29, q = .33 + (i % 3) * (scatter ? .42 : .16);
    const wave = reduced ? 0 : Math.sin(tick * .245 + k) * (moving ? .21 : .08);
    const point = { x: Math.sin(k) * q, z: Math.cos(k) * q * .77, y: .012 + Math.max(0, wave) * .18 };
    const w = .129 + i % 3 * .051, turn = (i % 2 ? .13 : -.16) + wave;
    models.push(craft(point.x, point.y, point.z, w, .059, .28 + w * .35, shade(tint, .97 + i % 2 * .16), 'tile', 'outcrop', turn),
      craft(point.x, point.y + .014, point.z - .19, w * 1.09, .046, .135, settled ? p.glaze : p.copper, 'cloth', 'outcrop', .35 + turn),
      craft(point.x + .029, point.y + .045, point.z + .081, .033, .029, .051, p.ink, 'tile', 'dressed'));
  }
  const group = marshGroup(`juvenile-shoal-${shoal.id}`, { ...at, y: at.y + .06 }, fittedMarsh(at, models, yaw));
  return [group];
}

function penArt(state: MarshState) {
  const at = { ...layout.shoalPen, y: marshWaterLevel };
  const open = state.shoals.some(shoal => shoal.status !== 'penned'), boxes: CubeArt[] = [];
  for (const side of [-1, 1]) {
    const x = side * 1.29;
    for (const z of [-.57, .51]) boxes.push(craft(x, -.39, z, .15, .91, .15, p.timber, 'timber', 'dressed'),
      craft(x, .44, z, .21, .124, .21, open ? p.glaze : p.gold, 'tile', 'dressed'));
    boxes.push(beam({ x, y: .20, z: -.51 }, { x, y: .20, z: .61 }, .075, .075, p.flax));
  }
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * .35;
    boxes.push(craft(x, open ? .20 + Math.abs(i - 3) * .065 : -.11, open ? .79 : .42, .099,
      open ? .26 : .61, .10, open ? p.glaze : p.rattan, 'timber', 'dressed'));
  }
  return marshGroup('shoulder-shoal-pen', { ...at, y: .33 }, fittedMarsh(at, boxes));
}

function brushWake(state: MarshState, reduced: boolean) {
  const { brush, tick } = state;
  if (!brush) return [];
  const side = brush.side === 'nursery' ? -1 : 1, age = Math.max(0, 140 - (brush.until - tick));
  const x = brush.x + side * age * .043, z = brush.z + .65;
  const at = { x, z, y: marshWaterLevel + .102 }, stroke: CubeArt[] = [];
  for (let i = 0; i < 4; i++) {
    const q = reduced ? i * .22 : (i * .241 + age * .012) % 1;
    const ripple = { x: x + side * q * 2.08, y: at.y, z: z + q * .72 };
    stroke.push(...marshChevron(ripple, side * Math.PI / 2, .99 - q * .41, p.flame, .147)
      .map(piece => ({ ...piece, alpha: .96 - q * .47 })));
  }
  stroke.push(...marshRing(at, 1.51, .69, p.foam, .090, 12));
  return [marshGroup('reed-brush-shoal-wake', { ...at, y: .17 }, stroke)];
}

export function marshJuveniles(state: MarshState, reduced: boolean): PropGroup[] {
  if (state.phase !== 'release' && state.phase !== 'clear') return [];
  return [penArt(state), ...state.shoals.flatMap(shoal => shoalFish(shoal, state.tick, reduced)), ...brushWake(state, reduced)];
}
