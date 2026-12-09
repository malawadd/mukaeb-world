import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { paintCitizen } from '../../free-roam/renderers/lifeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { commonAt, commonGroup, commonPlaced, drawArrow, drawGear, drawGroundRing, drawPigment as p } from './commonDrawArtKit';
import { commonDrawChannels as channels, commonDrawLayout as at, commonDrawPhaseValves, type CommonDrawChannel,
  type CommonDrawValve } from './commonDrawLayout';
import { sluiceRamArt } from './commonDrawRamArt';
import { commonDrawWaterPhase, type CommonDrawState } from './commonDrawState';
import { drawValveIds, drawValveTint } from './commonDrawStationArt';
import { commonDrawWaterArt } from './commonDrawWaterArt';

type DrawVisitor = Position & { yaw: number };
type SplitterWall = 'prime' | 'shares';
const drumSignalHeight = { prime: 2.8, shares: 5.45, weir: 5.85 };

function regulator(state: CommonDrawState, id: CommonDrawValve, reduced: boolean) {
  const point = at.valves[id], mode = state.valves[id];
  const idOnChannel = mode === 'ram' ? 'ramApproach' : mode === 'ledge' ? 'ledgeApproach' : mode;
  const [, onward] = channels[idOnChannel as CommonDrawChannel];
  const dx = onward.x - point.x, dz = onward.z - point.z, heading = Math.atan2(dx, dz), distance = Math.hypot(dx, dz);
  const room = commonDrawWaterPhase(state.phase);
  const active = room ? (commonDrawPhaseValves[room] as readonly CommonDrawValve[]).includes(id) : false;
  const inUse = state.pulse?.channel === idOnChannel && state.pulse.distance < 1.72;
  const wasted = mode === 'spill' || mode === 'runoff' || mode === 'tailrace';
  const base = wasted ? p.red : drawValveTint[id], tint = active ? base : shade(base, .71);
  const origin = { ...point, y: 1.03, z: point.z + .272 };
  const wheel = drawGear(origin, .47, heading + (inUse && !reduced ? state.tick * .041 : 0), p.bronze, tint, 10);
  const spout = commonPlaced({ ...point, y: 0 }, [craft(0, .34, .53, .52, .33, .54, p.ink, 'tile', 'dressed'),
    craft(0, .66, .58, .58, .11, .41, tint, 'tile', 'dressed'), craft(0, .28, .83, .438, .21, .257,
      inUse ? p.glint : p.cerulean, inUse ? 'lamp' : 'tile', 'dressed')], heading);
  const floor = commonAt({ x: point.x + dx / distance * 1.66, z: point.z + dz / distance * 1.66 }, .141);
  const needle = drawArrow(floor, heading, .69, inUse ? p.glint : tint);
  return [commonGroup(`turned-valve-${id}`, origin, [...wheel, ...spout]), commonGroup(`selected-outlet-${id}`, floor, needle, true)];
}

function partition(state: CommonDrawState, id: SplitterWall) {
  const z = at.walls[id], early = id === 'prime';
  const open = early ? state.phase !== 'prime' : state.phase !== 'prime' && state.phase !== 'shares';
  const y = open ? early ? 4.12 : 4.58 : .032, color = open ? p.glint : p.jasper, parts: CubeArt[] = [];
  const h = open ? .64 : 3.15;
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * .40;
    parts.push(craft(x, y + Math.abs(i - 4.5) * .019, z, .226, h + .18 * Math.sin((i + .5) * Math.PI / 10), .31,
      i % 2 ? p.ink : p.slate, 'tile', 'dressed'));
  }
  for (const above of open ? [.18, .54] : [.23, .73, 2.1]) parts.push(craft(0, y + above, z + .176, 4.09,
    .122, .135, p.copper, 'tile', 'dressed'));
  for (const side of [-1, 1]) parts.push(craft(side * 1.92, 1.03, z + .542, .25, .264, .10, color, 'lamp', 'dressed'));
  return commonGroup(`${id}-working-portcullis`, { x: 0, y: open ? y + .32 : 1.63, z }, parts);
}

function crew(state: CommonDrawState, reduced: boolean) {
  const room = commonDrawWaterPhase(state.phase);
  const from = room ? at.charges[room] : at.charges.prime;
  const asha = state.helper ?? { x: from.x + 2.57, y: 0, z: from.z + 1.01, heading: .17 };
  const stage = state.phase === 'prime' ? { x: 7.79, z: 8.09 } : state.phase === 'shares' ? { x: -8.57, z: -2.45 }
    : state.phase === 'weir' || state.phase === 'return' ? { x: 8.05, z: -19.19 } : { x: 1.42, z: 13.02 };
  const bekir = { ...stage, y: 0, heading: -.49 };
  const busy = !!state.helper && !state.helper.ready, armed = !!state.helper?.ready;
  const people: readonly [string, Position & { heading: number }, number, number, boolean, boolean][] = [
    ['asha-relay', asha, 0xad6952, 0xc59877, busy, armed], ['bekir-gauges', bekir, 0x507d8f, 0xc28d6e, false, true],
  ];
  return people.map(([id, location, vest, face, moving, working]) => {
    const boxes: CubeArt[] = [];
    paintCitizen(boxes, { ...location, yaw: location.heading }, vest, face,
      { stride: reduced || !moving ? 0 : Math.sin(state.tick * .19) * .73, wave: working ? .23 : .057, working });
    return commonGroup(id, location, boxes);
  });
}

function drawLedger(state: CommonDrawState, player?: DrawVisitor) {
  const { ledger } = state;
  const carried = ledger.kind === 'carried' && player;
  const point = carried ? { x: player.x + Math.sin(player.yaw) * .69, y: player.y + .90, z: player.z + Math.cos(player.yaw) * .69 }
    : { ...ledger, y: ledger.kind === 'delivered' ? .82 : .85 };
  const tint = ledger.kind === 'locked' ? p.ink : p.aquamarine;
  const pack = [craft(0, .020, 0, .98, .084, .71, p.bronze, 'timber', 'dressed'),
    craft(0, .102, 0, .88, .105, .64, p.chalk, 'cloth', 'dressed'),
    craft(0, .201, 0, .99, .077, .72, tint, 'cloth', 'dressed'),
    craft(.22, .276, .012, .155, .031, .76, p.brass, 'tile', 'dressed'),
    craft(.221, .302, .032, .275, .063, .24, ledger.kind === 'locked' ? p.copper : p.glint,
      ledger.kind === 'locked' ? 'tile' : 'lamp', 'dressed', Math.PI / 4)];
  if (ledger.kind === 'locked') for (const side of [-1, 1]) pack.push(craft(side * .58, .018, 0,
    .09, .41, .83, p.slate, 'tile', 'dressed'), craft(side * .18, .402, 0, .097, .055, .87, p.slate, 'tile', 'dressed'));
  return commonGroup('charter-ledger', point, commonPlaced(point, pack, carried ? player.yaw : .19));
}

function ramThroat(state: CommonDrawState, reduced: boolean) {
  const { ram } = state, contact = Math.abs(ram.x - at.ramCrossing.x) < 3.2 && ram.tell !== 'clear';
  const tint = contact ? ram.tell === 'lifting' ? p.amber : p.red : p.glint;
  const point = { ...at.ramCrossing, y: .158 };
  const throat = [craft(point.x, point.y, point.z, .68, .071, 1.03, contact ? p.jasper : p.teal, 'tile', 'dressed'),
    ...drawGroundRing(point, 1.16, 1.16, tint, contact ? .165 : .090, .87)];
  if (contact) for (let i = -2; i <= 2; i++) throat.push(...drawArrow({ x: ram.x + i * .822,
    y: .136, z: ram.z + (i % 2 ? .124 : -.08) }, -Math.PI / 2, .42, tint));
  const preparation = ram.tell === 'lifting' ? Math.max(0, Math.min(1, 1 - (ram.until - state.tick) / 66)) : undefined;
  return [commonGroup('ram-throat-status', point, throat, true), ...sluiceRamArt({ ...ram, preparation }, state.tick, reduced)];
}

function openedFountain(state: CommonDrawState, reduced: boolean) {
  if (!state.delivered.proof) return [];
  const parts: CubeArt[] = [];
  for (let i = -2; i <= 2; i++) {
    const x = 2.14 + i * .64, bias = .15 + Math.abs(i) * .071;
    const fall = [{ x, y: 3.84 - bias, z: -24.52 }, { x, y: 2.68, z: -24.05 }, { x, y: 1.06, z: -23.74 },
      { x, y: .29, z: -22.54 }];
    for (let j = 0; j < fall.length - 1; j++) parts.push(beam(fall[j], fall[j + 1],
      .40 + j * .064, .17, shade(j % 2 ? p.cerulean : p.aquamarine, 1 + bias * .29), 'water'));
    const shift = reduced ? .35 : (state.tick * .03 + i * .17 + 2) % 1;
    parts.push(craft(x, .11 + shift * .14, -22.33 + shift * .63, .46, .077, .33, p.glint, 'water', 'dressed'));
  }
  return [commonGroup('proof-opened-intake-fountain', { x: 2.14, y: 1.88, z: -23.93 }, parts)];
}

function drumSignal(charge: { x: number; z: number }, height: number, tint: number, cadence: number) {
  const { x, z } = charge, mast = x - 1.12, face = z + .33;
  const parts = [craft(mast, .034, face, .17, height, .17, p.copper, 'timber', 'dressed'),
    craft(mast - .52, height - .11, face, 1.32, .16, .18, p.copper, 'timber', 'dressed'),
    craft(mast - .52, height - 1.10, face, 1.13, 1.06, .14, p.ink, 'cloth', 'dressed')];
  for (const offset of [-.25, 0, .25]) parts.push({ ...craft(mast - .52 + offset, height - .88, face + .095,
    .11, .48, .06, tint, 'lamp', 'dressed'), alpha: cadence });
  return commonGroup('active-drum-signal', { x: mast, y: height - .47, z: face }, parts);
}

function workLights(state: CommonDrawState, reduced: boolean) {
  const room = commonDrawWaterPhase(state.phase);
  if (!room) return [];
  const charge = at.charges[room], wall = room === 'shares' ? at.walls.prime : room === 'weir' ? at.walls.shares : undefined;
  const cadence = reduced ? .9 : .9 + Math.sin(state.tick * .065) * .1;
  const tint = state.pulse ? p.cerulean : state.reservoir ? p.glint : p.amber;
  const light = [-.66, .66].map(offset => ({ ...craft(charge.x + offset, .77, charge.z + .45,
    .16, .36, .17, tint, 'lamp', 'dressed'), alpha: cadence }));
  const effects = [commonGroup('active-drum-lamps', { ...charge, y: .88 }, light),
    drumSignal(charge, drumSignalHeight[room], tint, cadence)];
  if (wall !== undefined) {
    const markers = [-1.24, 1.24].flatMap(x => [craft(x, .083, wall + .21, .12, .033, 2.77, p.glint, 'tile', 'dressed'),
      craft(x, .09, wall + 1.58, .35, .033, .28, p.cerulean, 'tile', 'dressed')]);
    effects.push(commonGroup('open-passage-sill', { x: 0, y: .084, z: wall }, markers, true));
  }
  return effects;
}

export function commonDrawEffects(state: CommonDrawState, reduced: boolean, player?: DrawVisitor) {
  return [partition(state, 'prime'), partition(state, 'shares'), ...drawValveIds.flatMap(id => regulator(state, id, reduced)),
    ...commonDrawWaterArt(state, reduced), ...ramThroat(state, reduced), ...crew(state, reduced), drawLedger(state, player),
    ...openedFountain(state, reduced), ...workLights(state, reduced)];
}
