import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, pottery, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { crownLaneTint } from './crownArtDeck';
import { arrowStroke, cornerLantern, crownGroup, crownPigments as p, markerDiamond, positioned } from './crownArtKit';
import { crownLanes, crownLayout as layout, type CrownRoute } from './crownLayout';

export const outletIds: readonly CrownRoute[] = ['public', 'service'];

function inletSluice(id: CrownRoute) {
  const at = layout.mouths[id], size = id === 'public' ? 5.56 : 5.13;
  const boxes = [craft(0, -2.50, 0, size + .28, 2.48, 2.27, p.ink, 'stone', 'dressed'),
    craft(0, -.69, .33, size, .61, 2.37, p.teal, 'tile', 'dressed'),
    craft(0, -.17, .49, size + .22, .17, 2.19, p.sea, 'tile', 'dressed'),
    craft(0, .12, -.84, size - .25, 4.51, .54, p.ink, 'brick', 'dressed')];
  for (const side of [-1, 1]) {
    const x = side * size * .43;
    boxes.push(craft(x, -2.26, .35, .77, 6.62, .72, p.slate, 'brick', 'dressed'),
      craft(x, .30, .61, .85, 3.26, .19, p.teal, 'tile', 'dressed'),
      craft(x, 3.36, .64, .98, .20, .28, p.gold, 'tile', 'dressed'),
      craft(x * .98, 1.16, .75, .15, 2.13, .13, p.sea, 'tile', 'dressed'));
  }
  boxes.push(craft(0, 4.41, -.01, size + .41, .64, .87, p.worn, 'brick', 'dressed'),
    craft(0, 4.75, .48, size + .13, .112, .251, p.gold, 'tile', 'dressed'));
  return crownGroup(`sluice-frame-${id}`, { ...at, y: at.y + 1.93 }, positioned(at, boxes));
}

function splitter() {
  const at = { x: 0, z: -16.33, y: 0 };
  const boxes = [craft(at.x, -.09, at.z, 5.88, 2.45, 2.81, p.ink, 'stone', 'dressed'),
    craft(at.x, 2.29, at.z, 5.08, 4.39, 2.35, p.slate, 'brick', 'dressed'),
    craft(at.x, 6.50, at.z, 5.57, .53, 2.74, p.teal, 'tile', 'dressed'),
    craft(at.x, 6.98, at.z, 4.31, 1.33, 2.19, p.worn, 'stone', 'outcrop'),
    craft(at.x, 4.94, at.z + 1.34, 3.43, .36, .24, p.bronze, 'tile', 'dressed')];
  for (const side of [-1, 1]) {
    const eye = { x: side * 1.2, z: at.z + 1.40, y: 3.81 };
    boxes.push(craft(eye.x, eye.y, eye.z, .71, 1.05, .14, p.ink, 'tile', 'dressed'),
      craft(eye.x, eye.y + .16, eye.z + .095, .49, .76, .071, side < 0 ? p.jade : p.blue, 'lamp', 'dressed'),
      ...cornerLantern({ x: side * 2.53, z: at.z + 1.02, y: 2.48 }, p.amber, .76));
  }
  return crownGroup('north-splitter-tower', { ...at, y: 4.1 }, boxes);
}

function bench(id: string, at: Position, color: number, height: number, yaw = 0) {
  const boxes = [craft(-.76, 0, -.09, .33, height, .72, p.timber, 'timber', 'dressed'),
    craft(.76, 0, -.09, .33, height, .72, p.timber, 'timber', 'dressed'),
    craft(0, height, -.07, 2.06, .18, .93, p.patina, 'timber', 'dressed'),
    craft(0, height + .023, .374, 1.77, .12, .049, color, 'tile', 'dressed'),
    craft(0, .29, -.05, 1.39, .13, .61, p.slate, 'stone', 'dressed')];
  return crownGroup(`table-${id}`, { ...at, y: at.y + height * .6 }, positioned(at, boxes, yaw));
}

function wheelConsole() {
  const at = layout.wheel, pier = { x: at.x - .64, z: at.z, y: at.y };
  const boxes = [craft(pier.x, pier.y, pier.z, 1.23, .21, 1.64, p.ink, 'stone', 'dressed'),
    craft(pier.x, .21, pier.z, .91, 1.59, 1.04, p.teal, 'tile', 'dressed'),
    craft(pier.x + .28, 1.67, pier.z, .63, .27, 1.62, p.bronze, 'tile', 'dressed'),
    ...cornerLantern({ x: pier.x - .46, z: pier.z + .88, y: .18 }, p.amber, .84)];
  return crownGroup('rim-wheel-console', { ...at, y: 1.1 }, boxes);
}

function racks() {
  const aspects: PropGroup[] = [];
  for (const [index, at] of layout.rack.entries()) {
    const base = { ...at, z: at.z + .60 };
    aspects.push(bench(`ballast-${index}`, { ...base, z: base.z - .12 }, index === 1 ? p.copper : p.frost, .46),
      crownGroup(`ballast-rack-mark-${index}`, at, markerDiamond(at, .97, index === 1 ? p.copper : p.jade), true));
  }
  const reset = { ...layout.reset, z: layout.reset.z + .50 };
  return [...aspects, bench('reset', reset, p.amber, .91, -.21), crownGroup('safe-reset-lantern', reset,
    cornerLantern({ ...reset, x: reset.x + 1.20, y: 0 }, p.amber, 1))];
}

function callerPanels() {
  return crownLanes.flatMap((lane, index) => {
    const station = layout.panels[lane], at = { ...station, x: station.x + .55 }, tint = crownLaneTint[lane];
    const boxes = [craft(0, 0, 0, .86, .21, 1.03, p.ink, 'stone', 'dressed'),
      craft(0, .16, 0, .66, 1.45, .95, p.teal, 'tile', 'dressed'),
      { ...craft(0, 1.59, 0, .81, .20, 1.12, p.worn, 'tile', 'dressed'), riseX: -.17 },
      craft(.37, 1.03, 0, .105, .325, .69, shade(tint, .84), 'tile', 'dressed')];
    for (let i = 0; i <= index; i++) boxes.push(craft(.431, 1.08, (i - index * .5) * .19, .06, .18, .112, tint, 'lamp', 'dressed'));
    const pointer = { ...station, x: station.x + 2.35, z: station.z + .89 };
    return [crownGroup(`caller-board-${lane}`, { ...at, y: .90 }, positioned(at, boxes, Math.PI)),
      crownGroup(`dry-caller-safe-post-${lane}`, { ...pointer, y: 1.17 }, cornerLantern(pointer, tint, lane === 'low' ? 1.36 : .91)),
      crownGroup(`dry-caller-approach-${lane}`, station, [...markerDiamond(station, 1.07, tint, .15),
        ...arrowStroke(station, -Math.PI / 2, .705, tint, .14)], true)];
  });
}

function storageShelter() {
  const at = { x: -14.8, y: 0, z: 12.1 }, boxes: CubeArt[] = [];
  for (const side of [-1, 1]) {
    const z = at.z + side * 1.4;
    boxes.push(craft(at.x, .01, z, 1.80, .34, .74, p.ink, 'stone', 'dressed'),
      craft(at.x + .71, .34, z, .25, 2.83, .24, p.timber, 'timber', 'dressed'),
      beam({ x: at.x + .71, y: 2.03, z }, { x: at.x - .25, y: 3.13, z }, .122, .15, p.bronze));
  }
  for (let i = 0; i < 6; i++) {
    boxes.push(craft(at.x, 3.05, at.z + (i - 2.5) * .53, 2.41, .15, .55, i % 3 ? p.teal : p.chalk, 'cloth', 'dressed'),
      ...pottery(at.x - .33, .37, at.z + (i - 2.5) * .42, .44, i % 2 ? p.teal : p.clay));
  }
  return crownGroup('dry-crew-refuge', { ...at, y: 1.75 }, boxes);
}

export function crownStations() { return [splitter(), ...outletIds.map(inletSluice), wheelConsole(), ...racks(), ...callerPanels(), storageShelter()]; }
