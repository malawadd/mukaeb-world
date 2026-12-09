import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, pottery } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { archiveGlyph, archiveRing, threadglassGroup as group, threadglassPigment as p, threadglassPlaced as placed } from './threadglassArtKit';
import { threadglassLayout as at, threadglassModes, threadglassPlates, threadglassReaders, type ThreadglassPlate } from './threadglassLayout';

export const plateArt = {
  west: { bright: p.amber, glaze: p.darkAmber, glyph: 'diamond', radius: 1.18, yaw: 0 },
  east: { bright: p.teal, glaze: p.darkTeal, glyph: 'bars', radius: 1.18, yaw: Math.PI * .5 },
  crown: { bright: p.teal, glaze: p.shale, glyph: 'diamond', radius: 1.33, yaw: 0 },
} as const;

const floorAt = (point: Point): Position => ({ ...point, y: 0 });

function lowTable(id: string, point: Point, width: number, tint: number, contents: readonly CubeArt[]) {
  const origin = floorAt(point);
  const parts = [craft(0, .035, 0, width + .16, .16, 1.10, p.shale, 'stone', 'dressed'),
    craft(0, .18, 0, width - .12, .07, .82, p.binding, 'timber', 'dressed'),
    craft(0, .67, 0, width + .14, .15, 1.02, p.copper, 'timber', 'dressed'),
    craft(0, .815, 0, width - .19, .058, .81, tint, 'cloth', 'dressed'),
    ...[-1, 1].flatMap(a => [-1, 1].map(b => craft(a * (width * .5 - .16), .18, b * .38, .17, .51, .18, p.binding, 'timber', 'dressed'))),
  ];
  return group(id, { ...origin, y: .65 }, placed(origin, [...parts, ...contents]));
}

function folioBundle(x: number, y: number, z: number, width: number, tint: number): CubeArt[] {
  return [craft(x, y, z, width, .078, width * .71, p.binding, 'timber', 'dressed'),
    craft(x, y + .074, z, width - .07, .074, width * .66, p.plaster, 'cloth', 'dressed'),
    craft(x, y + .147, z, width, .051, width * .71, tint, 'cloth', 'dressed'),
    craft(x + width * .25, y + .193, z, .071, .021, width * .69, p.polished, 'tile', 'dressed')];
}

function workTables() {
  const handoff = lowTable('south-worktable', at.worktable, 2.22, p.felt, [
    ...folioBundle(-.61, .89, .09, .79, p.copper), ...folioBundle(-.49, 1.06, .06, .65, p.felt),
    ...pottery(.79, .86, -.22, .47, p.copper), craft(.24, .88, .22, .47, .089, .24, p.chalk, 'salt', 'outcrop', .24),
  ]);
  const tray = floorAt(at.resinDesk);
  const resin = group('resin-dish', { ...tray, y: .28 }, placed(tray, [craft(0, .018, .55, .80, .13, .63, p.violet, 'stone', 'dressed'),
    craft(0, .15, .55, .62, .11, .45, p.binding, 'tile', 'dressed'),
    ...pottery(-.16, .248, .55, .36, p.copper), ...pottery(.17, .25, .58, .29, p.lavender)]));
  const pedestal = floorAt(at.folio);
  const cabinet = group('folio-dais', { ...pedestal, y: .53 }, placed(pedestal, [
    craft(0, .015, 0, 2.34, .18, 1.78, p.shale, 'stone', 'dressed'),
    craft(0, .185, 0, 2.01, .18, 1.51, p.violet, 'brick', 'dressed'),
    craft(0, .35, 0, 1.47, .52, 1.21, p.stone, 'stone', 'dressed'),
    craft(0, .87, 0, 1.86, .143, 1.64, p.copper, 'tile', 'dressed'),
    craft(0, 1.01, 0, 1.47, .058, 1.15, p.felt, 'cloth', 'dressed'),
    craft(0, .53, .614, .62, .26, .09, p.shale, 'tile', 'dressed'),
    craft(0, .62, .666, .21, .19, .07, p.polished, 'tile', 'dressed'),
  ]));
  return [handoff, resin, cabinet];
}

function readerStations() {
  return threadglassReaders.map(side => {
    const tint = plateArt[side].bright;
    const origin = floorAt(at.readers[side]);
    const parts: CubeArt[] = [craft(0, .025, 0, 1.33, .23, 1.07, p.dusk, 'stone', 'dressed'),
      craft(0, .25, 0, .88, .48, .76, p.stone, 'stone', 'dressed'),
      craft(0, .72, -.015, 1.35, .169, 1.00, p.binding, 'timber', 'dressed'),
      { ...craft(0, .89, -.028, 1.06, .084, .77, p.felt, 'cloth', 'dressed'), riseZ: -.26 },
      ...[-1, 1].map(sign => craft(sign * .55, .82, -.40, .117, .88, .16, p.copper, 'timber', 'dressed')),
      craft(0, 1.52, -.39, 1.27, .133, .21, p.copper, 'timber', 'dressed'),
      craft(0, 1.04, -.29, .94, .42, .067, p.olive, 'cloth', 'dressed'),
      craft(0, .94, .39, .62, .053, .12, tint, 'tile', 'dressed')];
    for (let i = 0; i < 5; i++) parts.push(craft((i - 2) * .13, 1.13 + Math.abs(i - 2) * .039, -.25,
      .075, .237, .025, shade(tint, .86), 'cloth', 'dressed'));
    return group(`reader-${side}`, { ...origin, y: .74 }, placed(origin, parts, side === 'west' ? .24 : -.24));
  });
}

function recordingStations() {
  const origin = floorAt(at.traceStart);
  const turntable = group('recorder-ring', { ...origin, y: .07 }, [
    craft(origin.x, .041, origin.z, 2.39, .052, 2.34, p.shale, 'tile', 'dressed', Math.PI * .25),
    ...archiveRing({ ...origin, y: .10 }, 1.31, 1.31, p.copper, .158, 12),
    ...archiveRing({ ...origin, y: .108 }, 1.08, 1.08, p.chalk, .067, 12),
    ...archiveGlyph({ ...origin, y: .106 }, p.chalk, 'diamond', 1.16),
  ], true);
  const uprights = group('recorder-lamp-stands', { ...origin, y: 1.1 }, [-1, 1].flatMap(side => {
    const x = origin.x + side * 1.72, z = origin.z + .44;
    return [craft(x, .046, z, .53, .13, .45, p.shale, 'stone', 'dressed'),
      craft(x, .18, z, .137, 1.76, .15, p.binding, 'timber', 'dressed'),
      craft(x, 1.87, z, .40, .075, .36, p.copper, 'tile', 'dressed')];
  }));
  const racks = threadglassModes.map(mode => {
    const atMode = floorAt(at.modes[mode]), linear = mode === 'line', tint = linear ? p.chalk : p.lavender;
    const glyph = archiveGlyph({ x: 0, y: .64, z: .015 }, tint, linear ? 'bars' : 'diamond', .72, linear ? Math.PI * .5 : 0);
    return group(`mode-${mode}-rack`, { ...atMode, y: .42 }, placed(atMode, [
      craft(0, .025, 0, 1.08, .16, .73, p.shale, 'stone', 'dressed'),
      craft(0, .18, 0, .86, .40, .62, p.binding, 'timber', 'dressed'),
      craft(0, .56, 0, 1.00, .073, .74, p.felt, 'cloth', 'dressed'),
      craft(0, .28, .335, .36, .14, .055, tint, 'tile', 'dressed'), ...glyph,
    ]));
  });
  return [turntable, uprights, ...racks];
}

function gateFooting() {
  return threadglassReaders.map(side => {
    const atGate = floorAt(at.gates[side]);
    const rails = [-1, 1].flatMap(sign => [-1, 1].flatMap(end => [
      craft(atGate.x + sign * 1.13, .043, atGate.z + end * 1.34, .087, .042, 1.63, p.chalk, 'tile', 'dressed'),
      craft(atGate.x + sign * 1.13, .045, atGate.z + end * 2.23, .21, .044, .21, plateArt[side].bright, 'tile', 'dressed'),
    ]));
    return group(`warden-clearance-${side}`, atGate, rails, true);
  });
}

function sealPlate(plate: ThreadglassPlate) {
  const atPlate = floorAt(at.plates[plate]), lock = floorAt(at.latches[plate]);
  const { bright, glaze, radius, glyph, yaw } = plateArt[plate];
  const base = [craft(atPlate.x, .015, atPlate.z, radius * 2.50, .070, radius * 2.50, p.shale, 'stone', 'dressed', Math.PI / 4),
    craft(atPlate.x, .070, atPlate.z, radius * 2.06, .071, radius * 2.06, glaze, 'tile', 'dressed', Math.PI / 4),
    ...archiveRing({ ...atPlate, y: .151 }, radius, radius, p.copper, .146, 12),
    ...archiveRing({ ...atPlate, y: .154 }, radius * .79, radius * .79, bright, .050, 12, .72),
    ...archiveGlyph({ ...atPlate, y: .163 }, bright, glyph, radius * 1.37, yaw)];
  if (plate === 'crown') base.push(...archiveGlyph({ ...atPlate, y: .170 }, p.amber, 'diamond', .88, Math.PI / 4));
  const pedestal = [craft(0, .028, 0, 1.06, .17, .82, p.shale, 'stone', 'dressed'),
    craft(0, .192, 0, .80, .44, .65, p.violet, 'stone', 'dressed'),
    craft(0, .635, 0, .97, .105, .79, p.copper, 'tile', 'dressed'),
    craft(0, .313, .341, .61, .14, .072, glaze, 'tile', 'dressed'),
    craft(0, .362, .382, .23, .067, .052, bright, 'lamp', 'dressed')];
  const middle = { x: (atPlate.x + lock.x) * .5, z: (atPlate.z + lock.z) * .5, y: .045 };
  const lead = beam({ ...lock, y: .042 }, { ...atPlate, y: .042 }, .093, .035, p.copper, 'tile');
  return [group(`plate-${plate}-conduit`, middle, [lead], true), group(`plate-${plate}`, { ...atPlate, y: .08 }, base, true),
    group(`latch-${plate}`, { ...lock, y: .4 }, placed(lock, pedestal, plate === 'west' ? .27 : -.27))];
}

export function archiveStations() {
  return [...workTables(), ...readerStations(), ...recordingStations(), ...gateFooting(), ...threadglassPlates.flatMap(sealPlate)];
}
