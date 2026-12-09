import { craft } from '../../free-roam/renderers/storybookKit';
import { beam } from './orchardArtKit';
import { arrowStroke, crownGroup, crownPigments as p, markerDiamond, positioned } from './crownArtKit';
import { crownCableRails, crownCableStud, crownHeight, crownLayout as at, crownOther, crownSign } from './crownLayout';
import type { CrownBallast, CrownState } from './crownState';

const outlets = ['public', 'service'] as const;

export function crownCradleArt(item: CrownBallast, state: CrownState, reduced: boolean) {
  const y = item.y + (item.status === 'rack' ? .52 : item.status === 'carried' ? -.32 : .055), point = { ...item, y };
  const clamped = item.status === 'caught' || item.status === 'tethered', fitted = state.cycle === 2 && !!state.records[1]?.cableCatch;
  const color = clamped ? p.frost : fitted ? p.jade : p.amber;
  const angle = item.status === 'loose' && !reduced ? Math.sin(state.tick * .044) * Math.min(.18, Math.abs(item.velocity) * .027) : 0;
  const body = [craft(0, .11, 0, 1.24, .52, .94, p.timber, 'timber', 'dressed'),
    craft(0, .67, 0, 1.20, .11, .91, p.patina, 'timber', 'dressed'),
    craft(0, .46, .501, .47, .17, .065, color, clamped ? 'lamp' : 'tile', 'dressed')];
  for (const side of [-1, 1]) {
    body.push(craft(side * .43, .05, 0, .20, .13, 1.16, p.ink, 'tile', 'dressed'),
      craft(side * .38, .17, 0, .146, .63, .98, p.bronze, 'tile', 'dressed'),
      craft(side * .60, .08, .44, .20, .28, .25, fitted ? p.jade : p.copper, 'tile', 'dressed'));
  }
  const boxes = positioned(point, body, angle);
  if (item.status === 'tethered') {
    boxes.push(...markerDiamond({ ...point, y: item.y }, .95, p.amber, .115));
    for (const side of [-1, 1]) boxes.push(beam({ ...point, x: point.x + side * .45, y: point.y + .37 },
      { ...point, x: point.x + side * .91, y: item.y + .13, z: point.z - .78 }, .083, .073, p.amber, 'lamp'));
  }
  if (item.status === 'caught' && item.cableReleasedTick !== undefined) boxes.push(...markerDiamond({ ...point, y: item.y }, 1.06, p.frost, .141));
  return crownGroup('wicker-cable-cradle', { ...point, y: y + .35 }, boxes);
}

export function crownCableStations(state: CrownState) {
  if (state.options.dispatch !== 'cable') return [];
  const rack = at.cableRack;
  const base = [craft(rack.x, .048, rack.z, 1.61, .158, 1.23, p.ink, 'stone', 'dressed'),
    craft(rack.x, .33, rack.z, 1.46, .161, 1.08, p.slate, 'stone', 'dressed'),
    craft(rack.x, .44, rack.z, 1.47, .077, 1.07, p.timber, 'timber', 'dressed'),
    craft(rack.x, .30, rack.z + .54, .91, .13, .066, p.amber, 'lamp', 'dressed'),
    ...markerDiamond(rack, 1.09, p.amber, .13)];
  const benches = [crownGroup('cable-freight-rack', { ...rack, y: .29 }, base)];
  if (state.cycle !== 1) return benches;
  const returnOutlet = state.gate && crownOther(state.gate);
  const studs = crownCableRails.flatMap(lane => outlets.map(outlet => {
    const mark = crownCableStud(lane, outlet), point = { ...mark, y: crownHeight(mark.x, mark.z, state) };
    const active = outlet === returnOutlet, tint = active ? p.amber : p.patina;
    const shapes = [...markerDiamond(point, .88, tint, active ? .16 : .087),
      ...arrowStroke({ ...point, y: point.y + .02 }, crownSign(outlet) * Math.PI / 2, 1.06, tint, .112),
      craft(point.x, point.y + .085, point.z - .80, .55, .18, .37, p.bronze, 'tile', 'dressed'),
      craft(point.x, point.y + .28, point.z - .83, .24, .27, .22, tint, active ? 'lamp' : 'tile', 'dressed')];
    return crownGroup(`cable-stud-${lane}-${outlet}`, { ...point, y: point.y + .19 }, shapes);
  }));
  return [...benches, ...studs];
}
