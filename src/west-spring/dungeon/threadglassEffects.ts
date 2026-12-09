import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { paintCitizen } from '../../free-roam/renderers/lifeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { archiveGlyph, archiveRing, threadglassGroup as group, threadglassPigment as p, threadglassPlaced as placed } from './threadglassArtKit';
import { archiveDrum } from './threadglassGalleryArt';
import { threadglassDistance, threadglassLayout as at, threadglassPlates, threadglassReaders } from './threadglassLayout';
import { threadglassFinalPlate, threadglassNextPlate, threadglassPlan, type ThreadglassSample, type ThreadglassState } from './threadglassState';
import { plateArt } from './threadglassStationsArt';
import { threadglassWardenArt, threadglassWardenFootprint, type ThreadglassWardenFrame } from './threadglassWardenArt';

type Visitor = Position & { yaw: number };

function readerEffects(state: ThreadglassState) {
  if (state.phase !== 'survey') return [];
  return threadglassReaders.flatMap(side => {
    const reader = at.readers[side], gate = at.gates[side];
    const read = state.readers[side], bright = plateArt[side].bright;
    const color = read ? p.teal : shade(bright, .77);
    const barrier = Array.from({ length: 9 }, (_, i) => craft(gate.x + (i - 4) * .40, .025, gate.z, .212,
      2.95 + (4 - Math.abs(i - 4)) * .16, .30, i % 2 ? p.shale : p.binding, 'timber', 'dressed'));
    for (const y of [.56, 1.63, 2.65]) barrier.push(craft(gate.x, y, gate.z + .182, 3.71, .10, .14, p.copper, 'tile', 'dressed'));
    barrier.push(craft(gate.x, 1.58, gate.z + .263, .46, .46, .17, color, 'tile', 'dressed'));
    return [group(`reader-lamp-${side}`, { ...reader, y: 1.21 }, [craft(reader.x, 1.13, reader.z - .22, .190, .18, .13,
      color, 'lamp', 'dressed')]), group(`survey-grille-${side}`, { ...gate, y: 1.5 }, barrier)];
  });
}

function modeLamps(state: ThreadglassState, reduced: boolean) {
  if (state.phase !== 'archive') return [];
  const readyAt = { ...at.traceStart, y: .12 }, point = at.modes[state.mode];
  const status = state.trace.status;
  const lit = status === 'playing' || status === 'recorded' ? p.teal : status === 'failed' ? p.copper : p.chalk;
  const arc = status === 'recording' ? (reduced ? .93 : .90 + Math.sin(state.tick * .121) * .10) : .86;
  const waiting = status === 'armed' && state.warden.phase === 'idle' || status === 'failed' && state.warden.phase === 'idle';
  const routeCues: CubeArt[] = [];
  if (waiting) {
    for (const side of [-1, 1]) {
      const x = readyAt.x + side * 1.72;
      routeCues.push(craft(x, 1.91, readyAt.z + .44, .26, .39, .28, p.amber, 'lamp', 'dressed'),
        craft(x, 2.32, readyAt.z + .44, .38, .065, .38, p.copper, 'tile', 'dressed'));
    }
  }
  return [group('recorder-live-ring', readyAt, archiveRing(readyAt, 1.42 * arc, 1.42 * arc, lit, waiting ? .16 : .087, 12), true),
    ...(waiting ? [group('recorder-ready-lamps', { ...readyAt, y: 2.1 }, routeCues)] : []),
    group('mode-selected', { ...point, y: .69 }, [craft(point.x, .69, point.z + .015, .14, .12, .14,
      state.mode === 'knot' ? p.amber : p.teal, 'lamp', 'dressed')])];
}

function plateEffects(state: ThreadglassState, reduced: boolean) {
  if (state.phase === 'survey') return [];
  const plan = threadglassPlan(state), next = threadglassNextPlate(state);
  return threadglassPlates.flatMap(plate => {
    const done = state.phase === 'return' || state.phase === 'clear' || plan.slice(0, state.prefix).includes(plate);
    const active = state.activePlate === plate;
    const target = next === plate, tint = active || done ? p.teal : plateArt[plate].bright;
    const lock = at.latches[plate], plateAt = at.plates[plate];
    const gripY = done ? .81 : active ? 1.14 : .97, gripZ = done ? .26 : -.22;
    const tool = [beam({ ...lock, y: .747 }, { ...lock, z: lock.z + gripZ, y: gripY }, .183, .124, p.copper, 'tile'),
      craft(lock.x, gripY - .022, lock.z + gripZ, .45, .124, .21, active ? tint : done ? shade(tint, .79) : p.binding, active ? 'lamp' : 'timber', 'dressed')];
    const items = [group(`latch-handle-${plate}`, { ...lock, y: .88 }, tool)];
    if (target || done || active) {
      const floor = { ...plateAt, y: .19 };
      const radius = plateArt[plate].radius, beat = reduced ? .76 : .74 + Math.sin(state.tick * .12) * .20;
      const marks = archiveRing(floor, radius * 1.12, radius * 1.12, tint, active ? .17 : .085, 14, active ? 1 : target ? beat : .62);
      if (active) marks.push(...archiveRing({ ...lock, y: .058 }, .86, .78, p.teal, .13, 10),
        beam({ ...plateAt, y: .085 }, { ...lock, y: .085 }, .17, .034, p.teal, 'lamp'));
      const order = plan.indexOf(plate);
      if (order >= 0 && !done) for (let i = 0; i <= order; i++) marks.push(craft(plateAt.x + (i - order * .5) * .28,
        .088, plateAt.z + radius * 1.42, .153, .048, .168, tint, 'lamp', 'dressed', Math.PI / 4));
      items.push(group(`plate-signal-${plate}`, floor, marks, true));
    }
    return items;
  });
}

type Footprint = { sample: ThreadglassSample; index: number; yaw: number; foot: number };
const trailCache = new WeakMap<readonly ThreadglassSample[], Footprint[]>();

function printPositions(samples: readonly ThreadglassSample[]) {
  const existing = trailCache.get(samples);
  if (existing) return existing;
  const prints: Footprint[] = [];
  const spacing = Math.max(.54, samples.length * .0027);
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i], previous = prints.at(-1);
    if (previous && !sample.knot && threadglassDistance(previous.sample, sample) < spacing) continue;
    const second = samples[Math.min(samples.length - 1, i + 2)];
    const first = samples[Math.max(0, i - 2)];
    const dx = second.x - first.x, dz = second.z - first.z;
    const yaw = dx || dz ? Math.atan2(dx, dz) : previous?.yaw ?? Math.PI;
    prints.push({ sample, index: i, yaw, foot: prints.length % 2 ? .14 : -.14 });
  }
  trailCache.set(samples, prints);
  return prints;
}

function chalkFootprints(state: ThreadglassState) {
  const { trace } = state;
  if (!trace.samples.length || trace.status === 'armed') return [];
  const footmarks = printPositions(trace.samples).slice(-105);
  const parts: CubeArt[] = [];
  for (const { sample, index, yaw, foot } of footmarks) {
    const traversed = trace.status === 'playing' && index <= trace.index;
    const color = trace.status === 'failed' ? p.copper : traversed ? p.teal : p.chalk;
    const x = sample.x + Math.cos(yaw) * foot, z = sample.z - Math.sin(yaw) * foot;
    if (sample.knot) parts.push(...archiveGlyph({ ...sample, y: .24 }, p.white, 'diamond', .69, yaw));
    parts.push({ ...craft(x, .21, z, .152, .033, .31, color, 'salt', 'dressed', yaw + (foot > 0 ? .13 : -.13)),
      alpha: sample.knot ? 1 : traversed ? .52 : trace.status === 'failed' ? .40 : .96 });
  }
  return [group('recorded-footprints', { ...at.traceStart, y: .22 }, parts, true)];
}

function knotMarker(state: ThreadglassState) {
  const { trace } = state;
  const live = trace.status === 'recording' || trace.status === 'recorded' || trace.status === 'playing';
  if (state.phase !== 'archive' || (live ? trace.mode : state.mode) !== 'knot') return [];
  const plate = threadglassFinalPlate(state);
  if (!plate) return [];
  const eye = { ...at.knotEyes[plate], y: .24 };
  const radius = at.knotEyeRadius;
  const hold = trace.latchHold;
  const color = hold ? p.white : p.amber;
  const parts = [...archiveRing(eye, radius, radius, color, .107, 10), ...archiveGlyph(eye, color, 'diamond', .64)];
  if (hold) {
    const latch = at.latches[plate], handle = { ...latch, y: .84 };
    const tension = hold.phase === 'working' ? p.white : p.amber;
    parts.push(beam({ ...state.warden, y: .62 }, handle, .105, .075, tension, 'lamp'),
      ...archiveRing({ ...latch, y: .115 }, 1.03, .96, tension, .145, 12),
      craft(latch.x, 1.42, latch.z, .23, .37, .23, tension, 'lamp', 'dressed'));
  }
  return [group('knot-eye', eye, parts, !hold)];
}

function currentWarden(state: ThreadglassState, reduced: boolean) {
  const { warden, trace } = state;
  const hold = !!trace.latchHold || !!trace.endUntil || trace.pauseUntil > state.tick;
  const a = trace.samples[trace.index], b = trace.samples[trace.index + 1];
  const pace = a && b ? threadglassDistance(a, b) * 60 / Math.max(1, b.at - a.at) : 0;
  const motion = warden.phase === 'replay' && !hold && pace > .16;
  const status = state.activePlate && hold ? 'latched' : hold ? 'primed'
    : warden.phase === 'approach' || motion ? 'following' : warden.phase === 'returning' ? 'returning' : 'idle';
  const gate = threadglassReaders.some(side => Math.abs(warden.x - at.gates[side].x) < 1.7);
  const tucking = gate ? Math.max(0, 1 - Math.abs(warden.z - at.wall.z) / 2.12) : 0;
  const pose: ThreadglassWardenFrame = { ...warden, yaw: warden.heading, state: status, speed: motion ? pace : 4.1,
    stridePhase: warden.phase === 'replay' ? trace.clock * .174 : undefined, tucking };
  return [threadglassWardenFootprint(pose), threadglassWardenArt(pose, state.tick, reduced)];
}

function drumWitness(state: ThreadglassState, reduced: boolean) {
  const site = { x: archiveDrum.x, y: 1.34, z: archiveDrum.z + 1.98 };
  const play = state.trace.status === 'playing';
  const change = reduced ? 0 : (state.trace.index % 6) / 6;
  const parts = [craft(site.x, site.y, site.z, 3.13, .17, .29, p.shale, 'stone', 'dressed')];
  for (let i = 0; i < 3; i++) {
    const x = site.x + (i - 1) * .81, set = state.beat > i;
    const color = set ? p.teal : i === state.beat && play ? shade(p.chalk, .8 + change * .25) : p.violet;
    parts.push(craft(x, site.y + .165, site.z, .47, .137, .23, color, set || play ? 'lamp' : 'tile', 'dressed'));
  }
  return group('echo-drum-seal-witness', site, parts);
}

function worker(state: ThreadglassState, reduced: boolean) {
  const { helper } = state;
  const location = helper ?? { x: 1.69, y: 0, z: 12.22, heading: .47 };
  const steps = reduced || !helper || helper.ready ? 0 : Math.sin(state.tick * .21) * .74;
  const boxes: CubeArt[] = [];
  paintCitizen(boxes, { ...location, yaw: location.heading }, 0x76805c, 0xcf9e7d,
    { stride: steps, wave: helper?.ready ? .27 : .06, working: helper?.ready ?? false, lantern: true });
  return group('latch-tender', location, boxes);
}

function recorderKeeper(state: ThreadglassState, reduced: boolean) {
  const at = { x: -2.18, y: 0, z: 7.44, yaw: .97 };
  const active = state.phase === 'archive' && (state.trace.status === 'recording' || state.trace.status === 'armed');
  const raised = reduced ? .12 : active ? .17 + Math.sin(state.tick * .13) * .15 : .07;
  const boxes: CubeArt[] = [];
  paintCitizen(boxes, at, 0x9d6b5b, 0xd1af8b, { stride: 0, wave: raised, working: active, lantern: false });
  if (active) boxes.push(...placed(at, [craft(0, .80, .65, .55, .12, .22, p.chalk, 'salt', 'dressed')], at.yaw));
  return group('recorder-keeper', at, boxes);
}

function folioEffects(state: ThreadglassState, player?: Visitor) {
  const { folio } = state;
  const carried = folio.kind === 'carried' && player;
  const location = carried ? { x: player.x + Math.sin(player.yaw) * .62, y: player.y + .91, z: player.z + Math.cos(player.yaw) * .62 }
    : { ...folio, y: folio.kind === 'delivered' ? .87 : 1.075 };
  const released = folio.kind !== 'locked', tint = released ? p.teal : p.copper;
  const pages = [craft(0, 0, 0, .97, .075, .74, p.binding, 'timber', 'dressed'),
    craft(0, .075, 0, .86, .147, .66, p.chalk, 'cloth', 'dressed'),
    craft(0, .222, 0, .97, .078, .74, tint, 'cloth', 'dressed'),
    craft(.27, .3, 0, .16, .038, .76, p.polished, 'tile', 'dressed'),
    craft(.27, .30, .02, .24, .070, .22, released ? p.amber : p.shale, released ? 'lamp' : 'tile', 'dressed', Math.PI / 4)];
  if (!released) for (const x of [-.57, .57]) pages.push(craft(x, .002, 0, .085, .55, .96, p.violet, 'tile', 'dressed'),
    craft(x * .60, .502, 0, .10, .068, .93, p.copper, 'tile', 'dressed'));
  return group('routed-folio', { ...location, y: location.y + .12 }, placed(location, pages, carried ? player.yaw : -.12));
}

export function threadglassEffects(state: ThreadglassState, reduced: boolean, player?: Visitor) {
  return [...readerEffects(state), ...modeLamps(state, reduced), ...chalkFootprints(state), ...plateEffects(state, reduced),
    ...knotMarker(state), ...currentWarden(state, reduced), worker(state, reduced), recorderKeeper(state, reduced), folioEffects(state, player), drumWitness(state, reduced)];
}
