import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, pottery, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { beam, beamAt, chevron, inlay, lensPost, orchardGroup, orchardPigments as p, reedClump, rock } from './orchardArtKit';
import { orchardForks, orchardGraftStations as stations, type ForkId } from './orchardRoomsLayout';

type ForkVisual = { salted: boolean; condition: 'intact' | 'cut' | 'grafted' | 'damaged'; bracedUntil: number; scanned: boolean };
export type GraftVisual = {
  forks: Readonly<Record<ForkId, ForkVisual>>;
  pulse: ForkId;
  pulseLive: boolean;
  bypassUntil: number;
  result: 'living' | 'dry' | null;
};

const groveFloor = () => 0;
const tether = 0xe5bc8b;

function irrigation() {
  const groups: PropGroup[] = [];
  for (const side of [-1, 1]) {
    const boxes: CubeArt[] = [];
    for (let row = 0; row < 9; row++) {
      const z = -13.12 + row * 3.12, r = hash(side, row, 334), x = side * (12.39 + Math.sin(row * 1.15) * .64);
      boxes.push(craft(x, .035, z, .64, .08, 3.24, shade(p.stream, .82 + r * .39), 'water', 'dressed'));
      for (const edge of [-1, 1]) {
        const end = x + edge * .43;
        boxes.push(craft(end, -.006, z, .31, .20, 3.14, shade(p.chalk, .80 + r * .19), 'stone', 'dressed'));
      }
    }
    groups.push(orchardGroup(`graft-flume-${side}`, { x: side * 12.4, z: .5 }, boxes, .09));
  }
  return groups;
}

function shadePlants(x: number, z: number, n: number, side: number) {
  const boxes = rock(x, 0, z, 1.96 + hash(n, side, 11) * 1.18, .23 + hash(n, 10, 54) * .18, 2.6,
    shade(p.moss, .81 + hash(n, side, 40) * .27), n + side * 31);
  for (let leaf = 0; leaf < 3; leaf++) {
    boxes.push(...reedClump(x + (leaf - 1) * .49, .26, z + (leaf % 2 - .5) * .63, .46 + hash(n, leaf, 59) * .73,
      n + leaf + side * 293, leaf === 0 || n % 3 === 2));
  }
  return boxes;
}

function rootTerraces() {
  const groups: PropGroup[] = [];
  for (const side of [-1, 1]) {
    const x = side * 8.77, z = -12.6, boxes: CubeArt[] = [];
    for (let level = 0; level < 3; level++) {
      const at = { x: x + side * level * .66, z: z - level * .82 }, h = .44 + level * .35;
      boxes.push(craft(at.x, .12 + level * .28, at.z, 6.25 - level * .64, h, 3.88 - level * .41,
        shade(p.sand, .91 + level * .07), 'stone', 'outcrop', side * .14),
        craft(at.x, h + .14 + level * .28, at.z, 5.57 - level * .6, .11, 3.09 - level * .43,
          shade(p.moss, .86 + level * .13), 'stone', 'outcrop', side * .14));
      for (let i = 0; i < 6; i++) boxes.push(...reedClump(at.x + (i - 2.5) * .76, h + .21 + level * .28,
        at.z + (i % 3 - 1) * .48, .56 + hash(i, level, 44) * .89, i + 37 * level, i % 2 === 1));
    }
    for (let row = 0; row < 5; row++) {
      const x = side * (10.45 + hash(side, row, 51) * .9), z = -6.1 + row * 3.55;
      groups.push(orchardGroup(`graft-side-plant-${side}-${row}`, { x, z }, shadePlants(x, z, row, side), .37));
    }
    groups.push(orchardGroup(`graft-root-terraces-${side}`, { x, z }, boxes, 1.4));
  }
  return groups;
}

function caseAndReserve() {
  const { reserve, bypass, manifold, case: end } = stations;
  const reserveBoxes = [craft(reserve.x, 0, reserve.z, 1.81, .30, 1.32, p.basalt, 'stone', 'dressed'),
    craft(reserve.x, .30, reserve.z, 1.48, .61, 1.07, 0x7a5c42, 'timber', 'dressed'),
    craft(reserve.x, .91, reserve.z, 1.92, .11, 1.40, p.chalk, 'timber', 'dressed')];
  for (let i = 0; i < 4; i++) {
    const x = reserve.x + (i % 2 - .5) * .635, z = reserve.z + (Math.floor(i / 2) - .5) * .6;
    reserveBoxes.push(...pottery(x, 1.03, z, .55, i % 2 === 0 ? p.teal : p.pale),
      ...reedClump(x, 1.17, z, .38, i + 76, true));
  }
  const stopArt = (at: Point, color: number) => [...inlay(at, groveFloor, color, .99, 12),
    craft(at.x, 0, at.z, 1.28, .22, 1.20, p.basalt, 'stone', 'dressed')];
  const endBoxes = [...stopArt(end, p.glow), craft(end.x, .22, end.z, 1.38, .55, .95, p.root, 'timber', 'dressed'),
    craft(end.x, .77, end.z, 1.55, .14, .97, p.copper, 'tile', 'dressed'),
    ...[-1, 1].flatMap(side => lensPost({ x: end.x + side * 1.19, z: end.z - .66 }, 0, p.glow, 1.02))];
  const bypassBoxes = [...stopArt(bypass, p.cold), craft(bypass.x, .19, bypass.z, .53, .94, .53, p.copper, 'tile', 'dressed'),
    craft(bypass.x, 1.12, bypass.z, .84, .15, .28, p.pale, 'timber', 'dressed')];
  const manifoldBoxes = [...stopArt(manifold, p.warning),
    craft(manifold.x, .22, manifold.z, 1.18, .56, .70, p.brass, 'tile', 'dressed'),
    craft(manifold.x, .80, manifold.z, .24, .19, .83, p.root, 'timber', 'dressed')];
  const path: CubeArt[] = [];
  for (const at of [{ x: 0, z: 11.55 }, { x: 0, z: 8.58 }, { x: 0, z: 5.56 }, { x: 0, z: 2.42 }]) {
    path.push(...chevron(at, Math.PI, groveFloor, p.pale, .67));
  }
  for (const [a, b] of [[bypass, { x: -4.8, z: 2.7 }], [manifold, { x: 0, z: -3.87 }]]) {
    path.push(beamAt(a, b, groveFloor, .102, a === bypass ? p.cold : p.warning));
  }
  return [orchardGroup('graft-reserve', reserve, reserveBoxes, .63), orchardGroup('graft-case', end, endBoxes, .61),
    orchardGroup('graft-bypass', bypass, bypassBoxes, .60), orchardGroup('graft-manifold', manifold, manifoldBoxes, .45),
    orchardGroup('graft-work-aisle', { x: 0, z: 5.0 }, path, .05, true)];
}

function forkBed(id: ForkId) {
  const { stem, shoot, brace } = stations.forks[id], { x, z } = stem;
  const base = [craft(x, -.06, z, 2.81, .27, 2.40, p.sand, 'stone', 'dressed'),
    craft(x, .22, z, 2.32, .07, 1.93, p.moss, 'stone', 'dressed'),
    craft(brace.x, .0, brace.z, .67, .16, .65, p.basalt, 'stone', 'dressed'),
    craft(brace.x, .15, brace.z, .29, .75, .24, p.root, 'timber', 'dressed'),
    craft(brace.x, .91, brace.z, .54, .12, .31, p.brass, 'tile', 'dressed'),
    ...inlay(shoot, groveFloor, p.pale, .60, 8)];
  for (const side of [-1, 1]) {
    base.push(...reedClump(x + side * .82, .30, z + .62, .43, id.length + side * 2, true));
  }
  return orchardGroup(`graft-bed-${id}`, stem, base, .20);
}

export function orchardGraftArt() {
  return [...irrigation(), ...rootTerraces(), ...caseAndReserve(), ...orchardForks.map(forkBed)];
}

function saltCrystals(at: Position, pale: boolean) {
  return Array.from({ length: 5 }, (_, i) => {
    const a = i * 2.13;
    return craft(at.x + Math.sin(a) * .15, at.y + .08 * i, at.z + Math.cos(a) * .17, .23, .21 + i * .047,
      .24, pale ? 0xe6c5d4 : p.dead, pale ? 'salt' : 'stone', 'outcrop', a);
  });
}

function forkLiving(id: ForkId, state: GraftVisual, tick: number, reduced: boolean) {
  const { stem, shoot, brace } = stations.forks[id], fork = state.forks[id], { x, z } = stem;
  const who = id === 'east' ? 1 : -1, bough = id === 'crown' ? -.44 : -.25;
  const rooted = { x, y: .34, z }, knee = { x: x + who * .19, y: 1.25, z: z + bough };
  const divide = { x: x + who * .43, y: 2.48, z: z + bough - .22 };
  const trimmed = fork.condition === 'cut' || fork.condition === 'damaged';
  const curve = [{ x: divide.x + who * 1.13, y: 3.71, z: divide.z - .50 },
    { x: divide.x - who * .58, y: 4.07, z: divide.z + .61 }];
  const glow = fork.condition === 'grafted' ? p.glow : fork.salted ? p.dead : p.fern;
  const veins = fork.condition === 'grafted' || state.pulse === id && state.pulseLive;
  const trunk = fork.salted && fork.condition !== 'grafted' ? 0x785d61 : 0x837646;
  const boxes: CubeArt[] = [beam(rooted, knee, .94, .79, trunk), beam(knee, divide, .65, .58, shade(trunk, 1.10))];
  const track = [
    beam({ ...rooted, x: x + .31, z: z + .22 }, { ...knee, x: knee.x + .27, z: knee.z + .28 }, .12, .087, glow, veins ? 'lamp' : 'tile'),
    beam({ ...knee, x: knee.x + .27, z: knee.z + .28 }, { ...divide, x: divide.x + .22, z: divide.z + .27 },
      .102, .075, glow, veins ? 'lamp' : 'tile'),
  ];
  boxes.push(...track);
  for (const side of [-1, 1]) {
    const at = { x: x + side * .96, y: .33, z: z + .61 };
    boxes.push(beam(rooted, at, .182, .19, p.root));
  }
  for (const [i, branch] of curve.entries()) {
    const target = trimmed && i === 0 ? { x: divide.x + who * .22, y: 2.76, z: divide.z } : branch;
    boxes.push(beam(divide, target, .44 - i * .10, .40 - i * .085, shade(trunk, .94 + i * .12)));
    if (trimmed && i === 0) {
      boxes.push(craft(target.x, target.y - .13, target.z, .30, .11, .38,
        fork.condition === 'damaged' ? p.danger : tether, 'tile', 'dressed'));
    } else {
      for (let leaf = 0; leaf < 6; leaf++) {
        const a = leaf * 1.66, offset = reduced ? 0 : Math.sin(tick * .032 + leaf) * .031;
        boxes.push(craft(branch.x + Math.sin(a) * .58, branch.y - .14 + offset, branch.z + Math.cos(a) * .41,
          .86, .37 + hash(leaf, i, 516) * .21, .69, shade(fork.salted && fork.condition !== 'grafted' ? 0x887376 : p.fern,
            .82 + hash(leaf, i, 131) * .33), 'cloth', 'outcrop', a));
      }
    }
  }
  if (fork.condition === 'grafted' || fork.bracedUntil > tick) {
    const braceAt = { ...brace, y: .92 }, pull = { x: knee.x, y: knee.y + .17, z: knee.z };
    boxes.push(beam(braceAt, pull, .13, .11, fork.condition === 'grafted' ? p.glow : tether, 'cloth'));
    for (let i = 0; i < 4; i++) boxes.push(craft(knee.x, knee.y - .21 + i * .14, knee.z, .87 - i * .039, .099, .80, tether, 'cloth', 'dressed', i * .21));
  }
  if (veins && !reduced) {
    const k = ((tick * .021 + (id === 'west' ? 0 : .33)) % 1);
    const spot = { x: rooted.x + (divide.x - rooted.x) * k + .3, y: rooted.y + (divide.y - rooted.y) * k,
      z: rooted.z + (divide.z - rooted.z) * k + .22 };
    boxes.push(craft(spot.x, spot.y, spot.z, .15, .17, .15, fork.condition === 'grafted' ? p.glow : fork.salted ? p.dead : p.leaf, 'lamp', 'dressed'));
  }
  const plug = craft(shoot.x, .06, shoot.z, .28, trimmed ? .13 : .53, .28, trimmed ? p.pale : trunk, 'timber', 'outcrop');
  const shoots = [plug, ...fork.salted && fork.condition === 'intact'
    ? saltCrystals({ ...shoot, y: .28 }, true) : []];
  const trace = [...inlay(shoot, groveFloor, fork.condition === 'damaged' ? p.danger : fork.salted && fork.scanned ? p.dead : p.pale, .55, 8),
    beamAt(stem, shoot, groveFloor, .10, glow)];
  if (fork.condition === 'cut') trace.push(...inlay(stem, groveFloor, p.glow, 1.25, 14));
  return [orchardGroup(`graft-fork-${id}`, stem, boxes, 2.2), orchardGroup(`graft-shoot-${id}`, shoot, shoots, .15),
    orchardGroup(`graft-pulse-${id}`, stem, trace, .06, true)];
}

export function graftEffects(state: GraftVisual, tick: number, reduced: boolean): PropGroup[] {
  const glow = state.bypassUntil > tick ? p.cold : p.teal;
  const at = stations.bypass, together = orchardForks.filter(id => state.forks[id].condition === 'grafted');
  const indicator = craft(at.x, 1.25, at.z, .27, .27, .27, glow, 'lamp', 'dressed');
  const outlet = stations.case, flags = together.map((id, i) => craft(outlet.x - .39 + i * .28,
    .94, outlet.z + .08, .18, .35 + i * .071, .25, state.forks[id].salted ? p.glow : p.leaf, 'lamp', 'outcrop'));
  return [...orchardForks.flatMap(id => forkLiving(id, state, tick, reduced)),
    orchardGroup('graft-valve-indicator', at, [indicator], 1.30), orchardGroup('graft-crated-cuttings', outlet, flags, 1.11)];
}
