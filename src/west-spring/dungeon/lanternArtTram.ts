import { placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam, chevron, inlay } from './orchardArtKit';
import { lanternColors as p, lanternGroup, lanternLens, type LanternArtPlayer } from './lanternArtKit';
import { branchColor, packageBoxes } from './lanternArtRails';
import { lanternRailStations as station } from './lanternRailLayout';
import { lanternRailFirstBendTray } from './lanternRailPhysics';
import { lanternRailCart, type LanternRailLoad, type LanternRailState } from './lanternRailState';

export type TramPose = Position & { yaw: number };
const rim = 0x4d4248, axle = 0x615358, deck = 0x946242;

function wheel(x: number, z: number, phase: number): CubeArt[] {
  const boxes = [craft(x, .096, z, .37, .56, .63, rim, 'tile', 'dressed'),
    craft(x + Math.sign(x) * .17, .190, z, .09, .39, .43, p.slate, 'tile', 'dressed'),
    craft(x + Math.sign(x) * .23, .305, z, .09, .19, .21, p.brass, 'tile', 'dressed')];
  for (let i = 0; i < 4; i++) {
    const angle = phase + i * Math.PI / 2;
    boxes.push(craft(x + Math.sign(x) * .218, .357 + Math.sin(angle) * .143, z + Math.cos(angle) * .163,
      .04, .068, .069, p.copper, 'tile', 'dressed'));
  }
  return boxes;
}

function chassis(roll: number, braking: boolean, stalled: boolean): CubeArt[] {
  const boxes = [craft(0, .39, -.025, 2.07, .24, 2.96, deck, 'timber', 'dressed'),
    craft(0, .57, 1.49, 2.16, .22, .17, p.copper, 'tile', 'dressed'),
    craft(0, .57, -1.52, 2.16, .18, .19, p.copper, 'tile', 'dressed'),
    craft(0, .274, -1.68, .66, .18, .35, axle, 'tile', 'dressed'),
    craft(0, .305, 1.69, .52, .158, .31, axle, 'tile', 'dressed'),
    craft(0, .651, -.50, 1.94, .11, .10, p.cream, 'timber', 'dressed'),
    craft(0, .624, -.04, 1.88, .07, .13, p.brass, 'tile', 'dressed')];
  for (const side of [-1, 1]) {
    for (const z of [-.91, .90]) boxes.push(...wheel(side * .86, z, roll));
    boxes.push(craft(side * .91, .31, -.041, .23, .17, 2.74, axle, 'tile', 'dressed'),
      craft(side * .96, .58, -.79, .16, .49, 1.25, p.wood, 'timber', 'dressed'),
      craft(side * .96, 1.07, -.79, .19, .075, 1.34, p.brass, 'tile', 'dressed'),
      craft(side * .985, .602, 1.23, .145, .30, .21, p.wood, 'timber', 'dressed'),
      ...lanternLens({ x: side * .82, y: .638, z: 1.59 }, stalled ? p.peril : p.amber, .56));
  }
  boxes.push(beam({ x: -.715, y: .66, z: 1.17 }, { x: -.68, y: braking ? 1.36 : .95, z: braking ? .66 : 1.54 },
    .09, .095, p.brass, 'tile'));
  boxes.push(craft(-.674, braking ? 1.31 : .90, braking ? .64 : 1.54, .29, .15, .16, braking ? p.peril : p.amber, 'tile', 'dressed'));
  return boxes;
}

export function lanternTram(pose: TramPose, load: LanternRailLoad, roll: number, brake: boolean, stalled: boolean, strain = 0) {
  const local = chassis(roll, brake, stalled), world: CubeArt[] = [];
  for (const [side, kind] of [['left', load.loaded.left], ['right', load.loaded.right]] as const) {
    const dx = side === 'left' ? -.46 : .46;
    local.push(craft(dx, .633, -.87, .83, .036, .81, kind ? p.ochre : p.slate, 'tile', 'dressed'));
    if (kind) local.push(...packageBoxes(kind, dx + (stalled ? .09 * Math.sign(dx) : 0), .67, -.88, .93));
  }
  if (load.ballast) {
    local.push(craft(.03, .691, -.31, .54, .18, .36, p.slate, 'stone', 'dressed'),
      craft(.03, .849, -.30, .33, .069, .16, p.blue, 'tile', 'dressed'));
  }
  if (load.strap > 13 && Object.keys(load.loaded).length) {
    const slack = strain > 61 || load.strap < 35, pigment = slack ? p.peril : p.cream;
    const h = 1.18 + load.strap * .002;
    for (const dz of [-.46, -1.24]) {
      local.push(beam({ x: -.91, y: .91, z: dz }, { x: -.49, y: h, z: dz }, .10, .087, pigment, 'cloth'),
        beam({ x: -.50, y: h, z: dz }, { x: .49, y: h - .019, z: dz }, .10, .087, pigment, 'cloth'),
        beam({ x: .49, y: h - .019, z: dz }, { x: .91, y: .91, z: dz }, .10, .087, pigment, 'cloth'));
    }
  }
  if (load.integrity <= 1) local.push(craft(0, .83, -1.62, .68, .078, .075, p.peril, 'lamp'));
  placeBoxes(world, pose, local);
  return lanternGroup('tram', pose, world, pose.y + .53);
}

function dispatchControls(rail: LanternRailState, tick: number, reduced: boolean) {
  const { x, z } = station.switch, trim = branchColor(rail.switch);
  const way = rail.switch === 'iron' ? 1 : -1;
  const boards = [beam({ x, y: .85, z }, { x: x + way * .40, y: 1.46, z: z + .14 }, .122, .112, p.brass, 'tile'),
    craft(x + way * .40, 1.39, z + .14, .26, .18, .23, trim, 'lamp', 'dressed'),
    craft(x + 1.20 + way * .34, 2.17, z - .39, .49, .25, .062, trim, 'lamp')];
  const selected = chevron({ x: .84 * way, z: 4.42 }, way * 2.04, () => .071, trim, .91);
  boards.push(...lanternLens({ x: -.81, y: .05, z: station.fork.z + .16 }, trim, .65));
  const effects: PropGroup[] = [lanternGroup('switch-selected', station.switch, boards, .92),
    lanternGroup('fork-selected', station.fork, selected, .08, true)];
  if (rail.cargo.loaded.left && rail.cargo.loaded.right && rail.tram.progress <= .75) {
    const { x, z } = station.balance, side = lanternRailFirstBendTray(rail);
    const slot = rail.cargo.loaded.left === 'seal' ? 'left' : 'right';
    const expected = { x: x + (side === 'left' ? -.34 : .34), y: .94, z }, tint = side === slot ? p.jade : p.amber;
    const marker = lanternLens(expected, tint, .58);
    marker.push(...inlay({ x, z: z + 1.08 }, () => .04, tint, .62, 12));
    effects.push(lanternGroup('transfer-reading', station.balance, marker, .88));
  }
  if (rail.room === 'gallery' && (rail.herdBellArmed || rail.herdYieldUntil > tick)) {
    const bright = rail.herdBellArmed ? p.amber : p.frost;
    const t = reduced || rail.herdBellArmed ? .31 : (tick % 36) / 36;
    effects.push(lanternGroup('bell-low-tone', station.bell, inlay(station.bell, () => .041, bright, 1.11 + t, 17), .05, true));
    effects.push(lanternGroup('crossing-signal', station.crossing,
      lanternLens({ x: station.crossing.x + 1.58, y: .09, z: station.crossing.z }, bright, .69), .68));
  }
  return effects;
}

function loadStands(rail: LanternRailState, player: LanternArtPlayer) {
  if (rail.room !== 'yard') return [];
  const pouches = [
    { kind: 'seal' as const, color: p.amber, point: station.seal },
    { kind: 'rootstock' as const, color: p.jade, point: station.rootstock },
  ];
  const loading = Object.values(rail.cargo.loaded), carrying = rail.cargo.carry.guest;
  return pouches.flatMap(({ kind, color, point }) => {
    if (carrying === kind) {
      const yaw = player.yaw ?? Math.PI, x = player.x + Math.sin(yaw) * .84, z = player.z + Math.cos(yaw) * .84;
      return [lanternGroup(`load-${kind}`, { x, z }, packageBoxes(kind, x, player.y + .74, z, .87), player.y + .94)];
    }
    if (loading.includes(kind) || Object.values(rail.cargo.carry).includes(kind)) return [];
    return [lanternGroup(`load-${kind}`, point, [...packageBoxes(kind, point.x, .66, point.z, 1.06),
      craft(point.x, 1.42, point.z, .30, .089, .27, color, 'lamp', 'dressed')], .89)];
  });
}

export function railMotion(rail: LanternRailState, player: LanternArtPlayer, tick: number, reduced: boolean) {
  const cart = lanternRailCart(rail), roll = reduced ? .3 : rail.tram.progress * 2.1;
  const effects = [lanternTram(cart, rail.cargo, roll, rail.tram.brake, rail.tram.stalled !== null, rail.tram.strain),
    ...dispatchControls(rail, tick, reduced), ...loadStands(rail, player)];
  if (rail.tram.stalled) effects.push(lanternGroup('tram-stalled-inlay', cart, inlay(cart, () => .03, p.peril, 1.62, 19), .035, true));
  if (rail.room === 'yard' && rail.cargo.ballast) effects.push(lanternGroup('yard-seat-ballast', station.ballast,
    [craft(station.ballast.x, .66, station.ballast.z, .55, .18, .42, p.blue, 'lamp', 'dressed')], .74));
  return effects;
}
