import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { crownLaneTint } from './crownArtDeck';
import { arrowStroke, crownGroup, crownPigments as p, positioned } from './crownArtKit';
import { outletIds } from './crownArtStations';
import { crownHeight, crownLanes, crownLayout as layout, crownSign, type CrownRoute } from './crownLayout';
import type { CrownState } from './crownState';

function roundWheel(at: Position, radius: number, angle: number, color: number, active: boolean) {
  const count = 14, boxes: CubeArt[] = [];
  const around = (turn: number, length: number, z = at.z) => ({ x: at.x + Math.cos(turn) * length, y: at.y + Math.sin(turn) * length, z });
  for (let i = 0; i < count; i++) {
    const bearing = i * Math.PI * 2 / count + angle, end = bearing + Math.PI * 2 / count;
    boxes.push(beam(around(bearing, radius), around(end, radius), radius * .18, radius * .199,
      shade(color, i % 2 ? 1.17 : .91), 'tile'),
    beam(around(bearing, radius * .80, at.z + .099), around(end, radius * .80, at.z + .099), radius * .07,
      radius * .083, i % 3 ? p.gold : p.frost, active && i % 3 === 0 ? 'lamp' : 'tile'));
    if (i % 2 === 0) {
      const lip = around(bearing, radius * .94, at.z + .29);
      boxes.push(beam({ ...at, z: at.z - .035 }, around(bearing, radius * .78), radius * .099, radius * .09, p.bronze, 'timber'),
        craft(lip.x, lip.y - radius * .052, lip.z, radius * .117, radius * .116, radius * .124, p.gold, 'tile', 'dressed'));
    }
  }
  boxes.push(craft(at.x, at.y - radius * .22, at.z, radius * .50, radius * .45, radius * .42, p.ink, 'tile', 'dressed'),
    craft(at.x, at.y - radius * .13, at.z + radius * .26, radius * .30, radius * .26, radius * .17,
      active ? p.frost : p.patina, active ? 'lamp' : 'tile', 'dressed'));
  return boxes;
}

function outletWheel(state: CrownState, id: CrownRoute, reduced: boolean) {
  const mouth = layout.mouths[id], at = { ...mouth, y: mouth.y + 2.15, z: mouth.z + .08 };
  const active = (state.threat?.outlet ?? state.gate) === id;
  const spin = active && !reduced ? state.tick * (state.phase === 'sweep' ? .043 : .018) : 0;
  const boxes = roundWheel(at, 1.86, active ? spin + .512 : -.13, active ? p.sea : p.teal, active);
  const gateY = active ? mouth.y + 2.21 : mouth.y + .93;
  for (let i = 0; i < 8; i++) {
    const x = mouth.x + (i - 3.5) * .48;
    boxes.push(craft(x, gateY, mouth.z - .31, .438, 1.23, .23, shade(p.teal, .78 + i % 3 * .14), 'tile', 'dressed'),
      craft(x, gateY + 1.16, mouth.z - .164, .44, .10, .13, p.bronze, 'tile', 'dressed'));
  }
  return crownGroup(`outlet-wheel-${id}`, at, boxes);
}

function sluiceFlow(state: CrownState, id: CrownRoute, reduced: boolean) {
  const mouth = layout.mouths[id], side = crownSign(id);
  const selected = (state.threat?.outlet ?? state.gate) === id, flood = selected && state.phase === 'sweep';
  const shadeBase = flood ? 0x4bc1cb : selected ? 0x378a96 : 0x446674, bands = selected ? 7 : 4;
  const boxes: CubeArt[] = [], run = selected ? 19.18 : 4.60;
  for (let i = 0; i < bands; i++) {
    const position = (i + .5) / bands - .5;
    const x = mouth.x + position * (flood ? 4.36 : 3.35);
    const from = { x, y: mouth.y + (flood ? .29 : .05), z: mouth.z + .12 };
    const landing = { x: side * 10.02 + position * 1.97, y: crownHeight(side * 10.02, -8.02, state) + .067, z: -8.02 };
    const fall = { x: from.x + position * .17, y: from.y * .57, z: mouth.z + 2.40 };
    const tint = shade(shadeBase, .91 + i % 3 * .11);
    boxes.push(beam(from, fall, .48 + (flood ? .13 : 0), .13, tint, 'water'),
      beam(fall, landing, .44 + (flood ? .125 : 0), .15, tint, 'water'));
  }
  const x = side * 10.60;
  for (let i = 0; i < 8; i++) {
    const z0 = -8.12 + i * run / 8, z1 = -8.12 + (i + 1) * run / 8;
    const y0 = crownHeight(x, z0, state) + .070, y1 = crownHeight(x, z1, state) + .070;
    boxes.push(beam({ x, z: z0, y: y0 }, { x, z: z1, y: y1 }, selected ? 1.46 : .88, .105,
      shade(shadeBase, .86 + i % 3 * .12), 'water'));
    if (selected) {
      const q = reduced ? .46 : (state.tick * (flood ? .027 : .016) + i * .21) % 1;
      const z = z0 + (z1 - z0) * q, y = crownHeight(x, z, state) + .131;
      boxes.push(craft(x, y, z, 1.09, .033, .085, shade(p.frost, .91 + q * .115), 'water', 'dressed'));
    }
  }
  return crownGroup(`stepped-sluice-flow-${id}`, { ...mouth, y: 1.68, z: -8.64 }, boxes);
}

function catchRacks(state: CrownState) {
  return crownLanes.flatMap(lane => outletIds.map(outlet => {
    const x = crownSign(outlet) * layout.catchX, z = layout.rows[lane];
    const at = { x, z, y: crownHeight(x, z, state) }, caught = state.ballast.some(piece =>
      piece.lane === lane && piece.outlet === outlet && piece.status === 'caught');
    const selected = (state.threat?.outlet ?? state.gate) === outlet;
    const tint = caught ? p.frost : selected ? crownLaneTint[lane] : p.shadow;
    const boxes = [craft(.36, .025, 0, .39, .193, 1.68, p.ink, 'stone', 'dressed'),
      craft(.44, .23, 0, .195, .53, .161, p.copper, 'timber', 'dressed')];
    for (const side of [-1, 1]) {
      boxes.push(craft(.45, .14, side * .62, .29, .35, .22, p.teal, 'tile', 'dressed'),
        craft(.41, .48, side * .61, .17, .17, .17, tint, caught || selected ? 'lamp' : 'tile', 'dressed'));
    }
    return crownGroup(`catch-bracket-${lane}-${outlet}`, { ...at, y: at.y + .22 }, positioned(at, boxes, outlet === 'public' ? Math.PI : 0));
  }));
}

export function crownFlow(state: CrownState, reduced: boolean) {
  const at = { x: layout.wheel.x - .36, y: 1.42, z: layout.wheel.z + .31 };
  const choice = state.gate === 'public' ? -.89 : state.gate === 'service' ? 1.03 : .17;
  const consoleWheel = roundWheel(at, .67, choice, p.bronze, !!state.gate);
  if (state.gate) consoleWheel.push(...arrowStroke({ x: layout.wheel.x, y: .052, z: layout.wheel.z },
    crownSign(state.gate) * Math.PI / 2, .85, state.gate === 'public' ? p.jade : p.blue, .139));
  return [crownGroup('blade-wheel-moving', at, consoleWheel), ...outletIds.flatMap(id =>
    [outletWheel(state, id, reduced), sluiceFlow(state, id, reduced)]), ...catchRacks(state)];
}
