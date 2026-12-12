import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { paintCitizen } from '../../free-roam/renderers/lifeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { beam, inlay } from './orchardArtKit';
import { glassDiamond, glassLamp, mothglassAt, mothglassGroup, mothglassPalette as p, mothglassPlaced } from './mothglassArtKit';
import { mothglassBed, mothglassLayout as at, type MothglassBed, type MothglassSide } from './mothglassLayout';
import { readyMothglassLot, type MothglassState } from './mothglassState';

export function mothglassGateArt(state: MothglassState) {
  const locked = state.phase === 'nursery', { z, opening } = at.wall;
  const y = locked ? .06 : 4.83, h = locked ? 3.16 : .43, count = 9;
  const width = opening * 2 - .22;
  const parts: CubeArt[] = [];
  for (let i = 0; i < count; i++) {
    const x = ((i + .5) / count - .5) * width;
    parts.push(craft(x, y, z, .191, h + Math.sin((i + .5) * Math.PI / count) * .28,
      .25, i % 2 ? p.ink : p.storm, 'tile', 'dressed'));
    if (locked) parts.push({ ...craft(x, y + .28, z + .126, .056, h - .42, .056,
      i % 2 ? p.glaze : p.blue, 'salt', 'dressed'), alpha: .89 });
  }
  for (const rise of locked ? [.33, 1.62, 2.91] : [.11, .44]) parts.push(craft(0, y + rise, z + .141,
    width, .122, .143, p.copper, 'timber', 'dressed'));
  if (locked) parts.push(...glassLamp(0, 1.57, z + .28, .46, p.amber, p.bronze));
  const threshold = [-1, 1].map(side => craft(side * 1.80, .09, z + .03, .18, .078, 3.14,
    locked ? p.blue : p.spring, locked ? 'tile' : 'lamp', 'dressed'));
  return [mothglassGroup('inner-lift-glasswork', { x: 0, z }, parts, y + h * .45),
    mothglassGroup('inner-threshold-live', { x: 0, z }, threshold, .09, true)];
}

function pollinatedBed(bed: MothglassBed, tick: number, reduced: boolean) {
  const { x, z, side, tone } = bed;
  const bank = side === 'west' ? -1 : 1, nodes: CubeArt[] = [];
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 2 / 5, waving = reduced ? 0 : Math.sin(tick * .081 + i * .87) * .07;
    const stem = { x: x + Math.sin(angle) * .72, y: .37, z: z + Math.cos(angle) * .56 };
    const shoot = { ...stem, y: .91 + .14 * hash(i, 12, 81) + waving };
    nodes.push(craft(stem.x, stem.y, stem.z, .078, shoot.y - stem.y, .076, p.leaf, 'cloth', 'dressed'),
      craft(shoot.x, shoot.y, shoot.z, .199, .158, .192, p.minted, 'lamp', 'outcrop', angle));
    for (const petal of [-1, 1]) {
      nodes.push({ ...beam(shoot, { x: shoot.x + Math.sin(angle + petal) * .29, y: shoot.y + .18,
        z: shoot.z + Math.cos(angle + petal) * .29 }, .156, .056, p.spring, 'salt'), shape: 'outcrop' });
    }
    if (i % 2 === 0) {
      const drift = reduced ? .59 : (tick * .009 + i * .37) % 1;
      nodes.push({ ...craft(shoot.x + waving, shoot.y + .35 + drift * .43, shoot.z, .082, .081, .081,
        tone === 'blue' ? p.ice : p.amberPale, 'lamp', 'outcrop', angle), alpha: .92 - drift * .55 });
    }
  }
  const vane = { x: x + bank * 1.25, z: z + .81 };
  nodes.push(craft(vane.x, .14, vane.z, .094, 1.28, .094, p.bronze, 'timber', 'dressed'),
    ...[-1, 1].map(side => ({ ...craft(vane.x + side * .162, 1.22, vane.z, .314, .071, .23, p.spring,
      'lamp', 'outcrop', side * -.32), riseX: side * .112 })),
    { ...craft(vane.x, 1.28, vane.z, .14, .17, .14, p.minted, 'lamp', 'outcrop'), riseZ: .073 });
  const markers = [...inlay(bed, () => .047, shade(p.spring, .97), 1.99, 12),
    glassDiamond({ x, z: z + 1.49 }, .047, .36, p.minted)];
  return [mothglassGroup(`bloomed-${bed.id}`, bed, nodes, 1.07),
    mothglassGroup(`bloomed-paving-${bed.id}`, bed, markers, .07, true)];
}

export function mothglassBloomArt(state: MothglassState, reduced: boolean) {
  return state.bloomed.flatMap(id => {
    const bed = mothglassBed(id);
    return bed ? pollinatedBed(bed, state.tick, reduced) : [];
  });
}

type Carrier = Position & { yaw: number };

function seedTray(id: string, at: Point, y: number, site: MothglassSide, yaw = 0) {
  const box = [craft(0, 0, 0, 1.21, .115, .81, p.bronze, 'timber', 'dressed'),
    craft(0, .105, 0, 1.13, .28, .72, site === 'west' ? p.storm : p.rust, 'tile', 'dressed'),
    craft(0, .367, 0, 1.23, .08, .79, p.chalk, 'cloth', 'dressed'),
    craft(0, .425, 0, .95, .05, .13, p.gold, 'cloth', 'dressed', -.33),
    craft(0, .44, 0, .20, .081, .20, p.minted, 'lamp', 'outcrop', Math.PI * .25)];
  for (const side of [-1, 1]) box.push(craft(side * .553, .14, 0, .135, .203, .59, p.gold, 'tile', 'dressed'),
    craft(side * .29, .404, .19, .111, .073, .15, p.amberPale, 'tile', 'outcrop'));
  return mothglassGroup(id, at, mothglassPlaced(mothglassAt(at, y), box, yaw), y + .19);
}

export function mothglassTrayArt(state: MothglassState, player?: Carrier): PropGroup[] {
  const { tray } = state;
  if (tray.kind === 'empty') {
    if (state.phase !== 'gallery') return [];
    return (['west', 'east'] as const).flatMap(side => readyMothglassLot(state.bloomed, side)
      ? [seedTray(`harvest-ready-${side}`, at.harvest[side], .86, side)] : []);
  }
  if (!tray.site) return [];
  if (tray.kind === 'filed') return [seedTray('filed-seed-tray', at.desk, .87, tray.site, -.14)];
  if (tray.kind === 'carried' && player) return [seedTray('carried-seed-tray', {
    x: tray.x + Math.sin(player.yaw) * .64, z: tray.z + Math.cos(player.yaw) * .64,
  }, tray.y + .087, tray.site, player.yaw)];
  return [seedTray('seed-tray', tray, tray.kind === 'carried' ? tray.y + .10 : .86, tray.site)];
}

export function mothglassKeeperArt(state: MothglassState, reduced: boolean) {
  const { keeper, tick } = state, moving = keeper.job === 'walking' || keeper.job === 'returning';
  const holding = keeper.job === 'holding', offset = reduced ? 0 : Math.sin(tick * (moving ? .24 : .075));
  const boxes: CubeArt[] = [];
  const headwear = [craft(0, 2.01, -.04, 1.38, .19, 1.20, p.ink, 'cloth', 'dressed'),
    craft(0, 2.17, -.08, .93, .17, .88, p.glaze, 'cloth', 'dressed')];
  paintCitizen(boxes, keeper, p.storm, 0xae775c, { stride: moving ? offset * .60 : 0,
    wave: moving ? 0 : holding ? .35 : .11 + offset * .09, working: holding, headwear });
  const kit = [craft(0, .495, .298, .51, .64, .12, p.copper, 'cloth', 'dressed'),
    craft(.324, .92, .40, .134, .133, .097, p.gold, 'tile', 'dressed')];
  return mothglassGroup('keeper-tamin', keeper, [...boxes, ...mothglassPlaced(keeper, kit, keeper.yaw)], 1.14);
}
