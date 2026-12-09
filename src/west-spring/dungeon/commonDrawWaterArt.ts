import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import type { Point } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { commonAt, commonGroup, drawGroundRing, drawPigment as p } from './commonDrawArtKit';
import { commonDrawChannels, commonDrawCharge, commonDrawLayout as at, commonDrawQuota, type CommonDrawOutlet,
  type CommonDrawWaterPhase } from './commonDrawLayout';
import { commonDrawWaterPhase, type CommonDrawPulse, type CommonDrawState } from './commonDrawState';
import { drawBasinArt, drawChargeIds, drawChannelWidth, drawOutletIds } from './commonDrawStationArt';

function tankLevel(state: CommonDrawState, room: CommonDrawWaterPhase, reduced: boolean) {
  const point = at.charges[room], { x, z } = point;
  const current = commonDrawWaterPhase(state.phase) === room;
  const amount = current ? state.reservoir : 0;
  const fraction = Math.max(0, Math.min(1, amount / commonDrawCharge[room]));
  const surface = .28 + fraction * .63;
  const parts: CubeArt[] = [];
  if (amount) {
    parts.push(craft(x, .248, z, 1.90, surface - .24, 1.23, shade(p.cerulean, .86), 'water', 'dressed'),
      craft(x, surface, z, 1.89, .039, 1.21, p.aquamarine, 'water', 'dressed'));
    for (let i = 0; i < 3; i++) {
      const position = reduced ? (i - 1) * .31 : -.51 + ((state.tick * .012 + i * .33) % 1) * 1.02;
      parts.push(craft(x + (i % 2 ? .14 : -.19), surface + .043, z + position, .87, .018, .053, p.glint, 'water', 'dressed'));
    }
  }
  for (let i = 1; i <= 5; i++) {
    const y = .29 + i * .129, above = y > surface + .06;
    parts.push(craft(x + .81, y, z + .832, .429, .058, .081, above ? p.slate : p.glint, above ? 'tile' : 'lamp', 'dressed'));
  }
  if (current && state.sump) {
    const reclaim = Math.min(1, state.sump / commonDrawCharge[room]), bottle = { x: x - 1.37, y: .16, z: z + .79 };
    parts.push(craft(bottle.x, bottle.y, bottle.z, .39, .12, .44, p.bronze, 'tile', 'dressed'),
      craft(bottle.x, bottle.y + .12, bottle.z, .29, .20 + reclaim * .64, .30, p.aquamarine, 'water', 'dressed'),
      craft(bottle.x, bottle.y + .32 + reclaim * .64, bottle.z, .34, .083, .35, p.brass, 'tile', 'dressed'));
  }
  return commonGroup(`reservoir-level-${room}`, { ...point, y: surface }, parts);
}

function outletLevel(state: CommonDrawState, id: CommonDrawOutlet, reduced: boolean) {
  const volume = state.delivered[id], { w, d, rim, water } = drawBasinArt[id];
  const point = at.outlets[id], { x, z } = point;
  const cap = id === 'proof' ? 10 : commonDrawQuota[id];
  const fraction = Math.min(1, volume / cap), surface = .201 + fraction * (rim - .2);
  const parts: CubeArt[] = [];
  if (volume) {
    parts.push(craft(x, .187, z, w - .224, Math.max(.018, surface - .192), d - .263, shade(water, .85), 'water', 'dressed'),
      craft(x, surface, z, w - .219, .033, d - .244, water, 'water', 'dressed'));
    for (let i = 0; i < 4; i++) {
      const flow = reduced ? i / 4 : (state.tick * .009 + i / 4) % 1;
      parts.push({ ...craft(x + (i % 2 ? .27 : -.31), surface + .048, z + (flow - .5) * (d - .44),
        w * (.41 + i * .048), .021, .063, shade(p.glint, .91 + flow * .11), 'water', 'dressed'), alpha: .72 });
    }
    if (id === 'trough') for (let i = -1; i <= 1; i++) parts.push(beam({ x: x + i * .88, y: .49, z: z - .43 },
      { x: x + i * .88, y: surface + .018, z: z - .14 }, .123, .095, p.sky, 'water'));
    if (id === 'proof') {
      parts.push(craft(x + .02, surface + .026, z + .115, 1.02, .111, 1.11, p.copper, 'tile', 'dressed', Math.PI / 4),
        craft(x + .02, surface + .136, z + .115, .61, .103, .61, p.glint, 'lamp', 'dressed', Math.PI / 4),
        ...drawGroundRing({ x: x + .02, y: surface + .04, z: z + .115 }, 1.12, .71, p.glint, .062, .66));
    }
  }
  const marker = volume >= commonDrawQuota[id] ? p.glint : p.slate;
  parts.push(craft(x, rim * .66, z + d * .5 + .143, .80, .10, .088, marker, volume ? 'lamp' : 'tile', 'dressed'));
  return commonGroup(`booked-water-level-${id}`, { ...point, y: surface }, parts);
}

function wavePosition(pulse: CommonDrawPulse) {
  const [source, end] = commonDrawChannels[pulse.channel];
  const dx = end.x - source.x, dz = end.z - source.z, inv = 1 / Math.hypot(dx, dz);
  const along = (relative: number, side = 0) => ({ x: pulse.x + dx * inv * relative + dz * inv * side,
    z: pulse.z + dz * inv * relative - dx * inv * side });
  return { along, heading: Math.atan2(dx, dz), available: Math.hypot(end.x - pulse.x, end.z - pulse.z) };
}

function livePulse({ pulse, tick }: CommonDrawState, reduced: boolean) {
  if (!pulse) return [];
  const { along, heading, available } = wavePosition(pulse), volume = Math.max(0, Math.min(1, pulse.volume / 10));
  const width = drawChannelWidth(pulse.channel), trail = Math.min(pulse.distance, 1.02 + volume * 1.02);
  const rise = .087 + volume * .072;
  const parts: CubeArt[] = [];
  for (let i = 0; i < 6; i++) {
    const t = i / 6, back = -trail * (1 - t), front = Math.min(available, -trail * (1 - (i + 1) / 6) + .086);
    if (front - back < .025) continue;
    const top = commonAt(along(front), rise + t * .041), tail = commonAt(along(back), rise + t * .036);
    parts.push({ ...beam(tail, top, width * (.57 + t * .27), .083, shade(p.cerulean, .96 + t * .22), 'water'), alpha: .97 },
      beam(commonAt(along(back), rise + .067), commonAt(along(front), rise + .075), width * (.43 + t * .238),
        .033, shade(p.aquamarine, .89 + t * .19), 'water'));
  }
  const crest = along(Math.min(.15, available));
  parts.push(craft(crest.x, rise + .112, crest.z, width * .72, .066, .21, p.glint, 'water', 'dressed', heading),
    craft(crest.x, rise + .149, crest.z, width * .43, .021, .077, p.chalk, 'lamp', 'dressed', heading));
  for (let i = 0; i < 6; i++) {
    const phase = reduced ? .38 : (tick * .039 + i * .188) % 1;
    const atFoam = along(-trail * phase, ((i % 3) - 1) * width * .192);
    parts.push({ ...craft(atFoam.x, rise + .124 + (1 - phase) * .067, atFoam.z, width * .19,
      .038, .093 + phase * .097, p.glint, 'water', 'dressed', heading), alpha: .94 - phase * .48 });
  }
  return [commonGroup(`live-pulse-${pulse.channel}`, { ...pulse, y: .16 }, parts, true)];
}

function shuntedWater(state: CommonDrawState, reduced: boolean) {
  const { pulse } = state;
  if (!pulse || !state.lastSpill || pulse.distance > 2.21) return [];
  let from: Point, direction: Point;
  if (pulse.channel === 'ramExit') { from = at.ramCrossing; direction = { x: -1, z: .12 }; }
  else if (pulse.channel === 'ledgeExit') { from = at.ledgeOut; direction = { x: -1, z: -.34 }; }
  else if (pulse.channel === 'cistern' || pulse.channel === 'runoff') { from = at.valves.prime; direction = { x: -.13, z: .92 }; }
  else return [];
  const extent = 1 - pulse.distance / 2.21;
  const height = .15 + state.lastSpill * .035, end = { x: from.x + direction.x * 2.51, z: from.z + direction.z * 2.51 };
  const parts: CubeArt[] = [];
  for (let i = 0; i < 7; i++) {
    const t = reduced ? (i + 1) / 8 : ((1 + i) / 8 + state.tick * .031) % 1;
    const side = (i - 3) * .106;
    const x = from.x + (end.x - from.x) * t - direction.z * side, z = from.z + (end.z - from.z) * t + direction.x * side;
    parts.push({ ...craft(x, .126 + Math.sin(t * Math.PI) * height, z, .20, .083, .37, i % 3 ? p.sky : p.glint,
      'water', 'dressed', Math.atan2(direction.x, direction.z)), alpha: extent * .85 });
  }
  const split = { ...from, y: .09 };
  parts.push(...drawGroundRing(split, .62 + extent * .57, .46 + extent * .42, p.glint, .07, extent * .80));
  return [commonGroup('shunted-measures', split, parts, true)];
}

export function commonDrawWaterArt(state: CommonDrawState, reduced: boolean) {
  return [...drawChargeIds.map(room => tankLevel(state, room, reduced)), ...drawOutletIds.map(id => outletLevel(state, id, reduced)),
    ...livePulse(state, reduced), ...shuntedWater(state, reduced)];
}
